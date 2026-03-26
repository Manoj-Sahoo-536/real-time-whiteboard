import { create } from 'zustand';
import { io } from 'socket.io-client';

const socket = io(window.location.origin, { transports: ['websocket', 'polling'] });

export const useStore = create((set, get) => ({
  socket,
  roomId: null,
  elements: [],
  undoStack: [], // array of element snapshots
  tool: 'pencil',
  penStyle: 'pencil',
  lineStyle: 'solid',
  shapeType: 'rectangle',
  shapeStyle: 'solid',
  eraserMode: 'stroke',
  textFont: 'Arial',
  zoomLevel: 1,
  canvasColor: '#000000',
  color: '#ffffff',
  strokeWidth: 2,
  fillEnabled: false,
  cursors: {},
  userCount: 1,

  setRoomId: (roomId, username) => {
    const previousRoomId = get().roomId;

    if (previousRoomId && previousRoomId !== roomId) {
      socket.emit('leave-room', previousRoomId);
    }

    if (roomId) {
      set({ roomId });
    } else {
      set({ roomId, userCount: 1 });
    }

    if (roomId) {
      socket.emit('join-room', { roomId, username });
    }
  },

  setTool: (tool) => set({ tool }),
  setPenStyle: (penStyle) => set({ penStyle }),
  setLineStyle: (lineStyle) => set({ lineStyle }),
  setShapeType: (shapeType) => set({ shapeType }),
  setShapeStyle: (shapeStyle) => set({ shapeStyle }),
  setEraserMode: (eraserMode) => set({ eraserMode }),
  setTextFont: (textFont) => set({ textFont }),
  setZoomLevel: (zoomLevel) => set({ zoomLevel }),
  setCanvasColor: (canvasColor) => set({ canvasColor }),
  setColor: (color) => set({ color }),
  setStrokeWidth: (strokeWidth) => set({ strokeWidth }),
  setFillEnabled: (fillEnabled) => set({ fillEnabled }),

  addElement: (element) => {
    const { elements } = get();
    set({ elements: [...elements, element], undoStack: [...get().undoStack, elements] });
    const { roomId } = get();
    if (roomId) socket.emit('draw', { roomId, element });
  },

  undo: () => {
    const { undoStack, roomId } = get();
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    set({ elements: prev, undoStack: undoStack.slice(0, -1) });
    if (roomId) socket.emit('undo', { roomId, elements: prev });
  },

  setElements: (elements) => set({ elements }),

  finalizeElementsChange: (previousElements) => {
    const { elements, roomId } = get();
    set({ undoStack: [...get().undoStack, previousElements] });
    if (roomId) socket.emit('elements-update', { roomId, elements });
  },

  updateCursor: (userId, cursorData) => {
    set((state) => ({ cursors: { ...state.cursors, [userId]: cursorData } }));
  },

  removeCursor: (userId) => {
    set((state) => {
      const newCursors = { ...state.cursors };
      delete newCursors[userId];
      return { cursors: newCursors };
    });
  },

  setUserCount: (count) => set({ userCount: count }),

  clearBoard: () => {
    const { elements } = get();
    set({ elements: [], undoStack: [...get().undoStack, elements] });
    const { roomId } = get();
    if (roomId) socket.emit('clear', roomId);
  },
}));

socket.on('sync-board', (elements) => useStore.getState().setElements(elements));
socket.on('draw-update', (element) => {
  useStore.setState((state) => ({ elements: [...state.elements, element] }));
});
socket.on('elements-update', (elements) => useStore.getState().setElements(elements));
socket.on('undo-update', (elements) => useStore.getState().setElements(elements));
socket.on('cursor-update', ({ userId, x, y, color, name }) => {
  useStore.getState().updateCursor(userId, { x, y, color, name });
});
socket.on('user-left', (userId) => useStore.getState().removeCursor(userId));
socket.on('user-count', (count) => useStore.getState().setUserCount(count));
