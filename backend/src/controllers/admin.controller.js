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


export const adminOnly = [requireAuth, requireRole('admin')];

// Dashboard + queue -----------------------------------------------------------
export const adminrouter_get_dashboard = asyncHandler(async (_req, res) => {
  res.json({ dashboard: await Analytics.dashboard(), redZones: await getRedZones() });
});

export const adminrouter_get_queue = asyncHandler(async (req, res) => {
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
});

// Public-ish map data (guest map needs zones; details stay protected elsewhere)
export const adminrouter_get_red_zones = asyncHandler(async (_req, res) => res.json({ redZones: await getRedZones() }));
export const statsrouter_get_red_zones = asyncHandler(async (_req, res) => res.json({ redZones: await getRedZones() }));
export const adminrouter_get_hotspots = asyncHandler(async (_req, res) => res.json({ hotspots: await getHotspots() }));
export const statsrouter_get_hotspots = asyncHandler(async (_req, res) => res.json({ hotspots: await getHotspots() }));

// Scoreboard / recurring -------------------------------------------------------
export const adminrouter_get_scoreboard = asyncHandler(async (_req, res) => res.json({ scoreboard: await Analytics.scoreboards() }));
export const statsrouter_get_scoreboard = asyncHandler(async (_req, res) => res.json({ scoreboard: await Analytics.scoreboards() }));
export const adminrouter_get_recurring = asyncHandler(async (_req, res) => res.json({ recurring: await Analytics.recurring() }));
export const statsrouter_get_recurring = asyncHandler(async (_req, res) => res.json({ recurring: await Analytics.recurring() }));
export const statsrouter_get_dashboard = asyncHandler(async (_req, res) => res.json({ dashboard: await Analytics.dashboard() }));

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

export const adminrouter_post_simulate_day = asyncHandler(async (req, res) => {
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
});

// Outbox / DB ops ----------------------------------------------------------------
export const adminrouter_get_db_status = asyncHandler(async (_req, res) => {
  res.json({ db: getDbStatus(), pendingOutbox: await countPendingOutbox() });
});
export const adminrouter_post_outbox_replay = asyncHandler(async (_req, res) => {
  const applied = await replayOutbox();
  res.json({ applied, pendingOutbox: await countPendingOutbox(), db: getDbStatus() });
});

// Audit ----------------------------------------------------------------------------
export const adminrouter_get_audit_logs = asyncHandler(async (req, res) => {
  res.json({ auditLogs: await ExtraRepo.listAudit(Math.min(500, Number(req.query.limit || 100))) });
});
export const adminrouter_get_flags = asyncHandler(async (req, res) => {
  res.json({ flags: await EngRepo.listFlags(req.query.status || 'pending') });
});

// Announcements / emergency / maintenance --------------------------------------------
const announcementSchema = z.object({
  ward: z.string().optional().nullable(), title: z.string().min(1), message: z.string().min(1),
  latitude: z.number().optional().nullable(), longitude: z.number().optional().nullable(),
  starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable(),
});
export const adminrouter_post_announcements = asyncHandler(async (req, res) => {
  const v = req.validated;
  const a = await ExtraRepo.createAnnouncement({
    createdBy: req.user.id, ward: v.ward, title: v.title, message: v.message,
    latitude: v.latitude, longitude: v.longitude, startsAt: v.starts_at, endsAt: v.ends_at,
  });
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'announcement.create', tableName: 'announcements', rowId: a.id });
  res.status(201).json({ announcement: a });
});
export const adminrouter_get_announcements = asyncHandler(async (req, res) => {
  res.json({ announcements: await ExtraRepo.listAnnouncements(req.query.ward || null) });
});

export const adminrouter_post_emergency_alerts = asyncHandler(async (req, res) => {
  const v = req.validated;
  const a = await ExtraRepo.createEmergency({
    createdBy: req.user.id, title: v.title, message: v.message, ward: v.ward,
    severity: v.severity, startsAt: v.starts_at, endsAt: v.ends_at,
  });
  res.status(201).json({ emergency_alert: a });
});
export const adminrouter_get_emergency_alerts = asyncHandler(async (_req, res) => {
  res.json({ emergency_alerts: await ExtraRepo.listEmergency() });
});

export const adminrouter_post_maintenance = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'department') throw new AppError(403, 'Forbidden');
  const v = req.validated;
  const deptId = req.user.role === 'department' ? req.user.department_id : v.department_id;
  const m = await ExtraRepo.createMaintenance({
    departmentId: deptId, ward: v.ward, title: v.title, description: v.description,
    startsAt: v.starts_at, endsAt: v.ends_at, createdBy: req.user.id,
  });
  res.status(201).json({ maintenance: m });
});
export const adminrouter_get_maintenance = asyncHandler(async (_req, res) => {
  res.json({ maintenance: await ExtraRepo.listMaintenance() });
});

// QR locations --------------------------------------------------------------------------
export const adminrouter_post_qr_locations = asyncHandler(async (req, res) => {
  const v = req.validated;
  const q = await ExtraRepo.createQrLocation({
    name: v.name, latitude: v.latitude, longitude: v.longitude, ward: v.ward, qrCode: v.qr_code, createdBy: req.user.id,
  });
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'qr.create', tableName: 'qr_locations', rowId: q.id, details: { qr_code: q.qr_code } });
  res.status(201).json({ qr_location: q, report_url_hint: `/report?qr=${q.qr_code}` });
});
export const adminrouter_get_qr_locations = asyncHandler(async (_req, res) => {
  res.json({ qr_locations: await ExtraRepo.listQrLocations() });
});
export const adminrouter_get_qr_code = asyncHandler(async (req, res) => {
  const q = await ExtraRepo.findQrLocation(req.params.code);
  if (!q) throw new AppError(404, 'QR location not found');
  res.json({ qr_location: q, prefill: { lat: q.latitude, lng: q.longitude, ward: q.ward, name: q.name } });
});

// Trips (group nearby assigned issues into one visit) --------------------------------------
export const adminrouter_post_trips = asyncHandler(async (req, res) => {
  const v = req.validated;
  for (const id of v.issue_ids) {
    if (!(await IssueRepo.findById(id))) throw new AppError(404, `Issue not found: ${id}`);
  }
  const trip = await ExtraRepo.createTrip({
    departmentId: v.department_id, assignedTo: v.assigned_to, plannedAt: v.planned_at, issueIds: v.issue_ids,
  });
  res.status(201).json({ trip });
});
export const adminrouter_get_trips = asyncHandler(async (_req, res) => {
  res.json({ trips: await ExtraRepo.listTrips() });
});

// Update / delete (Phase 4): admin-only, except a department may update its own trips/schedules.
const updAnnouncementShape = z.object({
  ward: z.string().optional().nullable(), title: z.string().min(1).optional(), message: z.string().min(1).optional(),
  latitude: z.number().optional().nullable(), longitude: z.number().optional().nullable(),
  starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable(),
}).strict();
const announcementFields = (v) => ({
  ...(v.ward !== undefined ? { ward: v.ward } : {}), ...(v.title !== undefined ? { title: v.title } : {}),
  ...(v.message !== undefined ? { message: v.message } : {}),
  ...(v.latitude !== undefined ? { latitude: v.latitude } : {}), ...(v.longitude !== undefined ? { longitude: v.longitude } : {}),
  ...(v.starts_at !== undefined ? { starts_at: v.starts_at } : {}), ...(v.ends_at !== undefined ? { ends_at: v.ends_at } : {}),
});
export const adminrouter_patch_announcements_id = asyncHandler(async (req, res) => {
  const v = updAnnouncementShape.parse(req.body);
  if (!(await ExtraRepo.getAnnouncementById(req.params.id))) throw new AppError(404, 'Announcement not found');
  const announcement = await ExtraRepo.updateAnnouncement(req.params.id, announcementFields(v));
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'announcement.update', tableName: 'announcements', rowId: announcement.id });
  res.json({ announcement });
});
export const adminrouter_delete_announcements_id = asyncHandler(async (req, res) => {
  if (!(await ExtraRepo.getAnnouncementById(req.params.id))) throw new AppError(404, 'Announcement not found');
  await ExtraRepo.deleteAnnouncement(req.params.id);
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'announcement.delete', tableName: 'announcements', rowId: req.params.id });
  res.json({ deleted: true });
});

const updMaintenanceShape = z.object({
  department_id: z.string().optional().nullable(), ward: z.string().optional().nullable(),
  title: z.string().min(1).optional(), description: z.string().optional().nullable(),
  starts_at: z.string().optional().nullable(), ends_at: z.string().optional().nullable(),
}).strict();
const maintenanceFields = (v, actor) => {
  const f = {};
  if (v.department_id !== undefined) {
    if (actor.role === 'department' && v.department_id && v.department_id !== actor.department_id) throw new AppError(403, 'Department users can only edit their own schedules');
    f.department_id = v.department_id;
  }
  for (const k of ['ward', 'title', 'description', 'starts_at', 'ends_at']) if (v[k] !== undefined) f[k] = v[k];
  return f;
};
async function ownMaintenance(req, id) {
  const m = await ExtraRepo.getMaintenanceById(id);
  if (!m) throw new AppError(404, 'Maintenance schedule not found');
  if (req.user.role === 'department' && m.department_id !== req.user.department_id) throw new AppError(403, 'Only the owning department or admin can edit this schedule');
  if (req.user.role === 'citizen') throw new AppError(403, 'Forbidden');
  return m;
}
export const adminrouter_patch_maintenance_id = asyncHandler(async (req, res) => {
  const v = updMaintenanceShape.parse(req.body);
  await ownMaintenance(req, req.params.id);
  const maintenance = await ExtraRepo.updateMaintenance(req.params.id, maintenanceFields(v, req.user));
  res.json({ maintenance });
});
export const adminrouter_delete_maintenance_id = asyncHandler(async (req, res) => {
  if (!(await ExtraRepo.getMaintenanceById(req.params.id))) throw new AppError(404, 'Maintenance schedule not found');
  await ExtraRepo.deleteMaintenance(req.params.id);
  res.json({ deleted: true });
});

const updQrShape = z.object({
  name: z.string().min(1).optional(), latitude: z.number().optional(), longitude: z.number().optional(),
  ward: z.string().optional().nullable(), qr_code: z.string().min(1).optional(),
}).strict();
export const adminrouter_patch_qr_locations_id = asyncHandler(async (req, res) => {
  const v = updQrShape.parse(req.body);
  if (!(await ExtraRepo.getQrById(req.params.id))) throw new AppError(404, 'QR location not found');
  const qr_location = await ExtraRepo.updateQrLocation(req.params.id, v);
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'qr.update', tableName: 'qr_locations', rowId: qr_location.id });
  res.json({ qr_location });
});
export const adminrouter_delete_qr_locations_id = asyncHandler(async (req, res) => {
  if (!(await ExtraRepo.getQrById(req.params.id))) throw new AppError(404, 'QR location not found');
  await ExtraRepo.deleteQrLocation(req.params.id);
  await ExtraRepo.addAudit({ adminId: req.user.id, action: 'qr.delete', tableName: 'qr_locations', rowId: req.params.id });
  res.json({ deleted: true });
});

const updTripShape = z.object({
  department_id: z.string().optional(), assigned_to: z.string().optional().nullable(),
  status: z.enum(['planned', 'in_progress', 'completed', 'cancelled']).optional(),
  planned_at: z.string().optional().nullable(),
}).strict();
async function ownTrip(req, id) {
  const t = await ExtraRepo.getTripById(id);
  if (!t) throw new AppError(404, 'Trip not found');
  if (req.user.role === 'department' && t.department_id !== req.user.department_id) throw new AppError(403, 'Only the owning department or admin can edit this trip');
  if (req.user.role === 'citizen') throw new AppError(403, 'Forbidden');
  return t;
}
export const adminrouter_patch_trips_id = asyncHandler(async (req, res) => {
  await ownTrip(req, req.params.id);
  const v = updTripShape.parse(req.body);
  if (v.department_id !== undefined && req.user.role === 'department') throw new AppError(403, 'Department users cannot reassign trips');
  if (v.department_id && !(await MetaRepo.findDepartmentById(v.department_id))) throw new AppError(404, 'Department not found');
  const trip = await ExtraRepo.updateTrip(req.params.id, v);
  res.json({ trip });
});
export const adminrouter_delete_trips_id = asyncHandler(async (req, res) => {
  if (!(await ExtraRepo.getTripById(req.params.id))) throw new AppError(404, 'Trip not found');
  await ExtraRepo.deleteTrip(req.params.id);
  res.json({ deleted: true });
});

// Settings -------------------------------------------------------------------------------------
export const adminrouter_get_settings = asyncHandler(async (_req, res) => {
  res.json({ settings: Object.fromEntries((await ExtraRepo.getSettings()).map((r) => [r.key, r.value])) });
});
export const adminrouter_put_settings = asyncHandler(async (req, res) => {
  const v = req.validated;
  if (v.key) await ExtraRepo.setSetting(v.key, v.value ?? '', req.user.id);
  if (v.settings) for (const [k, val] of Object.entries(v.settings)) await ExtraRepo.setSetting(k, val, req.user.id);
  res.json({ settings: Object.fromEntries((await ExtraRepo.getSettings()).map((r) => [r.key, r.value])) });
});

