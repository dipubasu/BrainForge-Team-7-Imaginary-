import { z } from 'zod';
import * as authService from '../services/authService.js';
import { asyncHandler } from '../utils/http.js';
import { toPublic } from '../repositories/users.js';

const identifier = z.string().min(3).max(120);
const registerSchema = z.object({
  name: z.string().min(2).max(80),
  phone_or_email: identifier,
  email: z.string().email().optional(),
  phone: z.string().min(6).max(30).optional(),
  password: z.string().min(3).max(100),
}).refine((v) => v.phone_or_email || v.email || v.phone, { message: 'phone or email is required' });
const loginSchema = z.object({ phone_or_email: identifier.optional(), identifier: identifier.optional(), password: z.string().min(1) })
  .refine((v) => v.phone_or_email || v.identifier, { message: 'phone_or_email is required' });

export const register = asyncHandler(async (req, res) => {
  const body = registerSchema.parse(req.body);
  const { email, phone } = authService.splitIdentifier(body);
  res.status(201).json(await authService.register({ name: body.name, email, phone, password: body.password }));
});
export const login = asyncHandler(async (req, res) => {
  const body = loginSchema.parse(req.body);
  res.json(await authService.login(body.phone_or_email || body.identifier, body.password));
});
export const me = asyncHandler(async (req, res) => {
  res.json({ user: toPublic(req.user) });
});
export const refresh = asyncHandler(async (req, res) => {
  const { refresh_token } = z.object({ refresh_token: z.string().min(10) }).parse(req.body);
  res.json(await authService.refresh(refresh_token));
});
export const logout = asyncHandler(async (req, res) => {
  const body = z.object({ refresh_token: z.string().optional() }).optional().default({}).parse(req.body);
  res.json(await authService.logout({ refreshToken: body.refresh_token || req.body?.refresh_token, user: req.user }));
});
export const changePassword = asyncHandler(async (req, res) => {
  const body = z.object({ current_password: z.string().min(1), new_password: z.string().min(3).max(100) }).parse(req.body);
  res.json(await authService.changePassword(req.user, body.current_password, body.new_password));
});
export const otpRequest = asyncHandler(async (req, res) => {
  const { phone_or_email } = z.object({ phone_or_email: identifier }).parse(req.body);
  res.json(await authService.requestOtp(phone_or_email));
});
export const otpVerify = asyncHandler(async (req, res) => {
  const body = z.object({ phone_or_email: identifier, code: z.string().min(4).max(10) }).parse(req.body);
  res.json(await authService.verifyOtpLogin(body.phone_or_email, body.code));
});
export const forgotPassword = asyncHandler(async (req, res) => {
  const { phone_or_email } = z.object({ phone_or_email: identifier }).parse(req.body);
  res.json(await authService.forgotPassword(phone_or_email));
});
export const resetPassword = asyncHandler(async (req, res) => {
  const body = z.object({ phone_or_email: identifier, code: z.string().min(4).max(10), new_password: z.string().min(3).max(100) }).parse(req.body);
  res.json(await authService.resetPassword(body.phone_or_email, body.code, body.new_password));
});
