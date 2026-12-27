const express = require('express');
const { protect, authorize, blockActingAdmin } = require('../middleware/authMiddleware');
const { NOTIFICATION_ROLES } = require('../config/notifications');
const {
  listNotifications,
  getUnreadCount,
  markRead,
  markAllRead,
} = require('../controllers/notificationController');
const { getPublicKey, subscribe, unsubscribe, sendTest } = require('../controllers/pushController');

const router = express.Router();

// Role-based and reusable: widen NOTIFICATION_ROLES to open this to owners later.
router.use(protect, authorize(...NOTIFICATION_ROLES));

router.get('/', listNotifications);
router.get('/unread-count', getUnreadCount);

// Web Push (phone/laptop system notifications)
router.get('/push/public-key', getPublicKey);
// An admin managing an owner's portal must not get that owner's pushes.
router.post('/push/subscribe', blockActingAdmin, subscribe);
router.post('/push/unsubscribe', unsubscribe);
router.post('/push/test', blockActingAdmin, sendTest);

router.patch('/read-all', markAllRead);
router.patch('/:id/read', markRead);

module.exports = router;