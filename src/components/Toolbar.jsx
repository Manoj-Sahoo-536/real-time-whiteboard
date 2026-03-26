import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import { Eraser, Type, Trash2, Undo2, Download, PaintBucket, Users, MousePointer2, PenTool, Minus, Shapes, Hand, ChevronDown } from 'lucide-react';

export default function Toolbar() {
  const {
    tool, setTool,
    penStyle, setPenStyle,
    lineStyle, setLineStyle,
    shapeType, setShapeType, shapeStyle, setShapeStyle,
    eraserMode, setEraserMode,
    textFont, setTextFont,
    canvasColor, setCanvasColor,
    color, setColor, strokeWidth, setStrokeWidth,
    clearBoard, undo, fillEnabled, setFillEnabled, userCount, roomId
  } = useStore();

  const [colorOptions, setColorOptions] = useState(['#ffffff', '#22d3ee']);
  const [openDropdown, setOpenDropdown] = useState(null);
  const toolbarRef = useRef(null);

  const tools = [
    { id: 'pan',       icon: <Hand size={18} />, label: 'Move Canvas (M)' },
    { id: 'select',    icon: <MousePointer2 size={18} />, label: 'Select (V)' },
  ];

  const penStyleOptions = [
    { value: 'pen', label: 'Pen' },
    { value: 'marker', label: 'Mark' },
    { value: 'highlighter', label: 'High' },
  ];

  const lineStyleOptions = [
    { value: 'Line', label: 'Line' },
    { value: 'dashed', label: 'Dash' },
    { value: 'dotted', label: 'Dot' },
    { value: 'arrow', label: 'Arrow' },
  ];

  const shapeOptions = [
    { value: 'rectangle:solid', label: 'Rect' },
    { value: 'rectangle:dashed', label: 'Rect Dash' },
    { value: 'circle:solid', label: 'Circle' },
    { value: 'circle:dashed', label: 'Circ Dash' },
  ];

  const eraserOptions = [
    { value: 'stroke', label: 'Stroke' },
    { value: 'element', label: 'Element' },
  ];

  const textFontOptions = [
    { value: 'Arial', label: 'Arial' },
    { value: 'Times New Roman', label: 'Times' },
    { value: 'Playfair Display', label: 'Playfair' },
    { value: 'Roboto', label: 'Roboto' },
    { value: 'Courier New', label: 'Courier' },
    { value: 'Verdana', label: 'Verdana' },
    { value: 'Georgia', label: 'Georgia' },
    { value: 'JetBrains Mono', label: 'JB Mono' },
  ];

  const strokeWidthOptions = Array.from({ length: 50 }, (_, index) => ({ value: index + 1, label: `${index + 1}px` }));

  useEffect(() => {
    const handleOutside = (event) => {
      if (!toolbarRef.current?.contains(event.target)) {
        setOpenDropdown(null);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleColorOptionChange = (index, nextColor) => {
    setColorOptions((prev) => {
      const updated = [...prev];
      updated[index] = nextColor;
      return updated;
    });

    if (color === colorOptions[index]) {
      setColor(nextColor);
    }
  };

  const handleDownload = () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `whiteboard-${roomId?.slice(0, 8) || 'board'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const Divider = () => <div className="w-px h-8 bg-white/55 mx-1" />;

  const CustomDropdown = ({ id, value, options, onChange, onActivate, title, triggerClassName, menuClassName = 'w-16' }) => {
    const selected = options.find((option) => option.value === value);

    return (
      <div className="relative">
        <button
          type="button"
          title={title}
          onClick={() => {
            onActivate?.();
            setOpenDropdown((prev) => (prev === id ? null : id));
          }}
          className={`${triggerClassName} flex items-center justify-between gap-1`}
        >
          <span className="truncate">{selected?.label ?? String(value)}</span>
          <ChevronDown size={12} className={`shrink-0 transition-transform ${openDropdown === id ? 'rotate-180' : ''}`} />
        </button>

        {openDropdown === id && (
          <div className={`absolute top-full mt-1 left-0 ${menuClassName} rounded-xl border border-white/35 bg-[#0b1220]/95 backdrop-blur-xl shadow-2xl shadow-black/40 z-40 p-1`}>
            {options.map((option) => {
              const isActive = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpenDropdown(null);
                  }}
                  className={`w-full text-left text-xs px-2 py-1.5 rounded-md transition-all ${
                    isActive ? 'bg-blue-600/80 text-white' : 'text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={toolbarRef} className="absolute top-4 left-1/2 -translate-x-1/2 bg-gradient-to-br from-white/35 to-white/20 backdrop-blur-2xl rounded-2xl shadow-2xl shadow-black/15 border border-white/50 px-3 py-2 flex items-center gap-1 z-10 select-none">
      {/* Tools */}
      <div className="flex gap-1">
        {tools.map((t) => (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            title={t.label}
            className={`p-2 rounded-lg transition-all duration-200 hover:-translate-y-0.5 border ${
              tool === t.id
                ? 'bg-blue-600/90 border-blue-400 text-white shadow-lg shadow-blue-500/30 ring-1 ring-white/60'
                : 'text-gray-800 bg-white/30 border-white/55 hover:bg-white/55'
            }`}
          >
            {t.icon}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setTool('pencil')}
          className={`p-2 rounded-lg transition-all duration-200 hover:-translate-y-0.5 border ${tool === 'pencil' ? 'bg-blue-600/90 border-blue-400 text-white shadow-lg shadow-blue-500/30 ring-1 ring-white/60' : 'text-gray-800 bg-white/30 border-white/55 hover:bg-white/55'}`}
          title="Pen"
        >
          <PenTool size={14} />
        </button>
        <CustomDropdown
          id="pen-style"
          value={penStyle}
          options={penStyleOptions}
          onActivate={() => setTool('pencil')}
          onChange={(nextValue) => {
            setPenStyle(nextValue);
            setTool('pencil');
          }}
          title="Pen style"
          triggerClassName={`h-8 w-14 text-xs font-medium border rounded-md px-1 bg-white/45 backdrop-blur-sm transition-all ${
            tool === 'pencil' ? 'border-blue-500 text-blue-700' : 'border-white/60 text-gray-700'
          }`}
        />
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setTool('eraser')}
          className={`p-2 rounded-lg transition-all duration-200 hover:-translate-y-0.5 border ${tool === 'eraser' ? 'bg-blue-600/90 border-blue-400 text-white shadow-lg shadow-blue-500/30 ring-1 ring-white/60' : 'text-gray-800 bg-white/30 border-white/55 hover:bg-white/55'}`}
          title="Eraser"
        >
          <Eraser size={14} />
        </button>
        <CustomDropdown
          id="eraser-mode"
          value={eraserMode}
          options={eraserOptions}
          onActivate={() => setTool('eraser')}
          onChange={(nextValue) => {
            setEraserMode(nextValue);
            setTool('eraser');
          }}
          title="Eraser mode"
          triggerClassName={`h-8 w-14 text-xs font-medium border rounded-md px-1 bg-white/45 backdrop-blur-sm transition-all ${
            tool === 'eraser' ? 'border-blue-500 text-blue-700' : 'border-white/60 text-gray-700'
          }`}
        />
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setTool('line')}
          className={`p-2 rounded-lg transition-all duration-200 hover:-translate-y-0.5 border ${tool === 'line' ? 'bg-blue-600/90 border-blue-400 text-white shadow-lg shadow-blue-500/30 ring-1 ring-white/60' : 'text-gray-800 bg-white/30 border-white/55 hover:bg-white/55'}`}
          title="Line"
        >
          <Minus size={14} />
        </button>
        <CustomDropdown
          id="line-style"
          value={lineStyle}
          options={lineStyleOptions}
          onActivate={() => setTool('line')}
          onChange={(nextValue) => {
            setLineStyle(nextValue);
            setTool('line');
          }}
          title="Line style"
          triggerClassName={`h-8 w-14 text-xs font-medium border rounded-md px-1 bg-white/45 backdrop-blur-sm transition-all ${
            tool === 'line' ? 'border-blue-500 text-blue-700' : 'border-white/60 text-gray-700'
          }`}
        />
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setTool(shapeType)}
          className={`p-2 rounded-lg transition-all duration-200 hover:-translate-y-0.5 border ${tool === 'rectangle' || tool === 'circle' ? 'bg-blue-600/90 border-blue-400 text-white shadow-lg shadow-blue-500/30 ring-1 ring-white/60' : 'text-gray-800 bg-white/30 border-white/55 hover:bg-white/55'}`}
          title="Shape"
        >
          <Shapes size={14} />
        </button>
        <CustomDropdown
          id="shape-style"
          value={`${shapeType}:${shapeStyle}`}
          options={shapeOptions}
          onActivate={() => setTool(shapeType)}
          onChange={(nextValue) => {
            const [nextShapeType, nextShapeStyle] = nextValue.split(':');
            setShapeType(nextShapeType);
            setShapeStyle(nextShapeStyle);
            setTool(nextShapeType);
          }}
          title="Shape option"
          triggerClassName={`h-8 w-14 text-xs font-medium border rounded-md px-1 bg-white/45 backdrop-blur-sm transition-all ${
            tool === 'rectangle' || tool === 'circle' ? 'border-blue-500 text-blue-700' : 'border-white/60 text-gray-700'
          }`}
          menuClassName="w-20"
        />
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setTool('text')}
          className={`p-2 rounded-lg transition-all duration-200 hover:-translate-y-0.5 border ${tool === 'text' ? 'bg-blue-600/90 border-blue-400 text-white shadow-lg shadow-blue-500/30 ring-1 ring-white/60' : 'text-gray-800 bg-white/30 border-white/55 hover:bg-white/55'}`}
          title="Text"
        >
          <Type size={14} />
        </button>
        <CustomDropdown
          id="text-font"
          value={textFont}
          options={textFontOptions}
          onActivate={() => setTool('text')}
          onChange={(nextValue) => {
            setTextFont(nextValue);
            setTool('text');
          }}
          title="Text font"
          triggerClassName={`h-8 w-14 text-xs font-medium border rounded-md px-1 bg-white/45 backdrop-blur-sm transition-all ${
            tool === 'text' ? 'border-blue-500 text-blue-700' : 'border-white/60 text-gray-700'
          }`}
          menuClassName="w-20"
        />
      </div>

      <Divider />

      {/* Fill toggle (only for shapes) */}
      <button
        onClick={() => setFillEnabled(!fillEnabled)}
        title={fillEnabled ? 'Fill: On' : 'Fill: Off'}
        className={`p-2 rounded-lg transition-all duration-200 hover:-translate-y-0.5 border ${
          fillEnabled ? 'bg-blue-600/90 border-blue-400 text-white shadow-lg shadow-blue-500/30 ring-1 ring-white/60' : 'text-gray-800 bg-white/30 border-white/55 hover:bg-white/55'
        }`}
      >
        <PaintBucket size={18} />
      </button>

      <Divider />

      {/* Colors (2 customizable options) */}
      <div className="flex items-center gap-2">
        {colorOptions.map((option, index) => (
          <div key={index} className="flex items-center gap-1">
            <button
              onClick={() => setColor(option)}
              title={`Color ${index + 1}`}
              className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-105 ${
                color === option ? 'border-blue-500 scale-105' : 'border-white/70'
              }`}
              style={{ backgroundColor: option }}
            />
            <input
              type="color"
              value={option}
              onChange={(e) => handleColorOptionChange(index, e.target.value)}
              title={`Customize color ${index + 1}`}
              className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer hover:scale-105 transition-transform"
            />
          </div>
        ))}
      </div>

      {/* Canvas color */}
      <div className="flex items-center gap-1">
        <span className="text-[10px] text-gray-500">BG</span>
        <input
          type="color"
          value={canvasColor}
          onChange={(e) => setCanvasColor(e.target.value)}
          title="Canvas color"
          className="w-6 h-6 p-0 border border-white/55 rounded bg-white/20 cursor-pointer hover:scale-105 transition-transform"
        />
      </div>

      <Divider />

      {/* Stroke width */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setStrokeWidth(Math.max(1, strokeWidth - 1))}
          title="Decrease stroke width"
          className="w-8 h-8 rounded-lg text-base leading-none font-semibold text-gray-800 bg-white/30 border border-white/55 hover:bg-white/55 hover:-translate-y-0.5 transition-all duration-200"
        >
          -
        </button>
        <CustomDropdown
          id="stroke-width"
          value={strokeWidth}
          options={strokeWidthOptions}
          onChange={(nextValue) => setStrokeWidth(nextValue)}
          title="Stroke width"
          triggerClassName="h-7 w-12 text-xs font-medium text-gray-800 border border-white/60 rounded-md px-1 bg-white/45 backdrop-blur-sm"
          menuClassName="w-16"
        />
        <button
          onClick={() => setStrokeWidth(Math.min(50, strokeWidth + 1))}
          title="Increase stroke width"
          className="w-8 h-8 rounded-lg text-base leading-none font-semibold text-gray-800 bg-white/30 border border-white/55 hover:bg-white/55 hover:-translate-y-0.5 transition-all duration-200"
        >
          +
        </button>
      </div>

      <Divider />

      {/* Actions */}
      <button onClick={undo} title="Undo (Ctrl+Z)" className="p-2 rounded-lg text-gray-800 bg-white/30 border border-white/55 hover:bg-white/55 hover:-translate-y-0.5 transition-all duration-200">
        <Undo2 size={18} />
      </button>
      <button onClick={handleDownload} title="Download as PNG" className="p-2 rounded-lg text-gray-800 bg-white/30 border border-white/55 hover:bg-white/55 hover:-translate-y-0.5 transition-all duration-200">
        <Download size={18} />
      </button>
      <button onClick={clearBoard} title="Clear board" className="p-2 rounded-lg text-red-600 bg-white/30 border border-white/55 hover:bg-red-50/80 hover:-translate-y-0.5 transition-all duration-200">
        <Trash2 size={18} />
      </button>

      <Divider />

      {/* User count */}
      <div className="flex items-center gap-1 text-xs text-gray-500 px-1" title="Users in room">
        <Users size={14} className="text-green-500" />
        <span className="font-medium">{userCount}</span>
      </div>
    </div>
  );
}
