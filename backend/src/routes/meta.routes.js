import { Router } from 'express';
import * as c from '../controllers/meta.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const adminOnly = [requireAuth, requireRole('admin')];

router.get('/categories', c.listCategories);
router.get('/departments', c.listDepartments);
router.get('/wards', c.listWards);

router.post('/categories', ...adminOnly, c.createCategory);
router.patch('/categories/:id', ...adminOnly, c.updateCategory);
router.delete('/categories/:id', ...adminOnly, c.deleteCategory);
router.post('/departments', ...adminOnly, c.createDepartment);
router.patch('/departments/:id', ...adminOnly, c.updateDepartment);
router.delete('/departments/:id', ...adminOnly, c.deleteDepartment);
router.post('/wards', ...adminOnly, c.createWard);
router.patch('/wards/:id', ...adminOnly, c.updateWard);
router.delete('/wards/:id', ...adminOnly, c.deleteWard);

router.get('/geo/search', c.geoSearch);
router.get('/geo/reverse', c.geoReverse);
router.get('/geo/divisions', c.divisions);
router.get('/geo/districts', c.districts);
router.get('/geo/upazilas', c.upazilas);
router.get('/geo/tree', c.tree);
router.get('/geo/unions', c.unions);
router.get('/geo/post-offices', c.postOffices);

router.post('/feedback', requireAuth, c.feedback);

export default router;
