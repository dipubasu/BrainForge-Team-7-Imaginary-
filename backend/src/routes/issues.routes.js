import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadPhoto } from '../middleware/upload.js';
import { reportLimiter } from '../middleware/rateLimit.js';
import * as Issues from '../controllers/issues.controller.js';

const router = Router();

// --- suggestion helpers (used by the report form) ----------------------------------------------
router.get('/suggest/category', optionalAuth, Issues.get_suggest_category);

// --- report (AI-assisted) -----------------------------------------------------
router.post('/check-duplicate', requireAuth, validate(z.object({
  category_id: z.string().optional(),
  lat: z.number(),
  lng: z.number(),
  description: z.string().optional(),
})), Issues.post_check_duplicate);

router.post('/', requireAuth, requireRole('citizen'), reportLimiter, uploadPhoto, Issues.post);

// --- list / detail -------------------------------------------------------------
router.get('/', optionalAuth, Issues.get);
router.get('/:id', optionalAuth, Issues.get_id);

router.patch('/:id', requireAuth, uploadPhoto, Issues.patch_id);

// --- support / follow -------------------------------------------------------------
router.post('/:id/support', requireAuth, requireRole('citizen'), Issues.post_id_support);
router.delete('/:id/support', requireAuth, requireRole('citizen'), Issues.delete_id_support);
router.post('/:id/follow', requireAuth, Issues.post_id_follow);

// --- workflow convenience endpoints --------------------------------------------------
router.post('/:id/verify', requireAuth, requireRole('admin'), Issues.post_id_verify);
router.post('/:id/start', requireAuth, requireRole('department', 'admin'), Issues.post_id_start);
router.post('/:id/resolve', requireAuth, requireRole('department', 'admin'), uploadPhoto, Issues.post_id_resolve);
router.post('/:id/confirm', requireAuth, requireRole('citizen'), Issues.post_id_confirm);
router.post('/:id/reopen', requireAuth, requireRole('citizen'), validate(z.object({ reason: z.string().min(3), note: z.string().optional() })), Issues.post_id_reopen);

router.post('/:id/status', requireAuth, uploadPhoto, Issues.post_id_status);

router.post('/:id/assign', requireAuth, requireRole('admin'), validate(z.object({
  department_id: z.string().optional(), note: z.string().optional(),
})), Issues.post_id_assign);

// --- after-photo / directions ------------------------------------------------------------
router.post('/:id/after-photo', requireAuth, requireRole('department', 'admin'), uploadPhoto, Issues.post_id_after_photo);
router.get('/:id/directions', requireAuth, Issues.get_id_directions);

// --- soft delete (Phase 5) ---------------------------------------------------
router.delete('/:id', requireAuth, requireRole('admin'), Issues.delete_id);

// --- comments / verification / flags ---------------------------------------------------------
router.get('/:id/comments', optionalAuth, Issues.get_id_comments);
router.post('/:id/comments', requireAuth, validate(z.object({ body: z.string().min(1).max(2000) })), Issues.post_id_comments);
router.patch('/comments/:commentId', requireAuth, Issues.patch_comments_commentid);
router.delete('/comments/:commentId', requireAuth, Issues.delete_comments_commentid);
router.patch('/comments/:commentId/hide', requireAuth, requireRole('admin'), Issues.patch_comments_commentid_hide);

router.post('/:id/community-verification', requireAuth, requireRole('citizen'), validate(z.object({ still_there: z.boolean() })), Issues.post_id_community_verification);
router.get('/:id/community-verification', optionalAuth, Issues.get_id_community_verification);

router.post('/:id/flag', requireAuth, validate(z.object({ reason: z.string().min(3).max(500) })), Issues.post_id_flag);

export default router;
