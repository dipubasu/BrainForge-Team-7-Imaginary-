import { z } from 'zod';
import * as svc from '../services/notificationsService.js';
import { asyncHandler } from '../utils/http.js';

export const list = asyncHandler(async (req, res) => res.json(await svc.list(req.user.id, req.query)));
export const unreadCount = asyncHandler(async (req, res) => res.json(await svc.unreadCount(req.user.id)));
export const markRead = asyncHandler(async (req, res) => res.json(await svc.markRead(req.params.id, req.user.id)));
export const markAllRead = asyncHandler(async (req, res) => res.json(await svc.markAllRead(req.user.id)));
export const createAreaSubscription = asyncHandler(async (req, res) => {
  const v = z.object({ ward: z.string().optional().nullable(), latitude: z.number().optional().nullable(), longitude: z.number().optional().nullable(), radius_m: z.number().int().min(50).max(50000).optional() }).parse(req.body);
  res.status(201).json(await svc.createAreaSubscription(req.user.id, v));
});
export const listAreaSubscriptions = asyncHandler(async (req, res) => res.json(await svc.listAreaSubscriptions(req.user.id)));
export const deleteAreaSubscription = asyncHandler(async (req, res) => res.json(await svc.deleteAreaSubscription(req.params.id, req.user.id)));
