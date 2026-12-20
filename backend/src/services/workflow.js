import * as IssueRepo from '../repositories/issues.js';
import * as EngRepo from '../repositories/engagement.js';
import * as MetaRepo from '../repositories/meta.js';
import * as Priority from './priority.js';
import * as Notify from './notifications.js';
import * as Routing from './routing.js';
import { emitIssueUpdated, emitRedZones } from '../realtime/socket.js';
import { getRedZones } from './zones.js';
import { AppError, nowIso } from '../utils/http.js';

/**
 * Status workflow (spec timeline):
 * submitted -> verified -> assigned -> in_progress -> resolved -> citizen_confirmed
 * resolved -> reopened (citizen, with reason) -> verified ... (admin re-verifies)
 * Every change: history row + priority fields + notifications + realtime.
 */
export const TRANSITIONS = {
  verified: { from: ['submitted', 'reopened'], roles: ['admin'] },
  assigned: { from: ['verified', 'submitted'], roles: ['admin'] },
  in_progress: { from: ['assigned', 'in_progress'], roles: ['department', 'admin'] },
  resolved: { from: ['in_progress', 'assigned'], roles: ['department', 'admin'] },
  citizen_confirmed: { from: ['resolved'], roles: ['citizen'] },
  reopened: { from: ['resolved'], roles: ['citizen'] },
};

export async function changeStatus(issue, { toStatus, actor, note = null, departmentId = null, afterPhotoUrl = null }) {
  const rule = TRANSITIONS[toStatus];
  if (!rule) throw new AppError(422, `Unknown target status: ${toStatus}`);
  if (!rule.roles.includes(actor.role)) throw new AppError(403, `Role ${actor.role} cannot set ${toStatus}`);
  if (!rule.from.includes(issue.status)) {
    throw new AppError(409, `Cannot move ${issue.status} -> ${toStatus}`);
  }
  if (toStatus === 'citizen_confirmed' || toStatus === 'reopened') {
    if (actor.id !== issue.reporter_id) throw new AppError(403, 'Only the reporter can confirm/reopen');
  }
  if (toStatus === 'in_progress' || toStatus === 'resolved') {
    if (actor.role === 'department' && issue.department_id && actor.department_id !== issue.department_id) {
      throw new AppError(403, 'This issue is assigned to another department');
    }
  }

  const fields = { status: toStatus };
  if (toStatus === 'assigned') {
    const deptId = departmentId || issue.suggested_department_id;
    if (!deptId) throw new AppError(422, 'department_id is required to assign');
    const dept = await MetaRepo.findDepartmentById(deptId);
    if (!dept) throw new AppError(404, 'Department not found');
    fields.department_id = deptId;
  }
  if (toStatus === 'resolved') {
    if (!afterPhotoUrl && !issue.photo_after_url) {
      // Spec: team uploads after-photo to resolve. Allow explicit override flag from route via afterPhotoUrl=''.
      throw new AppError(422, 'After-photo is required to resolve (upload photo in the same request)');
    }
    if (afterPhotoUrl) fields.photo_after_url = afterPhotoUrl;
    fields.resolved_at = nowIso();
  }
  if (toStatus === 'citizen_confirmed') {
    fields.citizen_confirmed_at = nowIso();
  }
  if (toStatus === 'reopened') {
    fields.resolved_at = null;
    fields.citizen_confirmed_at = null;
    fields.reopen_count = (issue.reopen_count || 0) + 1;
    if (!note) throw new AppError(422, 'A reason is required to reopen');
  }

  const fromStatus = issue.status;
  const updated = await IssueRepo.update(issue.id, fields);
  await EngRepo.addHistory({
    issueId: issue.id, fromStatus, toStatus, actorId: actor.id,
    departmentId: fields.department_id || issue.department_id, note,
  });
  if (toStatus === 'verified') await Notify.awardReportPoints(updated, 'verified');
  if (toStatus === 'citizen_confirmed') await Notify.awardReportPoints(updated, 'confirmed');
  await Notify.notifyStatusChange(updated, actor.id);
  emitIssueUpdated(updated, { fromStatus, toStatus });
  emitRedZones(await getRedZones().catch(() => []));
  return updated;
}

export async function assignIssue(issue, { departmentId, actor, note = null }) {
  let deptId = departmentId;
  if (!deptId) {
    const suggestion = await Routing.suggestDepartment({ categoryId: issue.category_id, description: issue.description });
    deptId = suggestion.department?.id;
    if (!deptId) throw new AppError(422, 'No department could be suggested; pass department_id');
  }
  const fromStatus = issue.status;
  const fields = { department_id: deptId, status: 'assigned' };
  if (!['verified', 'submitted', 'assigned', 'in_progress'].includes(issue.status)) {
    throw new AppError(409, `Cannot assign from status ${issue.status}`);
  }
  const updated = await IssueRepo.update(issue.id, fields);
  await EngRepo.addHistory({
    issueId: issue.id, fromStatus, toStatus: 'assigned', actorId: actor.id, departmentId: deptId, note,
  });
  await Notify.notifyStatusChange(updated, actor.id);
  emitIssueUpdated(updated, { fromStatus, toStatus: 'assigned' });
  return updated;
}
