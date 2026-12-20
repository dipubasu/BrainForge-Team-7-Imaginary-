import { Router } from 'express';
import * as c from '../controllers/notifications.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', c.list);
router.get('/unread-count', c.unreadCount);
router.patch('/:id/read', c.markRead);
router.post('/read-all', c.markAllRead);
router.post('/area-subscriptions', c.createAreaSubscription);
router.get('/area-subscriptions', c.listAreaSubscriptions);
router.delete('/area-subscriptions/:id', c.deleteAreaSubscription);

export default router;
