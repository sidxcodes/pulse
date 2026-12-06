import { Server } from 'socket.io';
import { config } from './config.js';
import { userFromToken } from './middleware/auth.js';
import { canAccessRoom, setIO } from './realtime.js';
import { saveMessage } from './routes/community.js';

export function attachSocket(httpServer) {
  const io = new Server(httpServer, { cors: { origin: config.clientOrigin, credentials: true } });
  setIO(io);

  // Guests may connect (to watch the live map). Chat needs a signed-in user.
  io.use(async (socket, next) => {
    socket.data.user = await userFromToken(socket.handshake.auth?.token);
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    if (user) socket.join(`user:${user._id}`);

    socket.on('room:join', async (room, ack = () => {}) => {
      try {
        if (!(await canAccessRoom(user, room))) return ack({ ok: false, error: 'No access to this chat' });
        socket.join(room);
        ack({ ok: true });
      } catch {
        ack({ ok: false, error: 'Could not join chat' });
      }
    });

    socket.on('room:leave', (room) => {
      if (typeof room === 'string') socket.leave(room);
    });

    socket.on('chat:send', async (payload, ack = () => {}) => {
      try {
        const room = String(payload?.room || '');
        const text = String(payload?.text || '').trim().slice(0, 500);
        if (!text) return ack({ ok: false, error: 'Message is empty' });
        if (!(await canAccessRoom(user, room))) return ack({ ok: false, error: 'No access to this chat' });
        const message = await saveMessage(user, room, text);
        ack({ ok: true, message });
      } catch {
        ack({ ok: false, error: 'Message not sent. Try again.' });
      }
    });

    socket.on('chat:typing', (room) => {
      if (user && typeof room === 'string' && socket.rooms.has(room)) {
        socket.to(room).emit('chat:typing', { room, user: { id: user._id.toString(), name: user.name } });
      }
    });
  });

  return io;
}
