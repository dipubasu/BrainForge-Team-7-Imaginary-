import bcrypt from 'bcryptjs';
import * as UserRepo from '../repositories/users.js';
import * as MetaRepo from '../repositories/meta.js';
import * as ExtraRepo from '../repositories/extras.js';
import { AppError, nowIso } from '../utils/http.js';
import { execute } from '../config/db.js';

export async function createUser(v, adminId) {
  let { email = null, phone = null } = v;
  if (!email && !phone && v.phone_or_email) {
    if (v.phone_or_email.includes('@')) email = v.phone_or_email; else phone = v.phone_or_email;
  }
  if (v.role === 'department' && !v.department_id) throw new AppError(422, 'department_id is required for department accounts');
  if (v.department_id && !(await MetaRepo.findDepartmentById(v.department_id))) throw new AppError(404, 'Department not found');
  const existing = await UserRepo.findByIdentifier(email || phone);
  if (existing) throw new AppError(409, 'User already exists');
  const passwordHash = await bcrypt.hash(v.password, 10);
  const user = await UserRepo.create({ name: v.name, email, phone, passwordHash, role: v.role, departmentId: v.department_id || null });
  await ExtraRepo.addAudit({ adminId, action: 'user.create', tableName: 'users', rowId: user.id, details: { role: v.role } });
  return { user: UserRepo.toPublic(user) };
}

export async function listUsers(q) {
  return { users: await UserRepo.list({ role: q.role || null, departmentId: q.department_id || null, limit: Math.min(200, Number(q.limit || 100)), offset: Number(q.offset || 0) }) };
}
export async function leaderboard(limit) {
  return { leaderboard: await UserRepo.leaderboard(Math.min(100, Number(limit || 20))) };
}
export async function badges() { return { badges: await ExtraRepo.listBadges() }; }

export async function getUser(requester, id) {
  if (requester.role !== 'admin' && requester.id !== id) throw new AppError(403, 'Forbidden');
  const user = await UserRepo.findById(id);
  if (!user) throw new AppError(404, 'User not found');
  return { user: UserRepo.toPublic(user) };
}

export async function updateUser(id, v, adminId) {
  const user = await UserRepo.findById(id);
  if (!user) throw new AppError(404, 'User not found');
  if (v.department_id && !(await MetaRepo.findDepartmentById(v.department_id))) throw new AppError(404, 'Department not found');
  if (v.name !== undefined) await execute('UPDATE users SET name = ?, updated_at = ? WHERE id = ?', [v.name, nowIso(), user.id]);
  if (v.role !== undefined) await execute('UPDATE users SET role = ?, updated_at = ? WHERE id = ?', [v.role, nowIso(), user.id]);
  if (v.department_id !== undefined) await execute('UPDATE users SET department_id = ?, updated_at = ? WHERE id = ?', [v.department_id, nowIso(), user.id]);
  await ExtraRepo.addAudit({ adminId, action: 'user.update', tableName: 'users', rowId: user.id, details: v });
  return { user: UserRepo.toPublic(await UserRepo.findById(user.id)) };
}

export async function deactivateUser(id, adminId) {
  const user = await UserRepo.findById(id);
  if (!user) throw new AppError(404, 'User not found');
  await UserRepo.setActive(id, false);
  await ExtraRepo.addAudit({ adminId, action: 'user.deactivate', tableName: 'users', rowId: id });
  return { user: UserRepo.toPublic(await UserRepo.findById(id)) };
}
