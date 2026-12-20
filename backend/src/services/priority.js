import * as IssueRepo from '../repositories/issues.js';
import { bboxAround } from '../utils/geo.js';

/**
 * Priority score out of 100 (spec):
 * severity 35 + support 25 + age 20 + sensitive location 10 + repeat hotspot 10.
 * Each part is capped and stored separately (issues.score_* + priority_breakdown).
 */
export function computePriority({ severity = 3, supportCount = 0, createdAt, sensitiveLocation = false, recurrenceCount = 0, now = new Date() }) {
  const sev = Math.round((Math.min(5, Math.max(1, severity)) / 5) * 35);
  const support = Math.min(25, supportCount * 5); // 5+ supporters maxes this part
  const ageDays = createdAt ? Math.max(0, (now - new Date(createdAt)) / 86400000) : 0;
  const age = Math.min(20, Math.floor(ageDays * 4)); // 5 days open maxes this part
  const sensitive = sensitiveLocation ? 10 : 0;
  const repeat = Math.min(10, recurrenceCount * 2); // 5 past resolved recurrences max it
  const breakdown = { severity: sev, support, age, sensitive, repeat };
  const total = Math.min(100, sev + support + age + sensitive + repeat);
  return { score: total, breakdown };
}

export function breakdownFields(breakdown, score) {
  return {
    priority_score: score,
    score_severity: breakdown.severity,
    score_support: breakdown.support,
    score_age: breakdown.age,
    score_sensitive: breakdown.sensitive,
    score_repeat: breakdown.repeat,
    priority_breakdown: JSON.stringify(breakdown),
  };
}

/** Recompute and persist an issue's priority from its current state. */
export async function recalculate(issue) {
  const { score, breakdown } = computePriority({
    severity: issue.severity, supportCount: issue.support_count, createdAt: issue.created_at,
    sensitiveLocation: issue.sensitive_location, recurrenceCount: issue.recurrence_count,
  });
  await IssueRepo.update(issue.id, breakdownFields(breakdown, score));
  return { score, breakdown };
}

/** Count past resolved issues of same category within the hotspot radius. */
export async function countRecurrences(lat, lng, categoryId, excludeId = null) {
  const box = bboxAround(lat, lng, 150);
  const resolved = await IssueRepo.countResolvedNear(box, categoryId);
  return resolved;
}

export function slaDueAt(category, from = new Date()) {
  const hours = category?.sla_hours ?? 72;
  return new Date(from.getTime() + hours * 3600 * 1000).toISOString();
}

export function slaStatus(issue, now = new Date()) {
  if (!issue.sla_due_at) return { dueAt: null, overdue: false, remainingMs: null };
  const due = new Date(issue.sla_due_at);
  const closed = ['resolved', 'citizen_confirmed'].includes(issue.status);
  const remainingMs = due - now;
  return { dueAt: issue.sla_due_at, overdue: !closed && remainingMs < 0, remainingMs, closed };
}
