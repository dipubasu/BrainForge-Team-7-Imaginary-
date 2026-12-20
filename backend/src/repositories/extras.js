import { query, execute } from '../config/db.js';
import { newId, nowIso } from '../utils/http.js';

// announcements / emergency / maintenance ----------------------------------
export async function createAnnouncement(d) {
  const id = newId();
  await execute('INSERT INTO announcements (id, created_by, ward, title, message, latitude, longitude, starts_at, ends_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, d.createdBy, d.ward || null, d.title, d.message, d.latitude ?? null, d.longitude ?? null, d.startsAt || null, d.endsAt || null, nowIso()]);
  return (await query('SELECT * FROM announcements WHERE id = ?', [id]))[0];
}
export async function listAnnouncements(ward = null) {
  return query(`SELECT * FROM announcements ${ward ? 'WHERE ward = ?' : ''} ORDER BY created_at DESC LIMIT 100`, ward ? [ward] : []);
}
export async function createEmergency(d) {
  const id = newId();
  await execute('INSERT INTO emergency_alerts (id, created_by, title, message, ward, severity, starts_at, ends_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, d.createdBy, d.title, d.message, d.ward || null, d.severity || null, d.startsAt || null, d.endsAt || null, nowIso()]);
  return (await query('SELECT * FROM emergency_alerts WHERE id = ?', [id]))[0];
}
export async function listEmergency() {
  return query('SELECT * FROM emergency_alerts ORDER BY created_at DESC LIMIT 50');
}
export async function createMaintenance(d) {
  const id = newId();
  await execute('INSERT INTO maintenance_schedules (id, department_id, ward, title, description, starts_at, ends_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, d.departmentId || null, d.ward || null, d.title, d.description || null, d.startsAt || null, d.endsAt || null, d.createdBy]);
  return (await query('SELECT * FROM maintenance_schedules WHERE id = ?', [id]))[0];
}
export async function listMaintenance() {
  return query('SELECT * FROM maintenance_schedules ORDER BY starts_at ASC LIMIT 100');
}

// area subscriptions --------------------------------------------------------
export async function createAreaSubscription(d) {
  const id = newId();
  await execute('INSERT INTO area_subscriptions (id, user_id, ward, latitude, longitude, radius_m, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, d.userId, d.ward || null, d.latitude ?? null, d.longitude ?? null, d.radiusM ?? 1000, nowIso()]);
  return (await query('SELECT * FROM area_subscriptions WHERE id = ?', [id]))[0];
}
export async function listAreaSubscriptions(userId) {
  return query('SELECT * FROM area_subscriptions WHERE user_id = ? ORDER BY created_at DESC', [userId]);
}
export async function deleteAreaSubscription(id, userId) {
  await execute('DELETE FROM area_subscriptions WHERE id = ? AND user_id = ?', [id, userId]);
}
export async function subscribersNear(ward, lat, lng) {
  if (ward) {
    return (await query('SELECT user_id FROM area_subscriptions WHERE ward = ?', [ward])).map((r) => r.user_id);
  }
  return lat == null ? [] : (await query('SELECT user_id FROM area_subscriptions WHERE latitude IS NOT NULL AND longitude IS NOT NULL', [])).map((r) => r.user_id);
}

// QR locations ---------------------------------------------------------------
export async function createQrLocation(d) {
  const id = newId();
  const code = d.qrCode || `QR-${id.slice(0, 8).toUpperCase()}`;
  await execute('INSERT INTO qr_locations (id, name, latitude, longitude, ward, qr_code, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, d.name, d.latitude, d.longitude, d.ward || null, code, d.createdBy, nowIso()]);
  return (await query('SELECT * FROM qr_locations WHERE id = ?', [id]))[0];
}
export async function listQrLocations() {
  return query('SELECT * FROM qr_locations ORDER BY created_at DESC LIMIT 100');
}
export async function findQrLocation(code) {
  return (await query('SELECT * FROM qr_locations WHERE qr_code = ?', [code]))[0] || null;
}

// audit / settings / photos / badges / trips / feedback / voice -------------
export async function addAudit({ adminId, action, tableName = null, rowId = null, details = null }) {
  await execute('INSERT INTO audit_logs (id, admin_id, action, table_name, row_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [newId(), adminId, action, tableName, rowId, details ? JSON.stringify(details) : null, nowIso()]);
}
export async function listAudit(limit = 100) {
  return query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?', [limit]);
}
export async function setSetting(key, value, updatedBy) {
  const ex = await query('SELECT id FROM settings WHERE key = ?', [key]);
  if (ex.length) await execute('UPDATE settings SET value = ?, updated_by = ?, updated_at = ? WHERE key = ?', [value, updatedBy, nowIso(), key]);
  else await execute('INSERT INTO settings (id, key, value, updated_by, updated_at) VALUES (?, ?, ?, ?, ?)', [newId(), key, value, updatedBy, nowIso()]);
}
export async function getSettings() {
  return query('SELECT key, value FROM settings');
}
export async function addIssuePhoto({ issueId, uploadedBy, photoWebp, kind }) {
  const id = newId();
  await execute('INSERT INTO issue_photos (id, issue_id, uploaded_by, photo_webp, kind, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, issueId, uploadedBy, photoWebp, kind, nowIso()]);
  return id;
}
export async function photosFor(issueId) {
  return query('SELECT * FROM issue_photos WHERE issue_id = ? ORDER BY created_at ASC', [issueId]);
}
export async function createBadge({ name, description = null, pointsRequired = 0 }) {
  const ex = await query('SELECT * FROM badges WHERE name = ?', [name]);
  if (ex.length) return ex[0];
  const id = newId();
  await execute('INSERT INTO badges (id, name, description, points_required) VALUES (?, ?, ?, ?)', [id, name, description, pointsRequired]);
  return (await query('SELECT * FROM badges WHERE id = ?', [id]))[0];
}
export async function listBadges() {
  return query('SELECT * FROM badges ORDER BY points_required ASC');
}
export async function awardBadgeRow(userId, badgeName) {
  const badge = (await query('SELECT * FROM badges WHERE name = ?', [badgeName]))[0];
  if (!badge) return false;
  const ex = await query('SELECT id FROM user_badges WHERE user_id = ? AND badge_id = ?', [userId, badge.id]);
  if (ex.length) return false;
  await execute('INSERT INTO user_badges (id, user_id, badge_id, earned_at) VALUES (?, ?, ?, ?)', [newId(), userId, badge.id, nowIso()]);
  return true;
}
export async function createTrip({ departmentId, assignedTo = null, plannedAt = null, issueIds = [] }) {
  const id = newId();
  await execute('INSERT INTO trips (id, department_id, assigned_to, status, planned_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, departmentId, assignedTo, 'planned', plannedAt, nowIso()]);
  for (const [i, issueId] of issueIds.entries()) {
    await execute('INSERT INTO trip_stops (id, trip_id, issue_id, stop_order) VALUES (?, ?, ?, ?)', [newId(), id, issueId, i + 1]);
  }
  return (await query('SELECT * FROM trips WHERE id = ?', [id]))[0];
}
export async function listTrips() {
  return query('SELECT * FROM trips ORDER BY created_at DESC LIMIT 50');
}
export async function addFeedback({ userId, issueId = null, rating = null, message = null }) {
  const id = newId();
  await execute('INSERT INTO feedback (id, user_id, issue_id, rating, message, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, userId, issueId, rating, message, nowIso()]);
  return id;
}
export async function addVoiceNote({ issueId = null, userId, transcript }) {
  const id = newId();
  await execute('INSERT INTO voice_notes (id, issue_id, user_id, audio_url, transcript, created_at) VALUES (?, ?, ?, NULL, ?, ?)',
    [id, issueId, userId, transcript, nowIso()]);
  return id;
}

// --- Update/delete CRUD (Phase 4) -------------------------------------------
async function updateRow(table, id, fields) {
  const cols = Object.keys(fields);
  if (cols.length) await execute(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => fields[c]), id]);
}
export async function getAnnouncementById(id) { return (await query('SELECT * FROM announcements WHERE id = ?', [id]))[0] || null; }
export async function updateAnnouncement(id, fields) { await updateRow('announcements', id, fields); return getAnnouncementById(id); }
export async function deleteAnnouncement(id) { await execute('DELETE FROM announcements WHERE id = ?', [id]); }

export async function getMaintenanceById(id) { return (await query('SELECT * FROM maintenance_schedules WHERE id = ?', [id]))[0] || null; }
export async function updateMaintenance(id, fields) { await updateRow('maintenance_schedules', id, fields); return getMaintenanceById(id); }
export async function deleteMaintenance(id) { await execute('DELETE FROM maintenance_schedules WHERE id = ?', [id]); }

export async function getQrById(id) { return (await query('SELECT * FROM qr_locations WHERE id = ?', [id]))[0] || null; }
export async function updateQrLocation(id, fields) { await updateRow('qr_locations', id, fields); return getQrById(id); }
export async function deleteQrLocation(id) { await execute('DELETE FROM qr_locations WHERE id = ?', [id]); }

export async function getTripById(id) { return (await query('SELECT * FROM trips WHERE id = ?', [id]))[0] || null; }
export async function updateTrip(id, fields) { await updateRow('trips', id, fields); return getTripById(id); }
export async function deleteTrip(id) {
  await execute('DELETE FROM trip_stops WHERE trip_id = ?', [id]);
  await execute('DELETE FROM trips WHERE id = ?', [id]);
}
