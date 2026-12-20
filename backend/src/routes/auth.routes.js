import { Router } from 'express';
import * as c from '../controllers/auth.controller.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/register', authLimiter, c.register);
router.post('/login', authLimiter, c.login);
router.get('/me', requireAuth, c.me);
router.post('/refresh', authLimiter, c.refresh);
router.post('/logout', optionalAuth, c.logout);
router.post('/change-password', requireAuth, c.changePassword);
router.post('/otp/request', authLimiter, c.otpRequest);
router.post('/otp/verify', authLimiter, c.otpVerify);
router.post('/forgot-password', authLimiter, c.forgotPassword);
router.post('/reset-password', authLimiter, c.resetPassword);

export default router;
