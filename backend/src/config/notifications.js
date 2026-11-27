// Roles allowed to RECEIVE notifications and use the notification API/socket.
// Admins get every platform event; owners get events about their own homestays.
const NOTIFICATION_ROLES = ['admin', 'owner'];

module.exports = { NOTIFICATION_ROLES };
