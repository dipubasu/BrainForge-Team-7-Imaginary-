import { createHash, randomBytes } from 'node:crypto';
import { query, execute } from '../config/db.js';
import { newId, nowIso } from '../utils/http.js';

const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

/** Refresh tokens: opaque random tokens, only their SHA-256 hash is stored. */
export async function createRefreshToken(userId, days = 30) {
  const token = randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
  await execute(
    'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    [newId(), userId, hashToken(token), expiresAt, nowIso()]);
  return { token, expiresAt };
}
export async function findValidRefreshToken(token) {
  if (!token) return null;
  const rows = await query(
    'SELECT * FROM refresh_tokens WHERE token_hash = ? AND revoked_at IS NULL', [hashToken(token)]);
  const row = rows[0];
  if (!row || new Date(row.expires_at) < new Date()) return null;
  return row;
}
export async function revokeRefreshToken(token) {
  if (!token) return;
  await execute('UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL',
    [nowIso(), hashToken(token)]);
}
export async function revokeAllRefreshTokens(userId) {
  await execute('UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL',
    [nowIso(), userId]);
}

/** OTP codes (demo simulation — see routes/auth.routes.js). */
export async function createOtp(identifier, purpose, codeHash, expiresAt) {
  await execute(
    'INSERT INTO otp_codes (id, phone_or_email, code_hash, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [newId(), identifier, codeHash, purpose, expiresAt, nowIso()]);
}
export async function findOtpCandidates(identifier, purpose) {
  return query(
    "SELECT * FROM otp_codes WHERE phone_or_email = ? AND purpose = ? AND used_at IS NULL ORDER BY created_at DESC LIMIT 5",
    [identifier, purpose]);
}
export async function markOtpUsed(id) {
  await execute('UPDATE otp_codes SET used_at = ? WHERE id = ?', [nowIso(), id]);
}
