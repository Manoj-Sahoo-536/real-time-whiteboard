import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // In-memory state for rooms
  // roomId -> { users: Map(socketId -> { cursor: {x, y}, color: string }), elements: [] }
  const rooms = new Map();

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('join-room', (roomId) => {
      socket.join(roomId);
      if (!rooms.has(roomId)) {
        rooms.set(roomId, { users: new Map(), elements: [] });
      }
      const room = rooms.get(roomId);
      room.users.set(socket.id, { cursor: null, color: `#${Math.floor(Math.random()*16777215).toString(16)}` });
      
      // Send current state to the new user
      socket.emit('sync-board', room.elements);
      
      // Notify others
      socket.to(roomId).emit('user-joined', { userId: socket.id, color: room.users.get(socket.id).color });
    });

    socket.on('draw', ({ roomId, element }) => {
      const room = rooms.get(roomId);
      if (room) {
        room.elements.push(element);
        socket.to(roomId).emit('draw-update', element);
      }
    });

    socket.on('cursor-move', ({ roomId, cursor }) => {
      const room = rooms.get(roomId);
      if (room && room.users.has(socket.id)) {
        room.users.get(socket.id).cursor = cursor;
        socket.to(roomId).emit('cursor-update', { userId: socket.id, ...cursor });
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
      // Remove user from rooms
      rooms.forEach((room, roomId) => {
        if (room.users.has(socket.id)) {
          room.users.delete(socket.id);
          io.to(roomId).emit('user-left', socket.id);
        }
      });
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
