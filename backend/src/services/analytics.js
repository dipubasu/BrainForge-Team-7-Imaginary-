import { query } from '../config/db.js';
import * as IssueRepo from '../repositories/issues.js';
import { slaStatus } from './priority.js';

/** Authority dashboard aggregates + charts data (by category / ward / department). */
export async function dashboard() {
  const [byStatus, byCategory, byWard, overdueRows] = await Promise.all([
    query('SELECT status, COUNT(*) AS n FROM issues GROUP BY status'),
    query(`SELECT c.slug, c.name_en, COUNT(*) AS n FROM issues i JOIN categories c ON c.id = i.category_id GROUP BY c.slug, c.name_en`),
    query("SELECT COALESCE(ward, 'Unknown') AS ward, COUNT(*) AS n FROM issues GROUP BY ward"),
    query("SELECT * FROM issues WHERE sla_due_at IS NOT NULL AND status NOT IN ('resolved','citizen_confirmed') LIMIT 1000"),
  ]);
  const open = byStatus.filter((r) => IssueRepo.OPEN_STATUSES.includes(r.status)).reduce((s, r) => s + Number(r.n), 0);
  const resolved = byStatus.filter((r) => r.status === 'citizen_confirmed').reduce((s, r) => s + Number(r.n), 0);
  const total = byStatus.reduce((s, r) => s + Number(r.n), 0);
  const overdue = overdueRows.filter((r) => slaStatus(r).overdue).length;

  // Average resolution time from history timestamps is approximated with resolved_at - created_at.
  const times = (await query(
    "SELECT AVG((julianday(resolved_at) - julianday(created_at)) * 24) AS avg_hours FROM issues WHERE resolved_at IS NOT NULL",
  ).catch(() => [{ avg_hours: null }]));
  // PostgreSQL has no julianday(); fall back to JS-side computation if needed.
  let avgResolutionHours = times[0]?.avg_hours != null ? Number(times[0].avg_hours) : null;
  if (avgResolutionHours == null) {
    const rows = await query("SELECT created_at, resolved_at FROM issues WHERE resolved_at IS NOT NULL LIMIT 1000").catch(() => []);
    if (rows.length) {
      avgResolutionHours = rows.reduce((s, r) => s + (new Date(r.resolved_at) - new Date(r.created_at)) / 3600000, 0) / rows.length;
    }
  }

  return {
    counts: { total, open, resolved, citizenConfirmed: resolved, overdue },
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.n)])),
    byCategory: byCategory.map((r) => ({ slug: r.slug, name: r.name_en, count: Number(r.n) })),
    byWard: byWard.map((r) => ({ ward: r.ward, count: Number(r.n) })).sort((a, b) => b.count - a.count),
    performance: { avgResolutionHours: avgResolutionHours != null ? Math.round(avgResolutionHours * 10) / 10 : null, overdueRate: total ? Math.round((overdue / total) * 1000) / 10 : 0 },
    overdue,
  };
}

/** Priority queue: sorted by score, optional filters (spec section 5). */
export async function priorityQueue(filters = {}) {
  const issues = await IssueRepo.list({ ...filters, orderBy: 'priority_score DESC', limit: filters.limit || 200, offset: filters.offset || 0 });
  const refreshed = [];
  for (const issue of issues) {
    refreshed.push({ ...issue, sla: slaStatus(issue) });
  }
  return refreshed.sort((a, b) => b.priority_score - a.priority_score);
}

/** Ward + department scoreboards and per-ward cleanliness index. */
export async function scoreboards() {
  const wards = await query(`SELECT COALESCE(ward,'Unknown') AS name,
      SUM(CASE WHEN status IN ('resolved','citizen_confirmed') THEN 1 ELSE 0 END) AS resolved,
      SUM(CASE WHEN status NOT IN ('resolved','citizen_confirmed') THEN 1 ELSE 0 END) AS open,
      COUNT(*) AS total,
      AVG((julianday(resolved_at) - julianday(created_at)) * 24) AS avg_hours
      FROM issues GROUP BY ward`).catch(() => []);
  const departments = await query(`SELECT d.name, d.slug,
      SUM(CASE WHEN i.status IN ('resolved','citizen_confirmed') THEN 1 ELSE 0 END) AS resolved,
      SUM(CASE WHEN i.status NOT IN ('resolved','citizen_confirmed') THEN 1 ELSE 0 END) AS open,
      COUNT(i.id) AS total,
      SUM(CASE WHEN i.sla_due_at IS NOT NULL AND i.sla_due_at < ? AND i.status NOT IN ('resolved','citizen_confirmed') THEN 1 ELSE 0 END) AS overdue
      FROM departments d LEFT JOIN issues i ON i.department_id = d.id GROUP BY d.name, d.slug`,
      [new Date().toISOString()]).catch(() => []);

  // julianday() is SQLite-only: recompute ward avg hours in JS when the SQL above failed on PG.
  let wardRows = wards;
  if (!wardRows.length) {
    const all = await IssueRepo.allIssues();
    const byWard = new Map();
    for (const i of all) {
      const key = i.ward || 'Unknown';
      if (!byWard.has(key)) byWard.set(key, { name: key, resolved: 0, open: 0, total: 0, hours: [], hoursN: 0 });
      const w = byWard.get(key);
      w.total++; if (['resolved', 'citizen_confirmed'].includes(i.status)) w.resolved++; else w.open++;
      if (i.resolved_at) { w.hours.push((new Date(i.resolved_at) - new Date(i.created_at)) / 3600000); }
    }
    wardRows = [...byWard.values()].map((w) => ({
      name: w.name, resolved: w.resolved, open: w.open, total: w.total,
      avg_hours: w.hours.length ? w.hours.reduce((a, b) => a + b, 0) / w.hours.length : null,
    }));
  }

  return {
    wards: wardRows.map((w) => {
      const resolved = Number(w.resolved || 0); const open = Number(w.open || 0); const total = Number(w.total || 0);
      const resolveRate = total ? Math.round((resolved / total) * 100) : 0;
      // Simple cleanliness index 0..100: resolution rate minus open-issue pressure.
      const cleanliness = Math.max(0, Math.min(100, Math.round(resolveRate - Math.sqrt(open) * 4)));
      return {
        ward: w.name, resolved, open, total,
        avgResolutionHours: w.avg_hours != null ? Math.round(Number(w.avg_hours) * 10) / 10 : null,
        resolveRate, cleanlinessIndex: cleanliness,
      };
    }).sort((a, b) => b.cleanlinessIndex - a.cleanlinessIndex),
    departments: (departments || []).map((d) => ({
      department: d.name, slug: d.slug, resolved: Number(d.resolved || 0),
      open: Number(d.open || 0), total: Number(d.total || 0), overdue: Number(d.overdue || 0),
    })),
  };
}

/** Recurring-problem view: category+ward combos that keep coming back after resolution. */
export async function recurring() {
  const rows = await query(
    `SELECT ward, category_id, COUNT(*) AS n FROM issues
     WHERE status IN ('resolved','citizen_confirmed') GROUP BY ward, category_id HAVING COUNT(*) >= 2 ORDER BY n DESC LIMIT 50`,
  ).catch(() => []);
  return rows.map((r) => ({ ward: r.ward, categoryId: r.category_id, resolvedCount: Number(r.n), repeatRisk: Number(r.n) >= 4 ? 'high' : 'medium' }));
}
