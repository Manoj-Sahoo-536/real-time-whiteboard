import { create } from 'zustand';
import { io } from 'socket.io-client';

const socket = io();

export const useStore = create((set, get) => ({
  socket,
  roomId: null,
  elements: [],
  tool: 'pencil', // pencil, eraser, rectangle, circle, text
  color: '#000000',
  strokeWidth: 2,
  cursors: {}, // userId -> {x, y, color}

  setRoomId: (roomId) => {
    set({ roomId });
    socket.emit('join-room', roomId);
  },
  
  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color }),
  setStrokeWidth: (strokeWidth) => set({ strokeWidth }),
  
  addElement: (element) => {
    set((state) => ({ elements: [...state.elements, element] }));
    const { roomId } = get();
    if (roomId) {
      socket.emit('draw', { roomId, element });
    }
  },

  setElements: (elements) => set({ elements }),
  
  updateCursor: (userId, cursorData) => {
    set((state) => ({
      cursors: {
        ...state.cursors,
        [userId]: cursorData
      }
    }));
  },

  removeCursor: (userId) => {
    set((state) => {
      const newCursors = { ...state.cursors };
      delete newCursors[userId];
      return { cursors: newCursors };
    });
  },

  clearBoard: () => {
    set({ elements: [] });
    const { roomId } = get();
    if (roomId) {
      socket.emit('clear', roomId);
    }
  }
}));

// Socket listeners
socket.on('sync-board', (elements) => {
  useStore.getState().setElements(elements);
});

socket.on('draw-update', (element) => {
  useStore.setState((state) => ({ elements: [...state.elements, element] }));
});

socket.on('cursor-update', ({ userId, x, y, color }) => {
  useStore.getState().updateCursor(userId, { x, y, color });
});

socket.on('user-left', (userId) => {
  useStore.getState().removeCursor(userId);
});
