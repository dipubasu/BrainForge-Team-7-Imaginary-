import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { AppError } from '../utils/http.js';
import * as UserRepo from '../repositories/users.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, department_id: user.department_id || null },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  );
}

export function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

/** Optional auth: sets req.user if a valid bearer token is present. */
export async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next();
  try {
    const payload = verifyToken(token);
    req.user = await UserRepo.findById(payload.sub);
  } catch { /* invalid token -> treat as guest */ }
  next();
}

/** Required auth. */
export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError(401, 'Login required'));
  try {
    const payload = verifyToken(token);
    req.user = await UserRepo.findById(payload.sub);
    if (!req.user) return next(new AppError(401, 'User no longer exists'));
    next();
  } catch {
    next(new AppError(401, 'Invalid or expired token'));
  }
}

export const requireRole = (...roles) => (req, _res, next) =>
  req.user && roles.includes(req.user.role)
    ? next()
    : next(new AppError(403, `Requires role: ${roles.join(' or ')}`));

/** Public view sees approximate pins and no private reporter data. */
export const isPrivateViewer = (req, issue) =>
  Boolean(req.user && (req.user.role === 'admin' || req.user.id === issue.reporter_id
    || (req.user.role === 'department' && req.user.department_id === issue.department_id)));
