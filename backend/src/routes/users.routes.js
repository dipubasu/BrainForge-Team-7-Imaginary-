import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import * as UserRepo from '../repositories/users.js';
import * as MetaRepo from '../repositories/meta.js';
import * as ExtraRepo from '../repositories/extras.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, AppError } from '../utils/http.js';
import { execute } from '../config/db.js';
import { nowIso } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

const createSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().optional().nullable(),
  phone: z.string().min(6).max(30).optional().nullable(),
  phone_or_email: z.string().min(3).optional(),
  password: z.string().min(6).max(100),
  role: z.enum(['citizen', 'admin', 'department']),
  department_id: z.string().optional().nullable(),
}).refine((v) => v.email || v.phone || v.phone_or_email, { message: 'phone or email is required' });

/** Admin-created accounts only (spec: admin/dept never via public signup). */
router.post('/', requireRole('admin'), validate(createSchema), asyncHandler(async (req, res) => {
  const v = req.validated;
  let { email = null, phone = null } = v;
  if (!email && !phone && v.phone_or_email) {
    if (v.phone_or_email.includes('@')) email = v.phone_or_email; else phone = v.phone_or_email;
  }
  if (v.role !== 'citizen' && !v.department_id && v.role === 'department') {
    throw new AppError(422, 'department_id is required for department accounts');
  }
  if (v.department_id && !(await MetaRepo.findDepartmentById(v.department_id))) {
    throw new AppError(404, 'Department not found');
  }
  const existing = await UserRepo.findByIdentifier(email || phone);
  if (existing) throw new AppError(409, 'User already exists');
  const passwordHash = await bcrypt.hash(v.password, 10);
  const user = await UserRepo.create({ name: v.name, email, phone, passwordHash, role: v.role, departmentId: v.department_id || null });
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'user.create', tableName: 'users', rowId: user.id, details: { role: v.role } });
  res.status(201).json({ user: UserRepo.toPublic(user) });
}));

router.get('/', requireRole('admin'), asyncHandler(async (req, res) => {
  const users = await UserRepo.list({
    role: req.query.role || null, departmentId: req.query.department_id || null,
    limit: Math.min(200, Number(req.query.limit || 100)), offset: Number(req.query.offset || 0),
  });
  res.json({ users });
}));

router.get('/leaderboard', optionalAuth, asyncHandler(async (_req, res) => {
  res.json({ leaderboard: await UserRepo.leaderboard(Math.min(100, Number(_req.query.limit || 20))) });
}));

router.get('/badges', asyncHandler(async (_req, res) => res.json({ badges: await ExtraRepo.listBadges() })));

router.get('/:id', asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin' && req.user.id !== req.params.id) throw new AppError(403, 'Forbidden');
  const user = await UserRepo.findById(req.params.id);
  if (!user) throw new AppError(404, 'User not found');
  res.json({ user: UserRepo.toPublic(user) });
}));

router.patch('/:id', requireRole('admin'), validate(z.object({
  name: z.string().min(2).max(80).optional(),
  role: z.enum(['citizen', 'admin', 'department']).optional(),
  department_id: z.string().nullable().optional(),
})), asyncHandler(async (req, res) => {
  const user = await UserRepo.findById(req.params.id);
  if (!user) throw new AppError(404, 'User not found');
  const v = req.validated;
  if (v.department_id && !(await MetaRepo.findDepartmentById(v.department_id))) throw new AppError(404, 'Department not found');
  if (v.name !== undefined) await execute('UPDATE users SET name = ?, updated_at = ? WHERE id = ?', [v.name, nowIso(), user.id]);
  if (v.role !== undefined) await execute('UPDATE users SET role = ?, updated_at = ? WHERE id = ?', [v.role, nowIso(), user.id]);
  if (v.department_id !== undefined) await execute('UPDATE users SET department_id = ?, updated_at = ? WHERE id = ?', [v.department_id, nowIso(), user.id]);
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'user.update', tableName: 'users', rowId: user.id, details: v });
  res.json({ user: UserRepo.toPublic(await UserRepo.findById(user.id)) });
}));

export default router;
