import { Router } from 'express';
import { z } from 'zod';
import * as IssueRepo from '../repositories/issues.js';
import * as MetaRepo from '../repositories/meta.js';
import * as EngRepo from '../repositories/engagement.js';
import * as ExtraRepo from '../repositories/extras.js';
import * as UserRepo from '../repositories/users.js';
import * as Priority from '../services/priority.js';
import * as Duplicate from '../services/duplicate.js';
import * as Routing from '../services/routing.js';
import * as Workflow from '../services/workflow.js';
import * as Notify from '../services/notifications.js';
import { suggestCategory } from '../services/categorySuggestion.js';
import { processPhoto } from '../services/photo.js';
import { reverseGeocode, lookupWard } from '../integrations/geo.js';
import { getDirections } from '../integrations/osrm.js';
import { getRedZones } from '../services/zones.js';
import { emitIssueCreated, emitIssueUpdated, emitRedZones, emitNotification } from '../realtime/socket.js';
import { optionalAuth, requireAuth, requireRole, isPrivateViewer } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadPhoto } from '../middleware/upload.js';
import { reportLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, AppError } from '../utils/http.js';
import { approxCoord, distanceMeters, bboxAround } from '../utils/geo.js';

const router = Router();

const SENSITIVE_KEYWORDS = ['hospital', 'school', 'college', 'mosque', 'মসজিদ', 'হাসপাতাল', 'স্কুল', 'কলেজ', 'মাদ্রাসা', 'temple', 'church'];

function publicView(req, issue) {
  if (!issue) return issue;
  if (isPrivateViewer(req, issue)) return issue;
  return {
    ...issue,
    lat: approxCoord(issue.lat), lng: approxCoord(issue.lng),
    reporter_id: undefined, suggested_department_id: undefined, suggestion_reason: undefined,
  };
}

async function resolveCategory(body) {
  if (body.category_id) {
    const c = await MetaRepo.findCategoryById(body.category_id);
    if (!c) throw new AppError(404, 'Category not found');
    return c;
  }
  const slug = body.category_slug || body.category || suggestCategory(`${body.description || ''} ${body.voice_transcript || ''}`)?.slug;
  if (!slug) throw new AppError(422, 'category_id or category_slug is required');
  const c = await MetaRepo.findCategoryBySlug(slug);
  if (!c) throw new AppError(404, `Unknown category: ${slug}`);
  return c;
}

async function getIssueOr404(id) {
  const issue = await IssueRepo.findById(id);
  if (!issue) throw new AppError(404, 'Issue not found');
  return issue;
}

const dupSummary = (m) => ({
  id: m.issue.id, description: m.issue.description, status: m.issue.status,
  ward: m.issue.ward, distance_m: m.distanceM, text_similarity: m.textSimilarity,
  support_count: m.issue.support_count, created_at: m.issue.created_at,
});

// --- duplicate check (before save) -----------------------------------------
router.post('/check-duplicate', requireAuth, requireRole('citizen'), validate(z.object({
  category_id: z.string().optional(), category_slug: z.string().optional(),
  lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180),
  description: z.string().min(1),
})), asyncHandler(async (req, res) => {
  const category = await resolveCategory(req.validated);
  const matches = await Duplicate.findDuplicates({
    categoryId: category.id, lat: req.validated.lat, lng: req.validated.lng, description: req.validated.description,
  });
  res.json({ duplicates: matches.map(dupSummary) });
}));

// --- create ------------------------------------------------------------------
router.post('/', requireAuth, requireRole('citizen'), reportLimiter, uploadPhoto, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const description = String(b.description || '').trim();
  const lat = Number(b.lat); const lng = Number(b.lng);
  if (description.length < 5) throw new AppError(422, 'description is required (min 5 chars)');
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new AppError(422, 'lat and lng are required numbers');
  const category = await resolveCategory({ ...b, description, voice_transcript: b.voice_transcript });

  const force = b.force === 'true' || b.force === true;
  if (!force) {
    const matches = await Duplicate.findDuplicates({ categoryId: category.id, lat, lng, description });
    if (matches.length) {
      throw new AppError(409, 'Possible duplicate of an existing open issue. Support it instead, or resubmit with force=true.', {
        code: 'possible_duplicate', duplicates: matches.map(dupSummary),
      });
    }
  }

  let address = b.address || null; let ward = b.ward || null;
  if (!address || !ward) {
    const geo = await reverseGeocode(lat, lng);
    address = address || geo.address;
    ward = ward || geo.suburb || null;
  }
  if (!ward) ward = await lookupWard(lat, lng);

  const sensitive = b.sensitive_location === 'true' || b.sensitive_location === true
    || SENSITIVE_KEYWORDS.some((w) => `${description} ${b.landmark || ''} ${address || ''}`.toLowerCase().includes(w));
  const severity = Math.min(5, Math.max(1, Number(b.severity || category.severity_default || 3) || 3));
  const recurrenceCount = await Priority.countRecurrences(lat, lng, category.id);
  const { score, breakdown } = Priority.computePriority({
    severity, supportCount: 0, sensitiveLocation: sensitive, recurrenceCount,
  });
  const suggestion = await Routing.suggestDepartment({ categoryId: category.id, description });

  const photo = req.file ? await processPhoto(req.file) : null;
  const issue = await IssueRepo.create({
    reporterId: req.user.id, categoryId: category.id, title: b.title || null, description,
    photoUrl: photo?.url || null, lat, lng, address, ward, landmark: b.landmark || null,
    severity, sensitiveLocation: sensitive, priorityScore: score, priorityBreakdown: breakdown,
    recurrenceCount, suggestedDepartmentId: suggestion.department?.id || null,
    suggestionReason: suggestion.reason || null, slaDueAt: Priority.slaDueAt(category),
  });
  await EngRepo.addHistory({ issueId: issue.id, fromStatus: null, toStatus: 'submitted', actorId: req.user.id, note: 'Citizen report submitted' });
  await EngRepo.follow(issue.id, req.user.id);
  if (photo) await ExtraRepo.addIssuePhoto({ issueId: issue.id, uploadedBy: req.user.id, photoWebp: photo.url, kind: 'before' });
  if (b.voice_transcript) await ExtraRepo.addVoiceNote({ issueId: issue.id, userId: req.user.id, transcript: String(b.voice_transcript) });
  await Notify.notifyAreaSubscribers(issue).catch(() => {});

  emitIssueCreated(issue);
  emitRedZones(await getRedZones().catch(() => []));
  res.status(201).json({ issue: publicView(req, issue) });
}));

// --- list / detail -------------------------------------------------------------
router.get('/', optionalAuth, asyncHandler(async (req, res) => {
  const q = req.query;
  const filters = {
    status: q.status ? String(q.status).split(',') : undefined,
    categoryId: q.category_id || undefined,
    ward: q.ward || undefined,
    departmentId: q.department_id || undefined,
    reporterId: q.mine === '1' && req.user ? req.user.id : undefined,
    search: q.search || undefined,
    simulated: q.simulated != null ? q.simulated === '1' : undefined,
    limit: Math.min(200, Number(q.limit || 50)), offset: Number(q.offset || 0),
  };
  if (q.category_slug) {
    const c = await MetaRepo.findCategoryBySlug(String(q.category_slug));
    if (c) filters.categoryId = c.id;
  }
  if (req.user?.role === 'department' && !filters.departmentId) {
    filters.departmentId = req.user.department_id;
  }
  if (q.min_lat != null) {
    filters.minLat = Number(q.min_lat); filters.maxLat = Number(q.max_lat);
    filters.minLng = Number(q.min_lng); filters.maxLng = Number(q.max_lng);
  }
  if (q.sort === 'priority') filters.orderBy = 'priority_score DESC';
  if (q.sort === 'support') filters.orderBy = 'support_count DESC';
  const issues = await IssueRepo.list(filters);
  // Refresh age component so the queue/map score is never stale.
  const out = [];
  for (const issue of issues) {
    if (issue.status !== 'resolved' && issue.status !== 'citizen_confirmed') {
      const { score, breakdown } = Priority.computePriority({
        severity: issue.severity, supportCount: issue.support_count, createdAt: issue.created_at,
        sensitiveLocation: issue.sensitive_location, recurrenceCount: issue.recurrence_count,
      });
      issue.priority_score = score; issue.priority_breakdown = breakdown;
    }
    out.push(publicView(req, { ...issue, sla: Priority.slaStatus(issue) }));
  }
  res.json({ issues: out });
}));

router.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  const [category, department, suggested, history, comments, photos, verification, supporters] = await Promise.all([
    MetaRepo.findCategoryById(issue.category_id),
    issue.department_id ? MetaRepo.findDepartmentById(issue.department_id) : null,
    issue.suggested_department_id ? MetaRepo.findDepartmentById(issue.suggested_department_id) : null,
    EngRepo.historyFor(issue.id),
    EngRepo.commentsFor(issue.id, { includeHidden: req.user?.role === 'admin' }),
    ExtraRepo.photosFor(issue.id),
    EngRepo.verificationSummary(issue.id),
    EngRepo.hasSupported(issue.id, req.user?.id || '').catch(() => false),
  ]);
  const nearby = await IssueRepo.near(issue.lat, issue.lng, {
    radiusBox: bboxAround(issue.lat, issue.lng, 500), excludeId: issue.id, limit: 10,
  });
  const reporter = isPrivateViewer(req, issue) ? await UserRepo.findById(issue.reporter_id) : null;
  res.json({
    issue: {
      ...publicView(req, { ...issue, sla: Priority.slaStatus(issue) }),
      category, department, suggested_department: suggested,
      timeline: history, comments, photos, community_verification: verification,
      has_supported: Boolean(supporters),
      reporter: reporter ? UserRepo.toPublic(reporter) : undefined,
      nearby_issues: nearby.map((n) => ({ ...publicView(req, n), distance_m: Math.round(distanceMeters(issue.lat, issue.lng, n.lat, n.lng)) })),
      priority_explainer: Priority.computePriority({
        severity: issue.severity, supportCount: issue.support_count, createdAt: issue.created_at,
        sensitiveLocation: issue.sensitive_location, recurrenceCount: issue.recurrence_count,
      }),
    },
  });
}));

// --- edit / admin correction -----------------------------------------------------
router.patch('/:id', requireAuth, uploadPhoto, asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  const b = req.body || {};
  const fields = {};
  const isAdmin = req.user.role === 'admin';
  const isReporter = req.user.id === issue.reporter_id;
  if (!isAdmin && !isReporter) throw new AppError(403, 'Only the reporter or an admin can edit');
  if (!isAdmin && issue.status !== 'submitted') throw new AppError(409, 'Citizens can only edit before verification');

  if (isAdmin) {
    if (b.category_id) fields.category_id = (await MetaRepo.findCategoryById(b.category_id))?.id || issue.category_id;
    if (b.lat != null) fields.lat = Number(b.lat);
    if (b.lng != null) fields.lng = Number(b.lng);
    if (b.ward !== undefined) fields.ward = b.ward || null;
    if (b.address !== undefined) fields.address = b.address || null;
    if (b.severity != null) fields.severity = Math.min(5, Math.max(1, Number(b.severity)));
    if (b.sensitive_location != null) fields.sensitive_location = (b.sensitive_location === true || b.sensitive_location === 'true') ? 1 : 0;
  }
  if (b.title !== undefined) fields.title = b.title || null;
  if (b.description !== undefined) fields.description = String(b.description);
  if (req.file) {
    const photo = await processPhoto(req.file);
    fields.photo_url = photo.url;
    await ExtraRepo.addIssuePhoto({ issueId: issue.id, uploadedBy: req.user.id, photoWebp: photo.url, kind: 'before' });
  }
  const updated = await IssueRepo.update(issue.id, fields);
  if (isAdmin) await ExtraRepo.addAudit({ adminId: req.user.id, action: 'issue.update', tableName: 'issues', rowId: issue.id, details: fields });
  const recalculated = await Priority.recalculate(updated);
  emitIssueUpdated(updated);
  res.json({ issue: publicView(req, { ...updated, priority_score: recalculated.score, priority_breakdown: recalculated.breakdown }) });
}));

// --- support / follow -------------------------------------------------------------
router.post('/:id/support', requireAuth, requireRole('citizen'), asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  const { already } = await EngRepo.addSupport(issue.id, req.user.id);
  const count = await EngRepo.supportCount(issue.id);
  await IssueRepo.update(issue.id, { support_count: count });
  const fresh = await IssueRepo.findById(issue.id);
  const recalculated = await Priority.recalculate(fresh);
  if (!already) {
    await UserRepo.addPoints(req.user.id, 1);
    await UserRepo.awardBadge(req.user.id, 'Helper').catch(() => {});
    await EngRepo.createNotification({
      userId: issue.reporter_id, issueId: issue.id, type: 'support',
      title: 'New support', message: `A citizen supported your issue (now ${count} supporters)`,
    }).then((n) => emitNotification(n.user_id, n)).catch(() => {});
  }
  emitIssueUpdated(fresh);
  res.json({ issue_id: issue.id, support_count: count, priority_score: recalculated.score, already_supported: already });
}));
router.delete('/:id/support', requireAuth, requireRole('citizen'), asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  await EngRepo.removeSupport(issue.id, req.user.id);
  const count = await EngRepo.supportCount(issue.id);
  const fresh = await IssueRepo.update(issue.id, { support_count: count });
  await Priority.recalculate(fresh);
  emitIssueUpdated(fresh);
  res.json({ issue_id: issue.id, support_count: count });
}));

router.post('/:id/follow', requireAuth, asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  await EngRepo.follow(issue.id, req.user.id);
  res.json({ following: true, issue_id: issue.id });
}));

// --- workflow convenience endpoints --------------------------------------------------
async function resolveAfterPhoto(req, issue) {
  if (req.file) {
    const photo = await processPhoto(req.file);
    await ExtraRepo.addIssuePhoto({ issueId: issue.id, uploadedBy: req.user.id, photoWebp: photo.url, kind: 'after' });
    return photo.url;
  }
  return issue.photo_after_url || null;
}

const statusHandler = (toStatus) => asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  let afterPhotoUrl = null;
  if (toStatus === 'resolved') afterPhotoUrl = await resolveAfterPhoto(req, issue);
  const updated = await Workflow.changeStatus(issue, {
    toStatus, actor: req.user,
    note: req.body?.note || null,
    departmentId: req.body?.department_id || null,
    afterPhotoUrl,
  });
  res.json({ issue: publicView(req, updated) });
});

router.post('/:id/verify', requireAuth, requireRole('admin'), statusHandler('verified'));
router.post('/:id/start', requireAuth, requireRole('department', 'admin'), statusHandler('in_progress'));
router.post('/:id/resolve', requireAuth, requireRole('department', 'admin'), uploadPhoto, statusHandler('resolved'));
router.post('/:id/confirm', requireAuth, requireRole('citizen'), statusHandler('citizen_confirmed'));
router.post('/:id/reopen', requireAuth, requireRole('citizen'), validate(z.object({ reason: z.string().min(3), note: z.string().optional() })), asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  const updated = await Workflow.changeStatus(issue, {
    toStatus: 'reopened', actor: req.user, note: req.validated.reason || req.validated.note,
  });
  res.json({ issue: publicView(req, updated) });
}));

router.post('/:id/status', requireAuth, uploadPhoto, asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  const toStatus = req.body?.to_status || req.body?.status;
  if (!toStatus) throw new AppError(422, 'to_status is required');
  let afterPhotoUrl = null;
  if (toStatus === 'resolved') afterPhotoUrl = await resolveAfterPhoto(req, issue);
  const updated = await Workflow.changeStatus(issue, {
    toStatus, actor: req.user, note: req.body?.note || null,
    departmentId: req.body?.department_id || null, afterPhotoUrl,
  });
  res.json({ issue: publicView(req, updated) });
}));

router.post('/:id/assign', requireAuth, requireRole('admin'), validate(z.object({
  department_id: z.string().optional(), note: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  const updated = await Workflow.assignIssue(issue, {
    departmentId: req.validated.department_id || null, actor: req.user, note: req.validated.note || null,
  });
  res.json({ issue: publicView(req, updated) });
}));

// --- after-photo / directions ------------------------------------------------------------
router.post('/:id/after-photo', requireAuth, requireRole('department', 'admin'), uploadPhoto, asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  if (!req.file) throw new AppError(422, 'photo file is required');
  const url = await resolveAfterPhoto(req, issue);
  const updated = await IssueRepo.update(issue.id, { photo_after_url: url });
  emitIssueUpdated(updated);
  res.json({ issue: publicView(req, updated) });
}));

router.get('/:id/directions', requireAuth, asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  if (req.user.role === 'department' && issue.department_id && req.user.department_id !== issue.department_id) {
    throw new AppError(403, 'Assigned to another department');
  }
  const fromLat = Number(req.query.from_lat || req.query.lat || issue.lat);
  const fromLng = Number(req.query.from_lng || req.query.lng || issue.lng);
  res.json({ issue_id: issue.id, directions: await getDirections(fromLat, fromLng, issue.lat, issue.lng) });
}));

// --- comments / verification / flags ---------------------------------------------------------
router.get('/:id/comments', optionalAuth, asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  res.json({ comments: await EngRepo.commentsFor(issue.id, { includeHidden: req.user?.role === 'admin' }) });
}));
router.post('/:id/comments', requireAuth, validate(z.object({ body: z.string().min(1).max(2000) })), asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  const comment = await EngRepo.addComment({ issueId: issue.id, userId: req.user.id, body: req.validated.body });
  res.status(201).json({ comment });
}));
router.patch('/comments/:commentId/hide', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  await EngRepo.setCommentHidden(req.params.commentId, req.body?.hidden !== false);
  res.json({ ok: true });
}));

router.post('/:id/community-verification', requireAuth, validate(z.object({ still_there: z.boolean() })), asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  await EngRepo.upsertVerification(issue.id, req.user.id, req.validated.still_there);
  res.json({ issue_id: issue.id, verification: await EngRepo.verificationSummary(issue.id) });
}));
router.get('/:id/community-verification', optionalAuth, asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  res.json({ verification: await EngRepo.verificationSummary(issue.id) });
}));

router.post('/:id/flag', requireAuth, validate(z.object({ reason: z.string().min(1).max(500) })), asyncHandler(async (req, res) => {
  const issue = await getIssueOr404(req.params.id);
  const id = await EngRepo.addFlag({ issueId: issue.id, userId: req.user.id, reason: req.validated.reason });
  res.status(201).json({ flag_id: id });
}));

// --- suggestion helpers (used by the report form) ----------------------------------------------
router.get('/suggest/category', optionalAuth, (req, res) => {
  res.json({ suggestion: suggestCategory(String(req.query.text || '')) });
});

export default router;
