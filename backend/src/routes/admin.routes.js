import { Router } from 'express';
import { z } from 'zod';
import * as c from '../controllers/admin.controller.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, AppError } from '../utils/http.js';
import * as MetaRepo from '../repositories/meta.js';
import * as IssueRepo from '../repositories/issues.js';
import * as ExtraRepo from '../repositories/extras.js';
import * as UserRepo from '../repositories/users.js';
import * as EngRepo from '../repositories/engagement.js';
import * as Priority from '../services/priority.js';
import * as Analytics from '../services/analytics.js';
import { getRedZones, getHotspots } from '../services/zones.js';
import { emitIssueCreated, emitRedZones } from '../realtime/socket.js';
import { replayOutbox, getDbStatus, countPendingOutbox } from '../config/db.js';

export const adminRouter = Router();
export const statsRouter = Router();
const adminOnly = c.adminOnly;
const announcementSchema = z.object({ ward: z.string().optional().nullable(), title: z.string().min(1), message: z.string().min(1), latitude: z.number().optional().nullable(), longitude: z.number().optional().nullable(), starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable() });


adminRouter.get('/dashboard', ...adminOnly, c.adminrouter_get_dashboard);
adminRouter.get('/queue', ...adminOnly, c.adminrouter_get_queue);
adminRouter.get('/red-zones', optionalAuth, c.adminrouter_get_red_zones);
statsRouter.get('/red-zones', optionalAuth, c.statsrouter_get_red_zones);
adminRouter.get('/hotspots', optionalAuth, c.adminrouter_get_hotspots);
statsRouter.get('/hotspots', optionalAuth, c.statsrouter_get_hotspots);
adminRouter.get('/scoreboard', optionalAuth, c.adminrouter_get_scoreboard);
statsRouter.get('/scoreboard', optionalAuth, c.statsrouter_get_scoreboard);
adminRouter.get('/recurring', ...adminOnly, c.adminrouter_get_recurring);
statsRouter.get('/recurring', ...adminOnly, c.statsrouter_get_recurring);
statsRouter.get('/dashboard', ...adminOnly, c.statsrouter_get_dashboard);
adminRouter.post('/simulate-day', ...adminOnly, validate(z.object({ count: z.number().int().min(1).max(50).optional(), reporter_id: z.string().optional() })), c.adminrouter_post_simulate_day);
adminRouter.get('/db-status', ...adminOnly, c.adminrouter_get_db_status);
adminRouter.post('/outbox/replay', ...adminOnly, c.adminrouter_post_outbox_replay);
adminRouter.get('/audit-logs', ...adminOnly, c.adminrouter_get_audit_logs);
adminRouter.get('/flags', ...adminOnly, c.adminrouter_get_flags);
adminRouter.post('/announcements', ...adminOnly, validate(announcementSchema), c.adminrouter_post_announcements);
adminRouter.get('/announcements', optionalAuth, c.adminrouter_get_announcements);
adminRouter.post('/emergency-alerts', ...adminOnly, validate(z.object({
  title: z.string().min(1), message: z.string().min(1), ward: z.string().optional().nullable(),
  severity: z.string().optional().nullable(), starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable(),
})), c.adminrouter_post_emergency_alerts);
adminRouter.get('/emergency-alerts', optionalAuth, c.adminrouter_get_emergency_alerts);
adminRouter.post('/maintenance', requireAuth, validate(z.object({
  department_id: z.string().optional().nullable(), ward: z.string().optional().nullable(),
  title: z.string().min(1), description: z.string().optional().nullable(),
  starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable(),
})), c.adminrouter_post_maintenance);
adminRouter.get('/maintenance', optionalAuth, c.adminrouter_get_maintenance);
adminRouter.post('/qr-locations', ...adminOnly, validate(z.object({
  name: z.string().min(1), latitude: z.number(), longitude: z.number(),
  ward: z.string().optional().nullable(), qr_code: z.string().optional(),
})), c.adminrouter_post_qr_locations);
adminRouter.get('/qr-locations', ...adminOnly, c.adminrouter_get_qr_locations);
adminRouter.get('/qr/:code', optionalAuth, c.adminrouter_get_qr_code);
adminRouter.post('/trips', ...adminOnly, validate(z.object({
  department_id: z.string(), assigned_to: z.string().optional().nullable(),
  planned_at: z.string().optional().nullable(), issue_ids: z.array(z.string()).min(1),
})), c.adminrouter_post_trips);
adminRouter.get('/trips', ...adminOnly, c.adminrouter_get_trips);
adminRouter.delete('/announcements/:id', ...adminOnly, c.adminrouter_delete_announcements_id);
adminRouter.delete('/maintenance/:id', ...adminOnly, c.adminrouter_delete_maintenance_id);
adminRouter.delete('/qr-locations/:id', ...adminOnly, c.adminrouter_delete_qr_locations_id);
adminRouter.delete('/trips/:id', ...adminOnly, c.adminrouter_delete_trips_id);
adminRouter.get('/settings', ...adminOnly, c.adminrouter_get_settings);
adminRouter.put('/settings', ...adminOnly, validate(z.object({
  key: z.string().min(1).optional(), value: z.string().optional(),
  settings: z.record(z.string()).optional(),
}).refine((v) => v.key || v.settings, { message: 'key/value or settings object required' })), c.adminrouter_put_settings);

adminRouter.patch('/announcements/:id', requireAuth, requireRole('admin'), c.adminrouter_patch_announcements_id);
adminRouter.put('/announcements/:id', requireAuth, requireRole('admin'), c.adminrouter_patch_announcements_id);
adminRouter.patch('/maintenance/:id', requireAuth, c.adminrouter_patch_maintenance_id);
adminRouter.put('/maintenance/:id', requireAuth, c.adminrouter_patch_maintenance_id);
adminRouter.patch('/qr-locations/:id', requireAuth, requireRole('admin'), c.adminrouter_patch_qr_locations_id);
adminRouter.put('/qr-locations/:id', requireAuth, requireRole('admin'), c.adminrouter_patch_qr_locations_id);
adminRouter.patch('/trips/:id', requireAuth, c.adminrouter_patch_trips_id);
adminRouter.put('/trips/:id', requireAuth, c.adminrouter_patch_trips_id);

export default adminRouter;