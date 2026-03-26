import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] }
  });

  const PORT = Number(process.env.PORT) || 3000;
  const rooms = new Map();

  function broadcastUserCount(roomId) {
    const room = rooms.get(roomId);
    if (room) io.to(roomId).emit('user-count', room.users.size);
  }

  function removeUserFromRoom(socket, roomId) {
    const room = rooms.get(roomId);
    if (!room || !room.users.has(socket.id)) return;

    room.users.delete(socket.id);
    socket.leave(roomId);
    io.to(roomId).emit('user-left', socket.id);

    if (room.users.size === 0) {
      rooms.delete(roomId);
    } else {
      broadcastUserCount(roomId);
    }

    if (socket.data.roomId === roomId) {
      socket.data.roomId = null;
    }
  }

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('join-room', (payload) => {
      const roomId = typeof payload === 'string' ? payload : payload?.roomId;
      const rawName = typeof payload === 'string' ? '' : payload?.username;
      const username = (rawName || `Guest-${socket.id.slice(0, 4)}`).toString().trim().slice(0, 24) || `Guest-${socket.id.slice(0, 4)}`;

      if (!roomId) return;

      const currentRoomId = socket.data.roomId;
      if (currentRoomId && currentRoomId !== roomId) {
        removeUserFromRoom(socket, currentRoomId);
      }

      socket.join(roomId);
      if (!rooms.has(roomId)) {
        rooms.set(roomId, { users: new Map(), elements: [] });
      }
      const room = rooms.get(roomId);
      room.users.set(socket.id, {
        cursor: null,
        color: `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`,
        name: username,
      });
      socket.data.roomId = roomId;

      socket.emit('sync-board', room.elements);
      socket.to(roomId).emit('user-joined', {
        userId: socket.id,
        color: room.users.get(socket.id).color,
        name: room.users.get(socket.id).name,
      });
      broadcastUserCount(roomId);
    });

    socket.on('leave-room', (roomId) => {
      removeUserFromRoom(socket, roomId || socket.data.roomId);
    });

    socket.on('draw', ({ roomId, element }) => {
      const room = rooms.get(roomId);
      if (room) {
        room.elements.push(element);
        socket.to(roomId).emit('draw-update', element);
      }
    });

    socket.on('undo', ({ roomId, elements }) => {
      const room = rooms.get(roomId);
      if (room) {
        room.elements = elements;
        socket.to(roomId).emit('undo-update', elements);
      }
    });

    socket.on('elements-update', ({ roomId, elements }) => {
      const room = rooms.get(roomId);
      if (room) {
        room.elements = elements;
        socket.to(roomId).emit('elements-update', elements);
      }
    });

    socket.on('cursor-move', ({ roomId, cursor }) => {
      const room = rooms.get(roomId);
      if (room && room.users.has(socket.id)) {
        const user = room.users.get(socket.id);
        user.cursor = cursor;
        socket.to(roomId).emit('cursor-update', { userId: socket.id, color: user.color, name: user.name, ...cursor });
      }
    });

    socket.on('clear', (roomId) => {
      const room = rooms.get(roomId);
      if (room) {
        room.elements = [];
        io.to(roomId).emit('sync-board', []);
      }
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
      const currentRoomId = socket.data.roomId;
      if (currentRoomId) {
        removeUserFromRoom(socket, currentRoomId);
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
