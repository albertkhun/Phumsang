const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const { NOTIFICATION_ROLES } = require('../config/notifications');
const {
  listNotifications,
  getUnreadCount,
  markRead,
  markAllRead,
} = require('../controllers/notificationController');

const router = express.Router();

// Role-based and reusable: widen NOTIFICATION_ROLES to open this to owners later.
router.use(protect, authorize(...NOTIFICATION_ROLES));

router.get('/', listNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/read-all', markAllRead);
router.patch('/:id/read', markRead);

module.exports = router;