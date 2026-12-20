import { Router } from 'express';
import * as c from '../controllers/users.controller.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.post('/', requireRole('admin'), c.create);
router.get('/', requireRole('admin'), c.list);
router.get('/leaderboard', optionalAuth, c.leaderboard);
router.get('/badges', c.badges);
router.get('/:id', c.get);
router.patch('/:id', requireRole('admin'), c.update);
router.delete('/:id', requireRole('admin'), c.deactivate);

export default router;
