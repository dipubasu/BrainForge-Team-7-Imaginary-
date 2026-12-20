import { Router } from 'express';
import { z } from 'zod';
import * as EngRepo from '../repositories/engagement.js';
import * as ExtraRepo from '../repositories/extras.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, AppError } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const notifications = await EngRepo.listNotifications(req.user.id, {
    unreadOnly: req.query.unread === '1',
    limit: Math.min(200, Number(req.query.limit || 50)), offset: Number(req.query.offset || 0),
  });
  res.json({ notifications });
}));
router.get('/unread-count', asyncHandler(async (req, res) => {
  res.json({ unread: await EngRepo.unreadCount(req.user.id) });
}));
router.patch('/:id/read', asyncHandler(async (req, res) => {
  await EngRepo.markRead(req.params.id, req.user.id);
  res.json({ ok: true });
}));
router.post('/read-all', asyncHandler(async (req, res) => {
  await EngRepo.markAllRead(req.user.id);
  res.json({ ok: true });
}));

// Area subscriptions: "new red zones near me"
router.post('/area-subscriptions', validate(z.object({
  ward: z.string().optional().nullable(),
  latitude: z.number().optional().nullable(), longitude: z.number().optional().nullable(),
  radius_m: z.number().int().min(50).max(50000).optional(),
})), asyncHandler(async (req, res) => {
  const v = req.validated;
  if (!v.ward && v.latitude == null) throw new AppError(422, 'ward or latitude/longitude is required');
  const sub = await ExtraRepo.createAreaSubscription({
    userId: req.user.id, ward: v.ward, latitude: v.latitude, longitude: v.longitude, radiusM: v.radius_m,
  });
  res.status(201).json({ subscription: sub });
}));
router.get('/area-subscriptions', asyncHandler(async (req, res) => {
  res.json({ subscriptions: await ExtraRepo.listAreaSubscriptions(req.user.id) });
}));
router.delete('/area-subscriptions/:id', asyncHandler(async (req, res) => {
  await ExtraRepo.deleteAreaSubscription(req.params.id, req.user.id);
  res.json({ ok: true });
}));

export default router;
