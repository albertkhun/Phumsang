// Roles allowed to RECEIVE notifications and use the notification API/socket.
// Admins get every platform event; owners get events about their own homestays.
const NOTIFICATION_ROLES = ['admin', 'owner'];

// Roles that also get Web Push (system notifications on phone/laptop). Only
// portals with a service worker can receive them: add 'owner' once the owner
// portal ships its own sw.js and enable button.
const PUSH_ROLES = ['admin'];

module.exports = { NOTIFICATION_ROLES, PUSH_ROLES };
