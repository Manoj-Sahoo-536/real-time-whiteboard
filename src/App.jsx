import React, { useEffect, useState } from 'react';
import { useStore } from './store/useStore';
import Whiteboard from './components/Whiteboard';
import Toolbar from './components/Toolbar';
import { v4 as uuidv4 } from 'uuid';

export default function App() {
  const { roomId, setRoomId } = useStore();
  const [inputRoomId, setInputRoomId] = useState('');

  useEffect(() => {
    // Check URL for room ID
    const urlParams = new URLSearchParams(window.location.search);
    const room = urlParams.get('room');
    if (room) {
      setRoomId(room);
    }
  }, [setRoomId]);

  const handleCreateRoom = () => {
    const newRoomId = uuidv4();
    window.history.pushState({}, '', `?room=${newRoomId}`);
    setRoomId(newRoomId);
  };

  const handleJoinRoom = (e) => {
    e.preventDefault();
    if (inputRoomId.trim()) {
      window.history.pushState({}, '', `?room=${inputRoomId.trim()}`);
      setRoomId(inputRoomId.trim());
    }
  };

  if (!roomId) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full">
          <h1 className="text-3xl font-bold text-center mb-8 text-gray-800">Real-Time Whiteboard</h1>
          
          <div className="space-y-6">
            <button
              onClick={handleCreateRoom}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              Create New Board
            </button>
            
            <div className="relative flex items-center py-2">
              <div className="flex-grow border-t border-gray-300"></div>
              <span className="flex-shrink-0 mx-4 text-gray-400">or join existing</span>
              <div className="flex-grow border-t border-gray-300"></div>
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div>
                <label htmlFor="roomId" className="block text-sm font-medium text-gray-700 mb-1">
                  Room ID
                </label>
                <input
                  type="text"
                  id="roomId"
                  value={inputRoomId}
                  onChange={(e) => setInputRoomId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  placeholder="Enter room ID"
                />
              </div>
              <button
                type="submit"
                disabled={!inputRoomId.trim()}
                className="w-full bg-gray-800 text-white py-3 rounded-lg font-semibold hover:bg-gray-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
      <Toolbar />
      <Whiteboard />
      
      <div className="absolute bottom-4 left-4 bg-white px-4 py-2 rounded-lg shadow-md text-sm text-gray-600 flex items-center gap-2">
        <span className="font-semibold">Room:</span> {roomId}
        <button 
          onClick={() => {
            navigator.clipboard.writeText(window.location.href);
            alert('Link copied to clipboard!');
          }}
          className="ml-2 text-blue-600 hover:text-blue-800 underline"
        >
          Copy Link
        </button>
      </div>
    </div>
  );
}
