const asyncHandler = require('express-async-handler');
const { Op } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { Notification } = require('../models');

// All queries are scoped to req.user — nobody can see another user's notifications.

const unreadCountFor = (userId) => Notification.count({ where: { recipientId: userId, readAt: null } });

// GET /api/notifications?limit=20&before=<ISO date>&unread=true
const listNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 50);
  const where = { recipientId: req.user.id };
  if (req.query.unread === 'true') where.readAt = null;
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (!Number.isNaN(before.getTime())) where.createdAt = { [Op.lt]: before };
  }

  const items = await Notification.findAll({
    where,
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: limit + 1,
  });
  const hasMore = items.length > limit;
  if (hasMore) items.pop();

  const unreadCount = await unreadCountFor(req.user.id);
  return success(res, 200, 'Notifications fetched.', { items, hasMore, unreadCount });
});

// GET /api/notifications/unread-count
const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await unreadCountFor(req.user.id);
  return success(res, 200, 'Unread count fetched.', { unreadCount });
});

// PATCH /api/notifications/:id/read
const markRead = asyncHandler(async (req, res) => {
  const [updated] = await Notification.update(
    { readAt: new Date() },
    { where: { id: req.params.id, recipientId: req.user.id, readAt: null } }
  );
  if (!updated) {
    const exists = await Notification.count({ where: { id: req.params.id, recipientId: req.user.id } });
    if (!exists) return failure(res, 404, 'Notification not found.');
  }
  const unreadCount = await unreadCountFor(req.user.id);
  return success(res, 200, 'Marked as read.', { unreadCount });
});

// PATCH /api/notifications/read-all
const markAllRead = asyncHandler(async (req, res) => {
  await Notification.update({ readAt: new Date() }, { where: { recipientId: req.user.id, readAt: null } });
  return success(res, 200, 'All notifications marked as read.', { unreadCount: 0 });
});

module.exports = { listNotifications, getUnreadCount, markRead, markAllRead };
