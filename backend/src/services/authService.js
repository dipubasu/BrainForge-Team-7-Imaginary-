import bcrypt from 'bcryptjs';
import * as UserRepo from '../repositories/users.js';
import * as TokenRepo from '../repositories/tokens.js';
import { signToken } from '../middleware/auth.js';
import { AppError, nowIso } from '../utils/http.js';
import { config } from '../config/env.js';

export const SIMULATED_MSG = 'Simulated OTP — no real SMS/email is sent in the hackathon build';

export function splitIdentifier(body) {
  const raw = body.phone_or_email || body.email || body.phone || '';
  if (body.email) return { email: body.email, phone: body.phone || null };
  if (body.phone && !body.phone_or_email) return { email: null, phone: body.phone };
  return raw.includes('@') ? { email: raw, phone: null } : { email: null, phone: raw };
}
const isActive = (u) => u.is_active === undefined || Boolean(u.is_active);
export async function issueTokens(user) {
  const { token: refreshToken } = await TokenRepo.createRefreshToken(user.id);
  return { token: signToken(user), refresh_token: refreshToken };
}

export async function register({ name, email, phone, password }) {
  const existing = await UserRepo.findByIdentifier(email || phone);
  if (existing) throw new AppError(409, 'An account with this phone/email already exists');
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await UserRepo.create({ name, email, phone, passwordHash, role: 'citizen' });
  await UserRepo.awardBadge(user.id, 'First Report').catch(() => {});
  return { ...(await issueTokens(user)), user: UserRepo.toPublic(user) };
}

export async function login(identifier, password) {
  const user = await UserRepo.findByIdentifier(identifier);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError(401, 'Invalid phone/email or password');
  }
  if (!isActive(user)) throw new AppError(403, 'Account is deactivated');
  return { ...(await issueTokens(user)), user: UserRepo.toPublic(user) };
}

export async function refresh(refreshToken) {
  const row = await TokenRepo.findValidRefreshToken(refreshToken);
  if (!row) throw new AppError(401, 'Invalid or expired refresh token');
  const user = await UserRepo.findById(row.user_id);
  if (!user || !isActive(user)) throw new AppError(401, 'Invalid refresh token');
  await TokenRepo.revokeRefreshToken(refreshToken);
  return { ...(await issueTokens(user)), user: UserRepo.toPublic(user) };
}

export async function logout({ refreshToken, user }) {
  if (refreshToken) await TokenRepo.revokeRefreshToken(refreshToken);
  else if (user) await TokenRepo.revokeAllRefreshTokens(user.id);
  else throw new AppError(401, 'Login required');
  return { logged_out: true };
}

export async function changePassword(user, currentPassword, newPassword) {
  if (!(await bcrypt.compare(currentPassword, user.password_hash))) {
    throw new AppError(401, 'Current password is incorrect');
  }
  await UserRepo.updatePassword(user.id, await bcrypt.hash(newPassword, 10));
  await TokenRepo.revokeAllRefreshTokens(user.id);
  return { changed: true, message: 'Password changed. Refresh tokens revoked — log in again.' };
}

async function verifyOtp(identifier, purpose, code) {
  const rows = await TokenRepo.findOtpCandidates(identifier, purpose);
  const now = new Date();
  for (const row of rows) {
    if (new Date(row.expires_at) < now) continue;
    if (await bcrypt.compare(code, row.code_hash)) return row;
  }
  return null;
}
async function sendSimulatedOtp(identifier, purpose) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const codeHash = await bcrypt.hash(code, 4);
  const expires = new Date(Date.now() + 10 * 60000).toISOString();
  await TokenRepo.createOtp(identifier, purpose, codeHash, expires);
  return { code, expires };
}

export async function requestOtp(identifier) {
  const { code, expires } = await sendSimulatedOtp(identifier, 'login_or_register');
  return { simulation: true, simulated: true, message: SIMULATED_MSG, expires_at: expires, ...(config.isProd ? {} : { dev_code: code }) };
}

export async function verifyOtpLogin(identifier, code) {
  const row = await verifyOtp(identifier, 'login_or_register', code);
  if (!row) throw new AppError(400, 'Invalid or expired OTP');
  await TokenRepo.markOtpUsed(row.id);
  const user = await UserRepo.findByIdentifier(identifier);
  return {
    verified: true, simulation: true, simulated: true, message: SIMULATED_MSG,
    ...(user && isActive(user) ? await issueTokens(user) : {}),
    ...(user ? { user: UserRepo.toPublic(user) } : {}),
  };
}

export async function forgotPassword(identifier) {
  const user = await UserRepo.findByIdentifier(identifier);
  let extra = {};
  if (user) {
    const { code, expires } = await sendSimulatedOtp(identifier, 'reset_password');
    extra = { expires_at: expires, ...(config.isProd ? {} : { dev_code: code }) };
  }
  return { simulation: true, simulated: true, message: `${SIMULATED_MSG}. If the account exists, use the OTP with POST /auth/reset-password.`, ...extra };
}

export async function resetPassword(identifier, code, newPassword) {
  const row = await verifyOtp(identifier, 'reset_password', code);
  if (!row) throw new AppError(400, 'Invalid or expired OTP');
  const user = await UserRepo.findByIdentifier(identifier);
  if (!user) throw new AppError(404, 'User not found');
  await TokenRepo.markOtpUsed(row.id);
  await UserRepo.updatePassword(user.id, await bcrypt.hash(newPassword, 10));
  await TokenRepo.revokeAllRefreshTokens(user.id);
  return { reset: true, simulation: true, simulated: true, message: SIMULATED_MSG };
}
