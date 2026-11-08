const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const Notification = require('../models/Notification');

// All queries are scoped to req.user — nobody can see another user's notifications.

// GET /api/notifications?limit=20&before=<ISO date>&unread=true
const listNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 50);
  const filter = { recipient: req.user._id };
  if (req.query.unread === 'true') filter.readAt = null;
  if (req.query.before) filter.createdAt = { $lt: new Date(req.query.before) };

  const items = await Notification.find(filter).sort({ createdAt: -1 }).limit(limit + 1).lean();
  const hasMore = items.length > limit;
  if (hasMore) items.pop();

  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, readAt: null });
  return success(res, 200, 'Notifications fetched.', { items, hasMore, unreadCount });
});

// GET /api/notifications/unread-count
const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, readAt: null });
  return success(res, 200, 'Unread count fetched.', { unreadCount });
});

// PATCH /api/notifications/:id/read
const markRead = asyncHandler(async (req, res) => {
  const doc = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id, readAt: null },
    { readAt: new Date() },
    { new: true }
  );
  if (!doc) {
    const exists = await Notification.exists({ _id: req.params.id, recipient: req.user._id });
    if (!exists) return failure(res, 404, 'Notification not found.');
  }
  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, readAt: null });
  return success(res, 200, 'Marked as read.', { unreadCount });
});

// PATCH /api/notifications/read-all
const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, readAt: null }, { readAt: new Date() });
  return success(res, 200, 'All notifications marked as read.', { unreadCount: 0 });
});

module.exports = { listNotifications, getUnreadCount, markRead, markAllRead };