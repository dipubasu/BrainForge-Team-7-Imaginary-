import { query, execute } from '../config/db.js';
import { newId, nowIso } from '../utils/http.js';

// supports + follows -------------------------------------------------------
export async function addSupport(issueId, userId) {
  const existing = await query('SELECT id FROM supports WHERE issue_id = ? AND user_id = ?', [issueId, userId]);
  if (existing.length) return { already: true };
  await execute('INSERT INTO supports (id, issue_id, user_id, created_at) VALUES (?, ?, ?, ?)',
    [newId(), issueId, userId, nowIso()]);
  return { already: false };
}
export async function removeSupport(issueId, userId) {
  await execute('DELETE FROM supports WHERE issue_id = ? AND user_id = ?', [issueId, userId]);
}
export async function supportCount(issueId) {
  const rows = await query('SELECT COUNT(*) AS n FROM supports WHERE issue_id = ?', [issueId]);
  return Number(rows[0]?.n || 0);
}
export async function supporterIds(issueId) {
  return (await query('SELECT user_id FROM supports WHERE issue_id = ?', [issueId])).map((r) => r.user_id);
}
export async function hasSupported(issueId, userId) {
  return (await query('SELECT id FROM supports WHERE issue_id = ? AND user_id = ?', [issueId, userId])).length > 0;
}
export async function follow(issueId, userId) {
  const ex = await query('SELECT id FROM follows WHERE issue_id = ? AND user_id = ?', [issueId, userId]);
  if (!ex.length) {
    await execute('INSERT INTO follows (id, issue_id, user_id, created_at) VALUES (?, ?, ?, ?)',
      [newId(), issueId, userId, nowIso()]);
  }
}
export async function followerIds(issueId) {
  return (await query('SELECT user_id FROM follows WHERE issue_id = ?', [issueId])).map((r) => r.user_id);
}

// status history -----------------------------------------------------------
export async function addHistory({ issueId, fromStatus = null, toStatus, actorId = null, departmentId = null, note = null, createdAt = null }) {
  await execute(
    'INSERT INTO status_history (id, issue_id, from_status, to_status, actor_id, department_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [newId(), issueId, fromStatus, toStatus, actorId, departmentId, note, createdAt || nowIso()]);
}
export async function historyFor(issueId) {
  return query('SELECT * FROM status_history WHERE issue_id = ? ORDER BY created_at ASC', [issueId]);
}

// notifications ------------------------------------------------------------
export async function createNotification({ userId, issueId = null, type, title, message }) {
  const id = newId();
  await execute(
    'INSERT INTO notifications (id, user_id, issue_id, type, title, message, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
    [id, userId, issueId, type, title, message, nowIso()]);
  return { id, user_id: userId, issue_id: issueId, type, title, message, is_read: 0, created_at: nowIso() };
}
export async function listNotifications(userId, { unreadOnly = false, limit = 50, offset = 0 } = {}) {
  const rows = await query(
    `SELECT * FROM notifications WHERE user_id = ? ${unreadOnly ? 'AND is_read = 0' : ''} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [userId, limit, offset]);
  return rows;
}
export async function unreadCount(userId) {
  const rows = await query('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
  return Number(rows[0]?.n || 0);
}
export async function markRead(id, userId) {
  await execute('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, userId]);
}
export async function markAllRead(userId) {
  await execute('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [userId]);
}

// comments -----------------------------------------------------------------
export async function addComment({ issueId, userId, body }) {
  const id = newId();
  await execute('INSERT INTO comments (id, issue_id, user_id, body, is_hidden, created_at) VALUES (?, ?, ?, ?, 0, ?)',
    [id, issueId, userId, body, nowIso()]);
  return (await query('SELECT * FROM comments WHERE id = ?', [id]))[0];
}
export async function commentsFor(issueId, { includeHidden = false } = {}) {
  return query(`SELECT * FROM comments WHERE issue_id = ? ${includeHidden ? '' : 'AND is_hidden = 0'} ORDER BY created_at ASC`, [issueId]);
}
export async function findCommentById(id) {
  return (await query('SELECT * FROM comments WHERE id = ?', [id]))[0] || null;
}
export async function updateCommentBody(id, body) {
  await execute('UPDATE comments SET body = ? WHERE id = ?', [body, id]);
  return findCommentById(id);
}
export async function setCommentHidden(id, hidden) {
  await execute('UPDATE comments SET is_hidden = ? WHERE id = ?', [hidden ? 1 : 0, id]);
}
export async function deleteComment(id) { await execute('DELETE FROM comments WHERE id = ?', [id]); }

// community verification + flags -------------------------------------------
export async function upsertVerification(issueId, userId, stillThere) {
  const ex = await query('SELECT id FROM community_verifications WHERE issue_id = ? AND user_id = ?', [issueId, userId]);
  if (ex.length) {
    await execute('UPDATE community_verifications SET still_there = ?, created_at = ? WHERE id = ?',
      [stillThere ? 1 : 0, nowIso(), ex[0].id]);
  } else {
    await execute('INSERT INTO community_verifications (id, issue_id, user_id, still_there, created_at) VALUES (?, ?, ?, ?, ?)',
      [newId(), issueId, userId, stillThere ? 1 : 0, nowIso()]);
  }
}
export async function verificationSummary(issueId) {
  const rows = await query(
    'SELECT SUM(CASE WHEN still_there = 1 THEN 1 ELSE 0 END) AS yes_votes, SUM(CASE WHEN still_there = 0 THEN 1 ELSE 0 END) AS no_votes, COUNT(*) AS total FROM community_verifications WHERE issue_id = ?',
    [issueId]);
  const r = rows[0] || {};
  return { still_there: Number(r.yes_votes || 0), not_there: Number(r.no_votes || 0), total: Number(r.total || 0) };
}
export async function addFlag({ issueId, userId, reason }) {
  const id = newId();
  await execute('INSERT INTO issue_flags (id, issue_id, user_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, issueId, userId, reason || null, 'pending', nowIso()]);
  return id;
}
export async function listFlags(status = 'pending') {
  return query('SELECT * FROM issue_flags WHERE status = ? ORDER BY created_at ASC', [status]);
}
