import React from 'react';
import { useStore } from '../store/useStore';
import { Pencil, Eraser, Square, Circle, Type, Trash2 } from 'lucide-react';

export default function Toolbar() {
  const { tool, setTool, color, setColor, strokeWidth, setStrokeWidth, clearBoard } = useStore();

  const tools = [
    { id: 'pencil', icon: <Pencil size={20} /> },
    { id: 'eraser', icon: <Eraser size={20} /> },
    { id: 'rectangle', icon: <Square size={20} /> },
    { id: 'circle', icon: <Circle size={20} /> },
    { id: 'text', icon: <Type size={20} /> },
  ];

  const colors = ['#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF', '#FFFFFF'];

  return (
    <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-white rounded-lg shadow-lg p-2 flex items-center gap-4 z-10">
      <div className="flex gap-2">
        {tools.map((t) => (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            className={`p-2 rounded hover:bg-gray-100 ${tool === t.id ? 'bg-gray-200 text-blue-600' : 'text-gray-700'}`}
            title={t.id}
          >
            {t.icon}
          </button>
        ))}
      </div>

      <div className="w-px h-8 bg-gray-300"></div>

      <div className="flex gap-1">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className={`w-6 h-6 rounded-full border-2 ${color === c ? 'border-blue-500' : 'border-transparent'}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>

      <div className="w-px h-8 bg-gray-300"></div>

      <input
        type="range"
        min="1"
        max="20"
        value={strokeWidth}
        onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
        className="w-24"
      />

      <div className="w-px h-8 bg-gray-300"></div>

      <button
        onClick={clearBoard}
        className="p-2 rounded hover:bg-red-100 text-red-600"
        title="Clear Board"
      >
        <Trash2 size={20} />
      </button>
    </div>
  );
}
