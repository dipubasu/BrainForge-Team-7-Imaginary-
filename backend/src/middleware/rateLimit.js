import rateLimit from 'express-rate-limit';

// Limits are env-overridable for load/stability testing (defaults unchanged for production/demo).
const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
export const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: num(process.env.AUTH_RATE_LIMIT_MAX, 30), standardHeaders: true, legacyHeaders: false });
export const reportLimiter = rateLimit({ windowMs: 60 * 1000, max: num(process.env.REPORT_RATE_LIMIT_MAX, 20), standardHeaders: true, legacyHeaders: false });
export const apiLimiter = rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false });
