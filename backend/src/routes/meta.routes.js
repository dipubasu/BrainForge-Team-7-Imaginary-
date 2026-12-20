import { Router } from 'express';
import * as MetaRepo from '../repositories/meta.js';
import * as ExtraRepo from '../repositories/extras.js';
import { searchArea, reverseGeocode, lookupWard } from '../integrations/geo.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/http.js';

const router = Router();

router.get('/categories', asyncHandler(async (_req, res) => res.json({ categories: await MetaRepo.listCategories() })));
router.get('/departments', asyncHandler(async (_req, res) => res.json({ departments: await MetaRepo.listDepartments() })));
router.get('/wards', asyncHandler(async (_req, res) => res.json({ wards: await MetaRepo.listWards() })));

router.get('/geo/search', asyncHandler(async (req, res) => {
  const q = req.query.q || req.query.query;
  if (!q) throw new AppError(422, 'q is required');
  res.json({ results: await searchArea(String(q)) });
}));

router.get('/geo/reverse', asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat); const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new AppError(422, 'lat and lng are required');
  const [geo, ward] = await Promise.all([reverseGeocode(lat, lng), lookupWard(lat, lng)]);
  res.json({ lat, lng, ward, ...geo });
}));

router.post('/feedback', requireAuth, asyncHandler(async (req, res) => {
  const { issue_id = null, rating = null, message = null } = req.body || {};
  if (!message && rating == null) throw new AppError(422, 'message or rating is required');
  const id = await ExtraRepo.addFeedback({ userId: req.user.id, issueId: issue_id, rating, message });
  res.status(201).json({ id });
}));

export default router;
