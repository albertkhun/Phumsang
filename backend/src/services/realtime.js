const { Server } = require('socket.io');
const env = require('../config/env');
const { verifyToken } = require('../utils/jwt');
const { User } = require('../models');
const { NOTIFICATION_ROLES } = require('../config/notifications');

let io = null;

const init = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: env.corsOrigin, credentials: true },
  });

  // Only authenticated, active users with an allowed role may connect.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) throw new Error('no token');
      const decoded = verifyToken(token);
      const user = await User.findByPk(decoded.id, { attributes: ['id', 'role', 'isActive'] });
      if (!user || !user.isActive || !NOTIFICATION_ROLES.includes(user.role)) {
        throw new Error('forbidden');
      }
      // An owner session run by an admin ends with that admin's access.
      if (decoded.act) {
        const admin = await User.findByPk(decoded.act, { attributes: ['id', 'role', 'isActive'] });
        if (!admin || !admin.isActive || admin.role !== 'admin') throw new Error('forbidden');
      }
      socket.data.userId = String(user.id);
      next();
    } catch (err) {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`); // private room per user
  });

  return io;
};

const emitToUser = (userId, event, payload) => {
  if (io) io.to(`user:${String(userId)}`).emit(event, payload);
};

// Disconnects every socket so the HTTP server can close (open WebSockets
// would otherwise keep it alive forever during shutdown).
const close = () =>
  new Promise((resolve) => {
    if (!io) return resolve();
    io.close(() => resolve());
    return undefined;
  });

module.exports = { init, emitToUser, close };
