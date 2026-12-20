import { Server } from 'socket.io';
import { verifyToken } from '../middleware/auth.js';
import * as UserRepo from '../repositories/users.js';

let io = null;

/** Socket.IO realtime. Clients may join: public, role:admin, dept:<id>, user:<id>. */
export function initSocket(httpServer, corsOrigin) {
  io = new Server(httpServer, { cors: { origin: corsOrigin, methods: ['GET', 'POST'] } });
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (token) {
        const payload = verifyToken(token);
        socket.user = await UserRepo.findById(payload.sub);
      }
      next();
    } catch { next(); } // guests may still watch the public map
  });
  io.on('connection', (socket) => {
    socket.join('public');
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      if (socket.user.role === 'admin') socket.join('role:admin');
      if (socket.user.role === 'department' && socket.user.department_id) {
        socket.join(`dept:${socket.user.department_id}`);
      }
    }
    socket.on('join:issue', (issueId) => socket.join(`issue:${issueId}`));
  });
  return io;
}

const emit = (room, event, payload) => { try { io?.to(room).emit(event, payload); } catch { /* no-op before init */ } };

export function emitIssueCreated(issue) {
  emit('public', 'issue:created', issue);
  emit('role:admin', 'issue:created', issue);
  if (issue.department_id) emit(`dept:${issue.department_id}`, 'issue:created', issue);
}
export function emitIssueUpdated(issue, extra = {}) {
  const payload = { issue, ...extra };
  emit('public', 'issue:updated', payload);
  emit('role:admin', 'issue:updated', payload);
  emit(`issue:${issue.id}`, 'issue:updated', payload);
  if (issue.department_id) emit(`dept:${issue.department_id}`, 'issue:updated', payload);
}
export function emitNotification(userId, notification) {
  emit(`user:${userId}`, 'notification:new', notification);
}
export function emitRedZones(zones) {
  emit('public', 'redzone:updated', zones);
  emit('role:admin', 'redzone:updated', zones);
}
