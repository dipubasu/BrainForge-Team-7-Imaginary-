import { Router } from 'express';
import * as MetaRepo from '../repositories/meta.js';
import * as GeoRepo from '../repositories/geoLocations.js';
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

// Geo hierarchy: division (root) -> district -> upazila (seeded by scripts/seedChittagong.js)
router.get('/geo/divisions', asyncHandler(async (_req, res) => {
  res.json({ divisions: await GeoRepo.listByLevel('division', null) });
}));
router.get('/geo/districts', asyncHandler(async (req, res) => {
  let parentId = undefined;
  if (req.query.division_slug) {
    const div = await GeoRepo.findBySlug(String(req.query.division_slug));
    if (!div) throw new AppError(404, 'Division not found');
    parentId = div.id;
  }
  res.json({ districts: await GeoRepo.listByLevel('district', parentId) });
}));
router.get('/geo/upazilas', asyncHandler(async (req, res) => {
  const slug = req.query.district_slug;
  if (!slug) throw new AppError(422, 'district_slug is required');
  const district = await GeoRepo.findBySlug(String(slug));
  if (!district) throw new AppError(404, 'District not found');
  res.json({ district, upazilas: await GeoRepo.listByLevel('upazila', district.id) });
}));
router.get('/geo/tree', asyncHandler(async (_req, res) => {
  res.json({ tree: await GeoRepo.tree() });
}));
router.get('/geo/unions', asyncHandler(async (req, res) => {
  const slug = req.query.upazila_slug;
  if (!slug) throw new AppError(422, 'upazila_slug is required');
  const upazila = await GeoRepo.findBySlug(String(slug));
  if (!upazila) throw new AppError(404, 'Upazila not found');
  res.json({ upazila, unions: await GeoRepo.listByLevel('union', upazila.id) });
}));
router.get('/geo/post-offices', asyncHandler(async (req, res) => {
  if (req.query.q) {
    return res.json({ post_offices: await GeoRepo.searchPostOffices(String(req.query.q), Math.min(200, Number(req.query.limit || 50))) });
  }
  const slug = req.query.upazila_slug || req.query.district_slug;
  if (!slug) throw new AppError(422, 'upazila_slug, district_slug or q is required');
  const parent = await GeoRepo.findBySlug(String(slug));
  if (!parent) throw new AppError(404, 'Area not found');
  const all = await GeoRepo.tree();
  const flat = [];
  const stack = [...all];
  while (stack.length) { const n = stack.pop(); flat.push(n); stack.push(...(n.children || [])); }
  const byId = new Map(flat.map((n) => [n.id, n]));
  const under = (node, ancestorId) => {
    let cur = node;
    while (cur) { if (cur.id === ancestorId) return true; cur = cur.parent_id ? byId.get(cur.parent_id) : null; }
    return false;
  };
  const post_offices = flat.filter((n) => n.level === 'post_office' && under(n, parent.id));
  res.json({ area: parent, post_offices });
}));

router.post('/feedback', requireAuth, asyncHandler(async (req, res) => {
  const { issue_id = null, rating = null, message = null } = req.body || {};
  if (!message && rating == null) throw new AppError(422, 'message or rating is required');
  const id = await ExtraRepo.addFeedback({ userId: req.user.id, issueId: issue_id, rating, message });
  res.status(201).json({ id });
}));

export default router;
