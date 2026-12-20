import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import * as UserRepo from '../repositories/users.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, AppError, nowIso } from '../utils/http.js';
import { execute, query } from '../config/db.js';
import { newId } from '../utils/http.js';
import { config } from '../config/env.js';

const router = Router();
const identifier = z.string().min(3).max(120);
const registerSchema = z.object({
  name: z.string().min(2).max(80),
  phone_or_email: identifier,
  email: z.string().email().optional(),
  phone: z.string().min(6).max(30).optional(),
  password: z.string().min(6).max(100),
}).refine((v) => v.phone_or_email || v.email || v.phone, { message: 'phone or email is required' });

const loginSchema = z.object({ phone_or_email: identifier.optional(), identifier: identifier.optional(), password: z.string().min(1) })
  .refine((v) => v.phone_or_email || v.identifier, { message: 'phone_or_email is required' });

function splitIdentifier(body) {
  const raw = body.phone_or_email || body.email || body.phone || '';
  if (body.email) return { email: body.email, phone: body.phone || null };
  if (body.phone && !body.phone_or_email) return { email: null, phone: body.phone };
  return raw.includes('@') ? { email: raw, phone: null } : { email: null, phone: raw };
}

/** Public signup creates CITIZEN accounts only (spec). Admin/dept accounts are admin-created. */
router.post('/register', authLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { email, phone } = splitIdentifier(req.validated);
  const existing = await UserRepo.findByIdentifier(email || phone);
  if (existing) throw new AppError(409, 'An account with this phone/email already exists');
  const passwordHash = await bcrypt.hash(req.validated.password, 10);
  const user = await UserRepo.create({ name: req.validated.name, email, phone, passwordHash, role: 'citizen' });
  await UserRepo.awardBadge(user.id, 'First Report').catch(() => {});
  res.status(201).json({ token: signToken(user), user: UserRepo.toPublic(user) });
}));

router.post('/login', authLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const idf = req.validated.phone_or_email || req.validated.identifier;
  const user = await UserRepo.findByIdentifier(idf);
  if (!user || !(await bcrypt.compare(req.validated.password, user.password_hash))) {
    throw new AppError(401, 'Invalid phone/email or password');
  }
  res.json({ token: signToken(user), user: UserRepo.toPublic(user) });
}));

router.get('/me', requireAuth, (req, res) => res.json({ user: UserRepo.toPublic(req.user) }));

/** Simulated OTP (hackathon flow demo only, spec Part 1 identity note). */
router.post('/otp/request', authLimiter, validate(z.object({ phone_or_email: identifier })), asyncHandler(async (req, res) => {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const codeHash = await bcrypt.hash(code, 4);
  const expires = new Date(Date.now() + 10 * 60000).toISOString();
  await execute('INSERT INTO otp_codes (id, phone_or_email, code_hash, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [newId(), req.validated.phone_or_email, codeHash, 'login_or_register', expires, nowIso()]);
  res.json({
    simulation: true, expires_at: expires,
    ...(config.isProd ? {} : { dev_code: code }),
    message: 'OTP simulated: in production this is sent by SMS/email provider',
  });
}));

router.post('/otp/verify', authLimiter, validate(z.object({ phone_or_email: identifier, code: z.string().min(4).max(10) })), asyncHandler(async (req, res) => {
  const rows = await query(
    "SELECT * FROM otp_codes WHERE phone_or_email = ? AND purpose = 'login_or_register' AND used_at IS NULL ORDER BY created_at DESC LIMIT 5",
    [req.validated.phone_or_email]);
  const now = new Date();
  for (const row of rows) {
    if (new Date(row.expires_at) < now) continue;
    if (await bcrypt.compare(req.validated.code, row.code_hash)) {
      await execute('UPDATE otp_codes SET used_at = ? WHERE id = ?', [nowIso(), row.id]);
      const user = await UserRepo.findByIdentifier(req.validated.phone_or_email);
      return res.json({ verified: true, simulation: true, ...(user ? { token: signToken(user), user: UserRepo.toPublic(user) } : {}) });
    }
  }
  throw new AppError(400, 'Invalid or expired OTP');
}));

export default router;
