import * as EngRepo from '../repositories/engagement.js';
import * as ExtraRepo from '../repositories/extras.js';
import { AppError } from '../utils/http.js';

export async function list(userId, q) {
  return { notifications: await EngRepo.listNotifications(userId, { unreadOnly: q.unread === '1', limit: Math.min(200, Number(q.limit || 50)), offset: Number(q.offset || 0) }) };
}
export async function unreadCount(userId) { return { unread: await EngRepo.unreadCount(userId) }; }
export async function markRead(id, userId) { await EngRepo.markRead(id, userId); return { ok: true }; }
export async function markAllRead(userId) { await EngRepo.markAllRead(userId); return { ok: true }; }
export async function createAreaSubscription(userId, v) {
  if (!v.ward && v.latitude == null) throw new AppError(422, 'ward or latitude/longitude is required');
  return { subscription: await ExtraRepo.createAreaSubscription({ userId, ward: v.ward, latitude: v.latitude, longitude: v.longitude, radiusM: v.radius_m }) };
}
export async function listAreaSubscriptions(userId) { return { subscriptions: await ExtraRepo.listAreaSubscriptions(userId) }; }
export async function deleteAreaSubscription(id, userId) { await ExtraRepo.deleteAreaSubscription(id, userId); return { ok: true }; }
