import { z } from 'zod';
import * as svc from '../services/usersService.js';
import { asyncHandler } from '../utils/http.js';

const createSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().optional().nullable(),
  phone: z.string().min(6).max(30).optional().nullable(),
  phone_or_email: z.string().min(3).optional(),
  password: z.string().min(6).max(100),
  role: z.enum(['citizen', 'admin', 'department']),
  department_id: z.string().optional().nullable(),
}).refine((v) => v.email || v.phone || v.phone_or_email, { message: 'phone or email is required' });

export const create = asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createUser(createSchema.parse(req.body), req.user.id));
});
export const list = asyncHandler(async (req, res) => res.json(await svc.listUsers(req.query)));
export const leaderboard = asyncHandler(async (req, res) => res.json(await svc.leaderboard(req.query.limit)));
export const badges = asyncHandler(async (_req, res) => res.json(await svc.badges()));
export const get = asyncHandler(async (req, res) => res.json(await svc.getUser(req.user, req.params.id)));
export const update = asyncHandler(async (req, res) => {
  const body = z.object({
    name: z.string().min(2).max(80).optional(),
    role: z.enum(['citizen', 'admin', 'department']).optional(),
    department_id: z.string().nullable().optional(),
  }).parse(req.body);
  res.json(await svc.updateUser(req.params.id, body, req.user.id));
});
export const deactivate = asyncHandler(async (req, res) => res.json(await svc.deactivateUser(req.params.id, req.user.id)));
