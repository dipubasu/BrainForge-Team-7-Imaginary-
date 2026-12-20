import { AppError } from '../utils/http.js';

export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Server error';
  if (/UNIQUE constraint|duplicate key/i.test(message)) { status = 409; message = 'Already exists'; }
  if (/FOREIGN KEY|violates foreign key/i.test(message)) { status = 400; message = 'Invalid reference (related record not found)'; }
  if (err.name === 'ZodError') { status = 422; message = 'Validation failed'; }
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    error: { message, ...(err.extra || {}) },
    ...(err.name === 'ZodError' ? { details: err.errors || err.issues } : {}),
  });
}

export const notFound = (_req, _res, next) => next(new AppError(404, 'Route not found'));
