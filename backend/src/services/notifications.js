import * as EngRepo from '../repositories/engagement.js';
import * as UserRepo from '../repositories/users.js';
import * as ExtraRepo from '../repositories/extras.js';
import { emitNotification } from '../realtime/socket.js';
import { distanceMeters } from '../utils/geo.js';

/** Notify reporter + supporters + followers on every status change (spec). */
export async function notifyStatusChange(issue, actorId) {
  const recipients = new Set([
    issue.reporter_id,
    ...(await EngRepo.supporterIds(issue.id)),
    ...(await EngRepo.followerIds(issue.id)),
  ]);
  recipients.delete(actorId);
  const created = [];
  for (const userId of recipients) {
    if (!userId) continue;
    const n = await EngRepo.createNotification({
      userId, issueId: issue.id, type: 'status_change',
      title: `Issue ${issue.status.replace('_', ' ')}`,
      message: `Your issue "${(issue.title || issue.description || '').slice(0, 60)}" is now ${issue.status.replace('_', ' ')}`,
    });
    emitNotification(userId, n);
    created.push(n);
  }
  return created;
}

/** Red-zone alerts to citizens subscribed to that ward/area. */
export async function notifyAreaSubscribers(issue) {
  const ids = await ExtraRepo.subscribersNear(issue.ward, issue.lat, issue.lng);
  for (const userId of [...new Set(ids)]) {
    if (userId === issue.reporter_id) continue;
    const n = await EngRepo.createNotification({
      userId, issueId: issue.id, type: 'area_alert',
      title: 'New problem near you',
      message: `A new ${issue.status} issue was reported in ${issue.ward || 'your area'}`,
    });
    emitNotification(userId, n);
  }
}

/** Citizen points: report verified +5, confirmed resolved +10, support given +1 handled in route. */
export async function awardReportPoints(issue, kind) {
  const pts = kind === 'verified' ? 5 : kind === 'confirmed' ? 10 : 0;
  if (!pts) return;
  await UserRepo.addPoints(issue.reporter_id, pts);
  if (kind === 'verified') await UserRepo.awardBadge(issue.reporter_id, 'First Verified');
  if (kind === 'confirmed') await UserRepo.awardBadge(issue.reporter_id, 'Ward Watcher');
}

export { distanceMeters };
