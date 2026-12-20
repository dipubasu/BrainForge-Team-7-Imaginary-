import { query, execute } from '../config/db.js';
import { newId, nowIso } from '../utils/http.js';

const pub = (u) => u && ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role,
  department_id: u.department_id, points: u.points, is_active: u.is_active === undefined ? true : Boolean(u.is_active),
  badges: JSON.parse(u.badges || '[]'), created_at: u.created_at,
});
export const toPublic = pub;

export async function findById(id) {
  const rows = await query('SELECT * FROM users WHERE id = ?', [id]);
  return rows[0] || null;
}
export async function findByIdentifier(identifier) {
  const rows = await query(
    'SELECT * FROM users WHERE email = ? OR phone = ? LIMIT 1', [identifier, identifier]);
  return rows[0] || null;
}
export async function create({ name, email = null, phone = null, passwordHash, role = 'citizen', departmentId = null }) {
  const ts = nowIso();
  const id = newId();
  await execute(
    'INSERT INTO users (id, name, email, phone, password_hash, role, department_id, points, badges, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)',
    [id, name, email, phone, passwordHash, role, departmentId, '[]', ts, ts]);
  return findById(id);
}
export async function list({ role = null, departmentId = null, limit = 100, offset = 0 } = {}) {
  const where = []; const params = [];
  if (role) { where.push('role = ?'); params.push(role); }
  if (departmentId) { where.push('department_id = ?'); params.push(departmentId); }
  const sql = `SELECT * FROM users ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at ASC LIMIT ? OFFSET ?`;
  return (await query(sql, [...params, limit, offset])).map(pub);
}
export async function updatePassword(userId, passwordHash) {
  await execute('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [passwordHash, nowIso(), userId]);
}
export async function setActive(userId, active) {
  await execute('UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?', [active ? 1 : 0, nowIso(), userId]);
}
export async function addPoints(userId, points) {
  await execute('UPDATE users SET points = points + ?, updated_at = ? WHERE id = ?', [points, nowIso(), userId]);
}
export async function awardBadge(userId, badge) {
  const user = await findById(userId);
  if (!user) return;
  const badges = JSON.parse(user.badges || '[]');
  if (!badges.includes(badge)) badges.push(badge);
  await execute('UPDATE users SET badges = ?, updated_at = ? WHERE id = ?', [JSON.stringify(badges), nowIso(), userId]);
}
export async function leaderboard(limit = 20) {
  return (await query(
    'SELECT id, name, points, badges, role FROM users WHERE role = ? ORDER BY points DESC, name ASC LIMIT ?',
    ['citizen', limit])).map((u) => ({ ...u, badges: JSON.parse(u.badges || '[]') }));
}
