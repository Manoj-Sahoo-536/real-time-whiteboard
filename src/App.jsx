import React, { useEffect, useState } from 'react';
import { useStore } from './store/useStore';
import Whiteboard from './components/Whiteboard';
import Toolbar from './components/Toolbar';
import { v4 as uuidv4 } from 'uuid';
import { Check, House, Share2 } from 'lucide-react';

export default function App() {
  const { roomId, setRoomId, userCount } = useStore();
  const [inputRoomId, setInputRoomId] = useState('');
  const [username, setUsername] = useState(() => localStorage.getItem('whiteboard-username') || '');
  const [copied, setCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const resolveUsername = () => {
    const trimmed = username.trim();
    const nextName = trimmed || `Guest-${Math.floor(1000 + Math.random() * 9000)}`;
    localStorage.setItem('whiteboard-username', nextName);
    if (!trimmed) setUsername(nextName);
    return nextName;
  };

  useEffect(() => {
    const room = new URLSearchParams(window.location.search).get('room');
    if (room) setRoomId(room, resolveUsername());
  }, [setRoomId]);

  const handleCreateRoom = () => {
    const id = uuidv4();
    window.history.pushState({}, '', `?room=${id}`);
    setRoomId(id, resolveUsername());
  };

  const handleJoinRoom = (e) => {
    e.preventDefault();
    const id = inputRoomId.trim();
    if (!id) return;
    window.history.pushState({}, '', `?room=${id}`);
    setRoomId(id, resolveUsername());
  };

  const handleCopyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGoHome = () => {
    window.history.pushState({}, '', window.location.pathname);
    setRoomId('');
  };

  const handleShareBoard = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
    navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 1500);
  };

  if (!roomId) {
    return (
      <div className="min-h-screen relative overflow-hidden bg-[#050816] text-white flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(56,189,248,0.22),transparent_40%),radial-gradient(circle_at_85%_15%,rgba(139,92,246,0.2),transparent_38%),radial-gradient(circle_at_50%_85%,rgba(34,211,238,0.14),transparent_45%)]" />

        <div className="relative w-full max-w-md rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl shadow-[0_25px_80px_rgba(0,0,0,0.45)] p-7 sm:p-8">
          <div className="text-center mb-7">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-cyan-900/40">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </div>
            <p className="inline-flex items-center px-2.5 py-1 rounded-full border border-white/20 bg-white/5 text-[10px] tracking-[0.14em] uppercase text-cyan-200/90">Live Collaboration</p>
            <h1 className="mt-4 text-3xl font-semibold text-white">Real-Time Whiteboard</h1>
            <p className="text-slate-300 mt-2 text-sm">Create a board or join with room ID to draw together instantly.</p>
          </div>

          <div className="space-y-4">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-white/20 bg-black/30 text-white placeholder:text-slate-400 focus:ring-2 focus:ring-cyan-400/70 focus:border-cyan-300/60 outline-none transition-all text-sm"
              placeholder="Your name (shown on cursor)"
              maxLength={24}
            />

            <button
              onClick={handleCreateRoom}
              className="w-full py-3 rounded-xl font-semibold bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 hover:from-cyan-300 hover:to-blue-400 active:scale-[0.99] transition-all shadow-lg shadow-cyan-900/35"
            >
              Create New Board
            </button>

            <div className="flex items-center gap-3">
              <div className="flex-grow border-t border-white/15" />
              <span className="text-xs text-slate-300">or join existing</span>
              <div className="flex-grow border-t border-white/15" />
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-3">
              <input
                type="text"
                value={inputRoomId}
                onChange={(e) => setInputRoomId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-white/20 bg-black/30 text-white placeholder:text-slate-400 focus:ring-2 focus:ring-cyan-400/70 focus:border-cyan-300/60 outline-none transition-all text-sm"
                placeholder="Paste Room ID here"
              />
              <button
                type="submit"
                disabled={!inputRoomId.trim()}
                className="w-full py-3 rounded-xl font-semibold bg-gradient-to-r from-violet-400 to-fuchsia-500 text-slate-950 hover:from-violet-300 hover:to-fuchsia-400 active:scale-[0.99] transition-all shadow-lg shadow-fuchsia-900/35 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
              >
                Join Board
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen overflow-hidden relative">
      <button
        onClick={handleGoHome}
        title="Go to home"
        className="absolute top-4 left-4 z-20 w-9 h-9 rounded-lg bg-gradient-to-br from-white/30 to-white/15 backdrop-blur-2xl border border-white/45 text-white hover:bg-white/35 shadow-2xl shadow-black/20 transition-all duration-200 flex items-center justify-center"
      >
        <House size={14} />
      </button>

      <button
        onClick={handleShareBoard}
        title={shareCopied ? 'Link copied' : 'Copy board link'}
        className={`absolute top-4 right-4 z-20 w-9 h-9 rounded-lg bg-gradient-to-br from-white/30 to-white/15 backdrop-blur-2xl border border-white/45 shadow-2xl shadow-black/20 transition-all duration-200 flex items-center justify-center ${
          shareCopied
            ? 'text-green-200 ring-1 ring-green-300/70 bg-green-500/15'
            : 'text-white hover:bg-white/35'
        }`}
      >
        {shareCopied ? <Check size={14} /> : <Share2 size={14} />}
      </button>

      <Toolbar />
      <Whiteboard />

      {/* Bottom bar */}
      <div className="absolute bottom-2 left-2 bg-gradient-to-br from-white/30 to-white/15 backdrop-blur-2xl px-2 py-1 rounded-md shadow-2xl shadow-black/20 text-[10px] text-white/90 flex items-center gap-1.5 border border-white/45">
        <span className="font-semibold text-white">ID:</span>
        <span className="font-mono text-[9px] text-white/80 max-w-[84px] truncate">{roomId}</span>
        <button
          onClick={handleCopyRoomId}
          className={`text-[9px] px-1 py-0.5 rounded font-medium transition-all ${
            copied ? 'bg-green-500/20 text-green-100 border border-green-300/40' : 'bg-white/20 text-cyan-100 border border-white/30 hover:bg-white/30'
          }`}
        >
          {copied ? '✓ Copied' : 'Copy ID'}
        </button>
        <div className="flex items-center gap-1 border-l border-white/50 pl-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
          <span className="text-[9px] text-white/80">{userCount}</span>
        </div>
      </div>
    </div>
  );
}
