import { query, execute } from '../config/db.js';
import { newId, nowIso } from '../utils/http.js';

export const OPEN_STATUSES = ['submitted', 'verified', 'assigned', 'in_progress', 'reopened'];
export const parseIssue = (row) => row && ({
  ...row,
  sensitive_location: Boolean(row.sensitive_location),
  is_simulated: Boolean(row.is_simulated),
  is_hidden: Boolean(row.is_hidden),
  priority_breakdown: JSON.parse(row.priority_breakdown || '{}'),
});

export async function findById(id) {
  return parseIssue((await query('SELECT * FROM issues WHERE id = ?', [id]))[0] || null);
}

export async function create(data) {
  const ts = data.createdAt || nowIso();
  const id = newId();
  await execute(
    `INSERT INTO issues (id, reporter_id, category_id, department_id, title, description, photo_url, photo_after_url,
      lat, lng, address, ward, landmark, status, severity, sensitive_location, priority_score,
      score_severity, score_support, score_age, score_sensitive, score_repeat, priority_breakdown,
      support_count, recurrence_count, suggested_department_id, suggestion_reason, is_simulated,
      created_at, updated_at, resolved_at, sla_due_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, data.reporterId, data.categoryId, data.departmentId || null, data.title || null, data.description,
     data.photoUrl || null, null, data.lat, data.lng, data.address || null, data.ward || null,
     data.landmark || null, data.status || 'submitted', data.severity ?? 3, data.sensitiveLocation ? 1 : 0,
     data.priorityScore ?? 0,
     data.priorityBreakdown?.severity ?? 0, data.priorityBreakdown?.support ?? 0, data.priorityBreakdown?.age ?? 0,
     data.priorityBreakdown?.sensitive ?? 0, data.priorityBreakdown?.repeat ?? 0,
     JSON.stringify(data.priorityBreakdown || {}), data.recurrenceCount ?? 0,
     data.suggestedDepartmentId || null, data.suggestionReason || null, data.isSimulated ? 1 : 0,
     ts, ts, data.resolvedAt || null, data.slaDueAt || null]);
  return findById(id);
}

export async function update(id, fields) {
  const cols = Object.keys(fields);
  if (!cols.length) return findById(id);
  const sets = cols.map((c) => `${c} = ?`).join(', ');
  await execute(`UPDATE issues SET ${sets}, updated_at = ? WHERE id = ?`,
    [...cols.map((c) => fields[c]), nowIso(), id]);
  return findById(id);
}

export async function list({ status, categoryId, ward, departmentId, reporterId, search,
  minLat, maxLat, minLng, maxLng, simulated, includeHidden = false, limit = 50, offset = 0, orderBy = 'created_at DESC' } = {}) {
  const where = []; const params = [];
  if (!includeHidden) where.push('is_hidden = 0');
  constStatuses(status).forEach((s) => { where.push('status = ?'); params.push(s); });
  const add = (sql, v) => { if (v != null && v !== '') { where.push(sql); params.push(v); } };
  add('category_id = ?', categoryId); add('ward = ?', ward);
  add('department_id = ?', departmentId); add('reporter_id = ?', reporterId);
  if (simulated != null) { where.push('is_simulated = ?'); params.push(simulated ? 1 : 0); }
  if (search) { where.push('(description LIKE ? OR title LIKE ? OR address LIKE ?)'); const like = `%${search}%`; params.push(like, like, like); }
  if (minLat != null) { where.push('lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?'); params.push(minLat, maxLat, minLng, maxLng); }
  const safeOrder = ['created_at DESC', 'created_at ASC', 'priority_score DESC', 'support_count DESC'].includes(orderBy) ? orderBy : 'created_at DESC';
  const rows = await query(
    `SELECT * FROM issues ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${safeOrder} LIMIT ? OFFSET ?`,
    [...params, limit, offset]);
  return rows.map(parseIssue);
}

function constStatuses(status) {
  if (!status) return [];
  return Array.isArray(status) ? status : [status];
}

export async function count({ status, categoryId, ward, departmentId, includeHidden = false } = {}) {
  const where = []; const params = [];
  if (!includeHidden) where.push('is_hidden = 0');
  constStatuses(status).forEach((s) => { where.push('status = ?'); params.push(s); });
  const add = (sql, v) => { if (v != null && v !== '') { where.push(sql); params.push(v); } };
  add('category_id = ?', categoryId); add('ward = ?', ward); add('department_id = ?', departmentId);
  const rows = await query(`SELECT COUNT(*) AS n FROM issues ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`, params);
  return Number(rows[0]?.n || 0);
}

/** Issues near a point (bounding-box prefilter applied by caller/service). */
export async function near(lat, lng, { radiusBox, categoryId = null, openOnly = false, excludeId = null, includeHidden = false, limit = 50 } = {}) {
  const where = ['lat BETWEEN ? AND ?', 'lng BETWEEN ? AND ?'];
  const params = [radiusBox.minLat, radiusBox.maxLat, radiusBox.minLng, radiusBox.maxLng];
  if (!includeHidden) where.push('is_hidden = 0');
  if (categoryId) { where.push('category_id = ?'); params.push(categoryId); }
  if (excludeId) { where.push('id != ?'); params.push(excludeId); }
  if (openOnly) { where.push(`status IN (${OPEN_STATUSES.map(() => '?').join(',')})`); params.push(...OPEN_STATUSES); }
  const rows = await query(`SELECT * FROM issues WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ?`, [...params, limit]);
  return rows.map(parseIssue);
}

export async function allOpen() {
  return list({ status: OPEN_STATUSES, limit: 10000 });
}
export async function allIssues() {
  return list({ limit: 10000 });
}

/** Resolved-this-category history near a point (repeat-hotspot input). */
export async function countResolvedNear(radiusBox, categoryId) {
  const boxes = radiusBox;
  const rows = await query(
    `SELECT COUNT(*) AS n FROM issues WHERE category_id = ? AND status IN ('resolved','citizen_confirmed') AND is_hidden = 0
     AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?`,
    [categoryId, boxes.minLat, boxes.maxLat, boxes.minLng, boxes.maxLng]);
  return Number(rows[0]?.n || 0);
}

export async function softDelete(id) {
  await execute('UPDATE issues SET is_hidden = 1, updated_at = ? WHERE id = ?', [nowIso(), id]);
  return findById(id);
}
