import { Router } from 'express';
import { z } from 'zod';
import * as IssueRepo from '../repositories/issues.js';
import * as MetaRepo from '../repositories/meta.js';
import * as EngRepo from '../repositories/engagement.js';
import * as ExtraRepo from '../repositories/extras.js';
import * as UserRepo from '../repositories/users.js';
import * as Priority from '../services/priority.js';
import * as Analytics from '../services/analytics.js';
import { getRedZones, getHotspots } from '../services/zones.js';
import { emitIssueCreated, emitRedZones } from '../realtime/socket.js';
import { replayOutbox, getDbStatus, countPendingOutbox } from '../config/db.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, AppError } from '../utils/http.js';

export const adminRouter = Router();
export const statsRouter = Router();

const adminOnly = [requireAuth, requireRole('admin')];

// Dashboard + queue -----------------------------------------------------------
adminRouter.get('/dashboard', ...adminOnly, asyncHandler(async (_req, res) => {
  res.json({ dashboard: await Analytics.dashboard(), redZones: await getRedZones() });
}));

adminRouter.get('/queue', ...adminOnly, asyncHandler(async (req, res) => {
  const q = req.query;
  const filters = {
    status: q.status ? String(q.status).split(',') : undefined,
    categoryId: q.category_id || undefined,
    ward: q.ward || undefined,
    departmentId: q.department_id || undefined,
    limit: Math.min(500, Number(q.limit || 200)), offset: Number(q.offset || 0),
  };
  const issues = await IssueRepo.list({ ...filters, limit: filters.limit });
  const queue = [];
  for (const issue of issues) {
    const { score, breakdown } = Priority.computePriority({
      severity: issue.severity, supportCount: issue.support_count, createdAt: issue.created_at,
      sensitiveLocation: issue.sensitive_location, recurrenceCount: issue.recurrence_count,
    });
    queue.push({ ...issue, priority_score: score, priority_breakdown: breakdown, sla: Priority.slaStatus(issue) });
  }
  queue.sort((a, b) => b.priority_score - a.priority_score);
  res.json({ queue: queue.slice(filters.offset, filters.offset + filters.limit) });
}));

// Public-ish map data (guest map needs zones; details stay protected elsewhere)
adminRouter.get('/red-zones', optionalAuth, asyncHandler(async (_req, res) => res.json({ redZones: await getRedZones() })));
statsRouter.get('/red-zones', optionalAuth, asyncHandler(async (_req, res) => res.json({ redZones: await getRedZones() })));
adminRouter.get('/hotspots', optionalAuth, asyncHandler(async (_req, res) => res.json({ hotspots: await getHotspots() })));
statsRouter.get('/hotspots', optionalAuth, asyncHandler(async (_req, res) => res.json({ hotspots: await getHotspots() })));

// Scoreboard / recurring -------------------------------------------------------
adminRouter.get('/scoreboard', optionalAuth, asyncHandler(async (_req, res) => res.json({ scoreboard: await Analytics.scoreboards() })));
statsRouter.get('/scoreboard', optionalAuth, asyncHandler(async (_req, res) => res.json({ scoreboard: await Analytics.scoreboards() })));
adminRouter.get('/recurring', ...adminOnly, asyncHandler(async (_req, res) => res.json({ recurring: await Analytics.recurring() })));
statsRouter.get('/recurring', ...adminOnly, asyncHandler(async (_req, res) => res.json({ recurring: await Analytics.recurring() })));
statsRouter.get('/dashboard', ...adminOnly, asyncHandler(async (_req, res) => res.json({ dashboard: await Analytics.dashboard() })));

// "Simulate a day" demo burst ---------------------------------------------------
const SIM_TEMPLATES = [
  { category: 'waste', lat: 23.8223, lng: 90.3654, ward: 'Mirpur', description: 'Overflowing garbage near market entrance, smell everywhere' },
  { category: 'road', lat: 23.7936, lng: 90.4068, ward: 'Gulshan', description: 'Big pothole in the middle of the road causing jam' },
  { category: 'waterlogging', lat: 23.7330, lng: 90.4172, ward: 'Motijheel', description: 'Road submerged due to waterlogging after rain, drain blocked' },
  { category: 'streetlight', lat: 23.7461, lng: 90.3742, ward: 'Dhanmondi', description: 'Streetlight not working for a week, road completely dark' },
  { category: 'waste', lat: 23.8225, lng: 90.3656, ward: 'Mirpur', description: 'Garbage piled near market again, dustbin overflowing' },
  { category: 'road', lat: 23.8759, lng: 90.3795, ward: 'Uttara', description: 'Broken footpath tiles, pedestrians forced onto the road' },
  { category: 'public_space', lat: 23.7644, lng: 90.3599, ward: 'Mohammadpur', description: 'Park bench broken and playground equipment damaged' },
  { category: 'waterlogging', lat: 23.7120, lng: 90.4210, ward: 'Jatrabari', description: 'Severe waterlogging, knee-deep water on main road' },
];

adminRouter.post('/simulate-day', ...adminOnly, validate(z.object({ count: z.number().int().min(1).max(50).optional(), reporter_id: z.string().optional() })), asyncHandler(async (req, res) => {
  const count = req.validated.count || SIM_TEMPLATES.length;
  let reporterId = req.validated.reporter_id;
  if (!reporterId) {
    const citizens = await UserRepo.list({ role: 'citizen', limit: 1 });
    reporterId = citizens[0]?.id || req.user.id;
  }
  const categories = await MetaRepo.listCategories();
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const created = [];
  for (let i = 0; i < count; i++) {
    const t = SIM_TEMPLATES[i % SIM_TEMPLATES.length];
    const category = bySlug.get(t.category);
    if (!category) continue;
    const jitter = () => (Math.random() - 0.5) * 0.004;
    const lat = t.lat + jitter(); const lng = t.lng + jitter();
    const recurrence = await Priority.countRecurrences(lat, lng, category.id);
    const { score, breakdown } = Priority.computePriority({
      severity: category.severity_default || 3, supportCount: 0, recurrenceCount: recurrence,
    });
    const issue = await IssueRepo.create({
      reporterId, categoryId: category.id, description: `${t.description} (simulated)`,
      lat, lng, ward: t.ward, severity: category.severity_default || 3,
      priorityScore: score, priorityBreakdown: breakdown, recurrenceCount: recurrence,
      isSimulated: true, slaDueAt: Priority.slaDueAt(category),
    });
    await EngRepo.addHistory({ issueId: issue.id, fromStatus: null, toStatus: 'submitted', actorId: reporterId, note: 'Simulated demo report' });
    emitIssueCreated(issue);
    created.push(issue);
  }
  emitRedZones(await getRedZones().catch(() => []));
  res.status(201).json({ created: created.length, issues: created });
}));

// Outbox / DB ops ----------------------------------------------------------------
adminRouter.get('/db-status', ...adminOnly, asyncHandler(async (_req, res) => {
  res.json({ db: getDbStatus(), pendingOutbox: await countPendingOutbox() });
}));
adminRouter.post('/outbox/replay', ...adminOnly, asyncHandler(async (_req, res) => {
  const applied = await replayOutbox();
  res.json({ applied, pendingOutbox: await countPendingOutbox(), db: getDbStatus() });
}));

// Audit ----------------------------------------------------------------------------
adminRouter.get('/audit-logs', ...adminOnly, asyncHandler(async (req, res) => {
  res.json({ auditLogs: await ExtraRepo.listAudit(Math.min(500, Number(req.query.limit || 100))) });
}));
adminRouter.get('/flags', ...adminOnly, asyncHandler(async (req, res) => {
  res.json({ flags: await EngRepo.listFlags(req.query.status || 'pending') });
}));

// Announcements / emergency / maintenance --------------------------------------------
const announcementSchema = z.object({
  ward: z.string().optional().nullable(), title: z.string().min(1), message: z.string().min(1),
  latitude: z.number().optional().nullable(), longitude: z.number().optional().nullable(),
  starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable(),
});
adminRouter.post('/announcements', ...adminOnly, validate(announcementSchema), asyncHandler(async (req, res) => {
  const v = req.validated;
  const a = await ExtraRepo.createAnnouncement({
    createdBy: req.user.id, ward: v.ward, title: v.title, message: v.message,
    latitude: v.latitude, longitude: v.longitude, startsAt: v.starts_at, endsAt: v.ends_at,
  });
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'announcement.create', tableName: 'announcements', rowId: a.id });
  res.status(201).json({ announcement: a });
}));
adminRouter.get('/announcements', optionalAuth, asyncHandler(async (req, res) => {
  res.json({ announcements: await ExtraRepo.listAnnouncements(req.query.ward || null) });
}));

adminRouter.post('/emergency-alerts', ...adminOnly, validate(z.object({
  title: z.string().min(1), message: z.string().min(1), ward: z.string().optional().nullable(),
  severity: z.string().optional().nullable(), starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable(),
})), asyncHandler(async (req, res) => {
  const v = req.validated;
  const a = await ExtraRepo.createEmergency({
    createdBy: req.user.id, title: v.title, message: v.message, ward: v.ward,
    severity: v.severity, startsAt: v.starts_at, endsAt: v.ends_at,
  });
  res.status(201).json({ emergency_alert: a });
}));
adminRouter.get('/emergency-alerts', optionalAuth, asyncHandler(async (_req, res) => {
  res.json({ emergency_alerts: await ExtraRepo.listEmergency() });
}));

adminRouter.post('/maintenance', requireAuth, validate(z.object({
  department_id: z.string().optional().nullable(), ward: z.string().optional().nullable(),
  title: z.string().min(1), description: z.string().optional().nullable(),
  starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable(),
})), asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'department') throw new AppError(403, 'Forbidden');
  const v = req.validated;
  const deptId = req.user.role === 'department' ? req.user.department_id : v.department_id;
  const m = await ExtraRepo.createMaintenance({
    departmentId: deptId, ward: v.ward, title: v.title, description: v.description,
    startsAt: v.starts_at, endsAt: v.ends_at, createdBy: req.user.id,
  });
  res.status(201).json({ maintenance: m });
}));
adminRouter.get('/maintenance', optionalAuth, asyncHandler(async (_req, res) => {
  res.json({ maintenance: await ExtraRepo.listMaintenance() });
}));

// QR locations --------------------------------------------------------------------------
adminRouter.post('/qr-locations', ...adminOnly, validate(z.object({
  name: z.string().min(1), latitude: z.number(), longitude: z.number(),
  ward: z.string().optional().nullable(), qr_code: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const v = req.validated;
  const q = await ExtraRepo.createQrLocation({
    name: v.name, latitude: v.latitude, longitude: v.longitude, ward: v.ward, qrCode: v.qr_code, createdBy: req.user.id,
  });
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'qr.create', tableName: 'qr_locations', rowId: q.id, details: { qr_code: q.qr_code } });
  res.status(201).json({ qr_location: q, report_url_hint: `/report?qr=${q.qr_code}` });
}));
adminRouter.get('/qr-locations', ...adminOnly, asyncHandler(async (_req, res) => {
  res.json({ qr_locations: await ExtraRepo.listQrLocations() });
}));
adminRouter.get('/qr/:code', optionalAuth, asyncHandler(async (req, res) => {
  const q = await ExtraRepo.findQrLocation(req.params.code);
  if (!q) throw new AppError(404, 'QR location not found');
  res.json({ qr_location: q, prefill: { lat: q.latitude, lng: q.longitude, ward: q.ward, name: q.name } });
}));

// Trips (group nearby assigned issues into one visit) --------------------------------------
adminRouter.post('/trips', ...adminOnly, validate(z.object({
  department_id: z.string(), assigned_to: z.string().optional().nullable(),
  planned_at: z.string().optional().nullable(), issue_ids: z.array(z.string()).min(1),
})), asyncHandler(async (req, res) => {
  const v = req.validated;
  for (const id of v.issue_ids) {
    if (!(await IssueRepo.findById(id))) throw new AppError(404, `Issue not found: ${id}`);
  }
  const trip = await ExtraRepo.createTrip({
    departmentId: v.department_id, assignedTo: v.assigned_to, plannedAt: v.planned_at, issueIds: v.issue_ids,
  });
  res.status(201).json({ trip });
}));
adminRouter.get('/trips', ...adminOnly, asyncHandler(async (_req, res) => {
  res.json({ trips: await ExtraRepo.listTrips() });
}));

// Settings -------------------------------------------------------------------------------------
adminRouter.get('/settings', ...adminOnly, asyncHandler(async (_req, res) => {
  res.json({ settings: Object.fromEntries((await ExtraRepo.getSettings()).map((r) => [r.key, r.value])) });
}));
adminRouter.put('/settings', ...adminOnly, validate(z.object({
  key: z.string().min(1).optional(), value: z.string().optional(),
  settings: z.record(z.string()).optional(),
}).refine((v) => v.key || v.settings, { message: 'key/value or settings object required' })), asyncHandler(async (req, res) => {
  const v = req.validated;
  if (v.key) await ExtraRepo.setSetting(v.key, v.value ?? '', req.user.id);
  if (v.settings) for (const [k, val] of Object.entries(v.settings)) await ExtraRepo.setSetting(k, val, req.user.id);
  res.json({ settings: Object.fromEntries((await ExtraRepo.getSettings()).map((r) => [r.key, r.value])) });
}));

export default adminRouter;
