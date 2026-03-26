# Real-Time Whiteboard

A collaborative whiteboard built with React, Canvas, Zustand, and Socket.IO.

## Features

- Real-time multi-user drawing
- Tooling: move, select, pen styles, line styles, shapes, eraser modes, text
- Inline text editing on canvas
- User cursors with usernames
- Canvas pan and wheel zoom
- Glassmorphism toolbar and custom dropdown UI
- PNG download and undo

## Tech Stack

- Frontend: React + Vite + Tailwind CSS
- Realtime: Socket.IO
- Backend: Express + Node.js
- State: Zustand

## Project Structure

- `src/components/Toolbar.jsx` — tools and controls
- `src/components/Whiteboard.jsx` — canvas rendering + interactions
- `src/store/useStore.js` — shared state and socket events
- `server.js` — Express + Socket.IO server

## Requirements

- Node.js `18+`

## Local Development

1. Install dependencies:
   `npm install`
2. Start app:
   `npm run dev`
3. Open:
   `http://localhost:3000`

## Build and Run (Production)

1. Build static assets:
   `npm run build`
2. Start server:
   `npm start`

The server automatically serves `dist/` when `NODE_ENV=production`.

## Deployment

This app is deployment-ready for platforms like Render, Railway, Fly.io, and VM/container hosting.

- Build command: `npm run build`
- Start command: `npm start`
- Environment variables:
  - `NODE_ENV=production`
  - `PORT` (optional; platform usually injects this)

## Scripts

- `npm run dev` — start app in development mode
- `npm run build` — build frontend with Vite
- `npm start` — run server
- `npm run preview` — preview Vite build locally
- `npm run clean` — remove `dist/`

## Notes

- If `npm run dev` fails with `EADDRINUSE`, another process is already using port `3000`.
- In multi-user testing, open two browser windows with the same `?room=<id>` URL.
