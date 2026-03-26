import React, { useEffect, useRef, useCallback, useState } from 'react';
import { useStore } from '../store/useStore';
import { v4 as uuidv4 } from 'uuid';

export default function Whiteboard() {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const currentPathRef = useRef([]);
  const startPosRef = useRef({ x: 0, y: 0 });
  const viewportRef = useRef({ scale: 1, offsetX: 0, offsetY: 0 });
  const panStartOffsetRef = useRef({ offsetX: 0, offsetY: 0 });
  const selectedElementIdRef = useRef(null);
  const moveStartSnapshotRef = useRef(null);
  const movedDuringDragRef = useRef(false);
  const textEditorRef = useRef(null);
  const committedTextDraftRef = useRef(null);
  const [textEditor, setTextEditor] = useState(null);

  const {
    elements,
    tool,
    penStyle,
    lineStyle,
    shapeStyle,
    eraserMode,
    textFont,
    zoomLevel,
    setZoomLevel,
    canvasColor,
    color,
    strokeWidth,
    fillEnabled,
    addElement,
    socket,
    roomId,
    cursors,
    undo,
    setTool,
    setElements,
    finalizeElementsChange,
  } = useStore();

  const hitTolerance = 8;

  const clampZoom = (value) => {
    const clamped = Math.min(3, Math.max(0.25, value));
    return parseFloat(clamped.toFixed(2));
  };

  const distanceToSegment = (px, py, x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return Math.hypot(px - projX, py - projY);
  };

  const getTextBounds = (textEl) => {
    const fontSize = Math.max(12, textEl.strokeWidth * 5);
    const lines = (textEl.text || '').split('\n');
    const longestLine = lines.reduce((max, line) => Math.max(max, line.length), 0);
    const width = Math.max(fontSize, longestLine * fontSize * 0.6);
    const height = Math.max(fontSize, lines.length * fontSize * 1.2);
    return { x: textEl.x, y: textEl.y - height, width, height };
  };

  const toScreenPos = (worldX, worldY) => {
    const { scale, offsetX, offsetY } = viewportRef.current;
    return {
      x: worldX * scale + offsetX,
      y: worldY * scale + offsetY,
    };
  };

  const startTextEditor = useCallback((worldX, worldY, targetElement = null) => {
    const screen = toScreenPos(worldX, worldY);
    const draftId = uuidv4();
    setTextEditor({
      draftId,
      id: targetElement?.id || null,
      x: worldX,
      y: worldY,
      screenX: screen.x,
      screenY: screen.y,
      text: targetElement?.text || '',
      color: targetElement?.color || color,
      strokeWidth: targetElement?.strokeWidth || strokeWidth,
      fontFamily: targetElement?.fontFamily || textFont,
    });
  }, [color, strokeWidth, textFont]);

  const closeTextEditor = useCallback(() => {
    setTextEditor(null);
  }, []);

  const saveTextEditor = useCallback(() => {
    if (!textEditor) return;

    if (committedTextDraftRef.current === textEditor.draftId) {
      closeTextEditor();
      return;
    }

    const nextText = textEditor.text.trim();
    if (!nextText) {
      closeTextEditor();
      return;
    }

    committedTextDraftRef.current = textEditor.draftId;

    if (textEditor.id) {
      const previousElements = useStore.getState().elements;
      const nextElements = previousElements.map((element) => (
        element.id === textEditor.id
          ? {
            ...element,
            text: nextText,
            color: textEditor.color,
            strokeWidth: textEditor.strokeWidth,
            fontFamily: textEditor.fontFamily,
          }
          : element
      ));
      setElements(nextElements);
      finalizeElementsChange(previousElements);
    } else {
      addElement({
        id: uuidv4(),
        type: 'text',
        x: textEditor.x,
        y: textEditor.y,
        text: nextText,
        color: textEditor.color,
        strokeWidth: textEditor.strokeWidth,
        fontFamily: textEditor.fontFamily,
      });
    }

    closeTextEditor();
  }, [textEditor, closeTextEditor, setElements, finalizeElementsChange, addElement]);

  const isPointOnElement = useCallback((el, x, y) => {
    if (el.type === 'pencil' || el.type === 'eraser') {
      if (!el.points?.length) return false;
      for (let index = 1; index < el.points.length; index += 1) {
        const p1 = el.points[index - 1];
        const p2 = el.points[index];
        if (distanceToSegment(x, y, p1.x, p1.y, p2.x, p2.y) <= (el.strokeWidth || 1) + 3) return true;
      }
      return false;
    }

    if (el.type === 'line') {
      return distanceToSegment(x, y, el.x1, el.y1, el.x2, el.y2) <= (el.strokeWidth || 1) + 3;
    }

    if (el.type === 'rectangle') {
      const left = Math.min(el.x, el.x + el.width);
      const right = Math.max(el.x, el.x + el.width);
      const top = Math.min(el.y, el.y + el.height);
      const bottom = Math.max(el.y, el.y + el.height);
      return x >= left - hitTolerance && x <= right + hitTolerance && y >= top - hitTolerance && y <= bottom + hitTolerance;
    }

    if (el.type === 'circle') {
      const dist = Math.hypot(x - el.x, y - el.y);
      return dist <= el.radius + hitTolerance;
    }

    if (el.type === 'text') {
      const bounds = getTextBounds(el);
      return x >= bounds.x - hitTolerance && x <= bounds.x + bounds.width + hitTolerance
        && y >= bounds.y - hitTolerance && y <= bounds.y + bounds.height + hitTolerance;
    }

    return false;
  }, []);

  const getElementAtPosition = useCallback((x, y) => {
    for (let index = elements.length - 1; index >= 0; index -= 1) {
      const element = elements[index];
      if (isPointOnElement(element, x, y)) return element;
    }
    return null;
  }, [elements, isPointOnElement]);

  const moveElementByDelta = (el, dx, dy) => {
    if (el.type === 'pencil' || el.type === 'eraser') {
      return { ...el, points: el.points.map((point) => ({ x: point.x + dx, y: point.y + dy })) };
    }
    if (el.type === 'line') {
      return { ...el, x1: el.x1 + dx, y1: el.y1 + dy, x2: el.x2 + dx, y2: el.y2 + dy };
    }
    if (el.type === 'rectangle') {
      return { ...el, x: el.x + dx, y: el.y + dy };
    }
    if (el.type === 'circle') {
      return { ...el, x: el.x + dx, y: el.y + dy };
    }
    if (el.type === 'text') {
      return { ...el, x: el.x + dx, y: el.y + dy };
    }
    return el;
  };

  const applyLineStyle = (ctx, style) => {
    if (style === 'dashed') {
      ctx.setLineDash([12, 8]);
    } else if (style === 'dotted') {
      ctx.setLineDash([2, 6]);
    } else {
      ctx.setLineDash([]);
    }
  };

  const withOpacity = (hexColor, opacity) => {
    if (!hexColor?.startsWith('#')) return hexColor;
    const normalized = hexColor.length === 4
      ? `#${hexColor[1]}${hexColor[1]}${hexColor[2]}${hexColor[2]}${hexColor[3]}${hexColor[3]}`
      : hexColor;
    const r = parseInt(normalized.slice(1, 3), 16);
    const g = parseInt(normalized.slice(3, 5), 16);
    const b = parseInt(normalized.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  };

  const applyPenStyle = (ctx, style, baseColor, baseStrokeWidth) => {
    if (style === 'highlighter') {
      ctx.setLineDash([]);
      ctx.strokeStyle = withOpacity(baseColor, 0.3);
      ctx.lineWidth = Math.max(6, baseStrokeWidth + 6);
      return;
    }

    if (style === 'marker') {
      ctx.setLineDash([]);
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = Math.max(2, baseStrokeWidth + 2);
      return;
    }

    ctx.setLineDash([]);
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = baseStrokeWidth;
  };

  const drawArrowHead = (ctx, x1, y1, x2, y2, size = 12) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const leftX = x2 - size * Math.cos(angle - Math.PI / 6);
    const leftY = y2 - size * Math.sin(angle - Math.PI / 6);
    const rightX = x2 - size * Math.cos(angle + Math.PI / 6);
    const rightY = y2 - size * Math.sin(angle + Math.PI / 6);

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(leftX, leftY);
    ctx.moveTo(x2, y2);
    ctx.lineTo(rightX, rightY);
    ctx.stroke();
  };

  const drawElement = useCallback((ctx, el) => {
    ctx.beginPath();
    ctx.strokeStyle = el.color;
    ctx.fillStyle = el.fillColor || 'transparent';
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (el.type === 'pencil' || el.type === 'eraser') {
      if (el.type === 'pencil') {
        applyPenStyle(ctx, el.penStyle || 'pencil', el.color, el.strokeWidth);
      } else {
        ctx.setLineDash([]);
      }
      if (!el.points?.length) return;
      ctx.moveTo(el.points[0].x, el.points[0].y);
      el.points.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (el.type === 'line') {
      const style = el.lineStyle || 'solid';
      applyLineStyle(ctx, style);
      ctx.moveTo(el.x1, el.y1);
      ctx.lineTo(el.x2, el.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (style === 'arrow') {
        drawArrowHead(ctx, el.x1, el.y1, el.x2, el.y2, Math.max(8, el.strokeWidth * 3));
      }
    } else if (el.type === 'rectangle') {
      applyLineStyle(ctx, el.shapeStyle || 'solid');
      ctx.rect(el.x, el.y, el.width, el.height);
      if (el.filled) ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (el.type === 'circle') {
      applyLineStyle(ctx, el.shapeStyle || 'solid');
      ctx.arc(el.x, el.y, el.radius, 0, 2 * Math.PI);
      if (el.filled) ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (el.type === 'text') {
      ctx.setLineDash([]);
      const fontSize = Math.max(12, el.strokeWidth * 5);
      const lineHeight = fontSize * 1.2;
      ctx.font = `${fontSize}px ${el.fontFamily || 'Arial'}`;
      ctx.fillStyle = el.color;
      const lines = (el.text || '').split('\n');
      lines.forEach((line, index) => {
        ctx.fillText(line, el.x, el.y + (index * lineHeight));
      });
    }
  }, []);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { scale, offsetX, offsetY } = viewportRef.current;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = canvasColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    const { elements: els } = useStore.getState();
    els.forEach((el) => {
      if (textEditor?.id && el.id === textEditor.id) return;
      drawElement(ctx, el);
    });

    if (isDrawingRef.current && (tool === 'pencil' || (tool === 'eraser' && eraserMode === 'stroke'))) {
      drawElement(ctx, {
        type: tool,
        points: currentPathRef.current,
        color: tool === 'eraser' ? canvasColor : color,
        penStyle,
        strokeWidth
      });
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, [tool, color, penStyle, strokeWidth, eraserMode, canvasColor, drawElement, textEditor]);

  // Resize handler
  useEffect(() => {
    viewportRef.current.scale = zoomLevel;
    redrawCanvas();
  }, [zoomLevel, redrawCanvas]);

  useEffect(() => {
    const canvas = canvasRef.current;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      redrawCanvas();
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [redrawCanvas]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); return; }
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const map = { v: 'select', m: 'pan', p: 'pencil', e: 'eraser', r: 'rectangle', c: 'circle', t: 'text', l: 'line' };
      if (map[e.key]) setTool(map[e.key]);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [undo, setTool]);

  useEffect(() => { redrawCanvas(); }, [elements, redrawCanvas]);
  useEffect(() => { redrawCanvas(); }, [textEditor, redrawCanvas]);

  const getScreenPos = (e) => {
    if (e.touches) {
      const rect = canvasRef.current.getBoundingClientRect();
      return { offsetX: e.touches[0].clientX - rect.left, offsetY: e.touches[0].clientY - rect.top };
    }
    return { offsetX: e.nativeEvent.offsetX, offsetY: e.nativeEvent.offsetY };
  };

  const toWorldPos = (screenX, screenY) => {
    const { scale, offsetX, offsetY } = viewportRef.current;
    return {
      x: (screenX - offsetX) / scale,
      y: (screenY - offsetY) / scale,
    };
  };

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    const { scale, offsetX, offsetY } = viewportRef.current;
    const zoomStep = e.deltaY < 0 ? 0.1 : -0.1;
    const nextScale = clampZoom(scale + zoomStep);
    if (nextScale === scale) return;

    const worldX = (screenX - offsetX) / scale;
    const worldY = (screenY - offsetY) / scale;

    viewportRef.current.scale = nextScale;
    viewportRef.current.offsetX = screenX - worldX * nextScale;
    viewportRef.current.offsetY = screenY - worldY * nextScale;

    setZoomLevel(nextScale);
    redrawCanvas();
  }, [setZoomLevel, redrawCanvas]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const wheelListener = (event) => handleWheel(event);
    canvas.addEventListener('wheel', wheelListener, { passive: false });

    return () => {
      canvas.removeEventListener('wheel', wheelListener);
    };
  }, [handleWheel]);

  useEffect(() => {
    if (!textEditorRef.current || !textEditor) return;
    textEditorRef.current.focus();
    textEditorRef.current.setSelectionRange(textEditor.text.length, textEditor.text.length);
  }, [textEditor]);

  useEffect(() => {
    if (!textEditor) return;
    setTextEditor((prev) => {
      if (!prev) return prev;
      const screen = toScreenPos(prev.x, prev.y);
      if (prev.screenX === screen.x && prev.screenY === screen.y) return prev;
      return { ...prev, screenX: screen.x, screenY: screen.y };
    });
  }, [zoomLevel]);

  const startDrawing = (e) => {
    if (textEditor && tool !== 'text') {
      saveTextEditor();
      return;
    }

    if (textEditor && tool === 'text') {
      saveTextEditor();
    }

    const { offsetX, offsetY } = getScreenPos(e);
    const world = toWorldPos(offsetX, offsetY);

    if (tool === 'pan') {
      isDrawingRef.current = true;
      startPosRef.current = { x: offsetX, y: offsetY };
      panStartOffsetRef.current = {
        offsetX: viewportRef.current.offsetX,
        offsetY: viewportRef.current.offsetY,
      };
      return;
    }

    if (tool === 'eraser' && eraserMode === 'element') {
      const selected = getElementAtPosition(world.x, world.y);
      if (!selected) return;
      const previousElements = useStore.getState().elements;
      const nextElements = previousElements.filter((element) => element.id !== selected.id);
      setElements(nextElements);
      finalizeElementsChange(previousElements);
      return;
    }

    if (tool === 'select') {
      const selected = getElementAtPosition(world.x, world.y);
      selectedElementIdRef.current = selected?.id || null;
      if (!selected) return;
      moveStartSnapshotRef.current = elements;
      movedDuringDragRef.current = false;
      isDrawingRef.current = true;
      startPosRef.current = { x: world.x, y: world.y };
      return;
    }

    if (tool === 'text') {
      return;
    }

    isDrawingRef.current = true;
    startPosRef.current = { x: world.x, y: world.y };
    if (tool === 'pencil' || (tool === 'eraser' && eraserMode === 'stroke')) {
      currentPathRef.current = [{ x: world.x, y: world.y }];
    }
  };

  const draw = (e) => {
    const { offsetX, offsetY } = getScreenPos(e);
    const world = toWorldPos(offsetX, offsetY);

    if (socket && roomId) socket.emit('cursor-move', { roomId, cursor: { x: offsetX, y: offsetY } });
    if (!isDrawingRef.current) return;

    if (tool === 'pan') {
      const deltaX = offsetX - startPosRef.current.x;
      const deltaY = offsetY - startPosRef.current.y;
      viewportRef.current.offsetX = panStartOffsetRef.current.offsetX + deltaX;
      viewportRef.current.offsetY = panStartOffsetRef.current.offsetY + deltaY;
      redrawCanvas();
      return;
    }

    if (tool === 'select' && selectedElementIdRef.current) {
      const { x, y } = startPosRef.current;
      const dx = world.x - x;
      const dy = world.y - y;
      if (dx === 0 && dy === 0) return;

      const currentElements = useStore.getState().elements;
      const nextElements = currentElements.map((el) => (
        el.id === selectedElementIdRef.current ? moveElementByDelta(el, dx, dy) : el
      ));

      setElements(nextElements);
      movedDuringDragRef.current = true;
      startPosRef.current = { x: world.x, y: world.y };
      return;
    }

    if (tool === 'pencil' || (tool === 'eraser' && eraserMode === 'stroke')) {
      currentPathRef.current = [...currentPathRef.current, { x: world.x, y: world.y }];
      redrawCanvas();
      return;
    }

    redrawCanvas();
    const ctx = canvasRef.current.getContext('2d');
    const { scale, offsetX: viewportOffsetX, offsetY: viewportOffsetY } = viewportRef.current;
    ctx.setTransform(scale, 0, 0, scale, viewportOffsetX, viewportOffsetY);
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.fillStyle = fillEnabled ? color : 'transparent';
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const { x, y } = startPosRef.current;
    if (tool === 'line') {
      applyLineStyle(ctx, lineStyle);
      ctx.moveTo(x, y);
      ctx.lineTo(world.x, world.y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (lineStyle === 'arrow') {
        drawArrowHead(ctx, x, y, world.x, world.y, Math.max(8, strokeWidth * 3));
      }
    } else if (tool === 'rectangle') {
      applyLineStyle(ctx, shapeStyle);
      ctx.rect(x, y, world.x - x, world.y - y);
      if (fillEnabled) ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (tool === 'circle') {
      applyLineStyle(ctx, shapeStyle);
      const radius = Math.sqrt((world.x - x) ** 2 + (world.y - y) ** 2);
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      if (fillEnabled) ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  const finishDrawing = (e) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (tool === 'pan') return;

    if (tool === 'select') {
      if (selectedElementIdRef.current && moveStartSnapshotRef.current && movedDuringDragRef.current) {
        finalizeElementsChange(moveStartSnapshotRef.current);
      }
      selectedElementIdRef.current = null;
      moveStartSnapshotRef.current = null;
      movedDuringDragRef.current = false;
      return;
    }

    const { offsetX, offsetY } = getScreenPos(e);
    const world = toWorldPos(offsetX, offsetY);

    const { x, y } = startPosRef.current;
    let el = null;

    if (tool === 'pencil' || (tool === 'eraser' && eraserMode === 'stroke')) {
      el = {
        id: uuidv4(),
        type: tool === 'eraser' ? 'eraser' : 'pencil',
        points: currentPathRef.current,
        color: tool === 'eraser' ? canvasColor : color,
        penStyle,
        strokeWidth,
      };
      currentPathRef.current = [];
    } else if (tool === 'line') {
      el = { id: uuidv4(), type: 'line', lineStyle, x1: x, y1: y, x2: world.x, y2: world.y, color, strokeWidth };
    } else if (tool === 'rectangle') {
      el = { id: uuidv4(), type: 'rectangle', shapeStyle, x, y, width: world.x - x, height: world.y - y, color, strokeWidth, filled: fillEnabled, fillColor: fillEnabled ? color : 'transparent' };
    } else if (tool === 'circle') {
      const radius = Math.sqrt((world.x - x) ** 2 + (world.y - y) ** 2);
      el = { id: uuidv4(), type: 'circle', shapeStyle, x, y, radius, color, strokeWidth, filled: fillEnabled, fillColor: fillEnabled ? color : 'transparent' };
    }

    if (el) addElement(el);
    redrawCanvas();
  };

  const handleCanvasClick = (e) => {
    if (tool !== 'text') return;

    const { offsetX, offsetY } = getScreenPos(e);
    const world = toWorldPos(offsetX, offsetY);
    const selected = getElementAtPosition(world.x, world.y);

    if (selected?.type === 'text') {
      startTextEditor(selected.x, selected.y, selected);
    } else {
      startTextEditor(world.x, world.y);
    }
  };

  const cursorStyle = { pan: 'grab', select: 'move', pencil: 'crosshair', eraser: 'cell', text: 'text', line: 'crosshair', rectangle: 'crosshair', circle: 'crosshair' };

  const textEditorFontSize = textEditor ? Math.max(12, textEditor.strokeWidth * 5) : 14;

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        onMouseDown={startDrawing}
        onClick={handleCanvasClick}
        onMouseMove={draw}
        onMouseUp={finishDrawing}
        onMouseLeave={finishDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={finishDrawing}
        className="touch-none"
        style={{ cursor: cursorStyle[tool] || 'crosshair' }}
      />

      {textEditor && (
        <textarea
          ref={textEditorRef}
          value={textEditor.text}
          onChange={(event) => setTextEditor((prev) => (prev ? { ...prev, text: event.target.value } : prev))}
          onBlur={saveTextEditor}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              saveTextEditor();
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              closeTextEditor();
            }
          }}
          className="absolute z-20 min-w-[80px] max-w-[360px] bg-transparent outline-none border border-cyan-400/70 rounded px-1 py-0.5"
          style={{
            left: textEditor.screenX,
            top: textEditor.screenY - textEditorFontSize,
            color: textEditor.color,
            fontFamily: textEditor.fontFamily,
            fontSize: `${textEditorFontSize}px`,
            lineHeight: 1.2,
            resize: 'none',
            overflow: 'hidden',
          }}
          rows={Math.max(1, (textEditor.text.match(/\n/g)?.length || 0) + 1)}
          placeholder="Type text"
        />
      )}

      {Object.entries(cursors).map(([userId, cursor]) => {
        if (!cursor) return null;
        return (
          <div
            key={userId}
            className="absolute pointer-events-none"
            style={{ left: cursor.x, top: cursor.y, transform: 'translate(-2px, -2px)' }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M2 2L2 16L6 12L9 18L11 17L8 11L14 11Z" fill={cursor.color || '#000'} stroke="white" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            <span
              className="absolute left-4 top-0 text-xs px-1.5 py-0.5 rounded-full text-white whitespace-nowrap"
              style={{ backgroundColor: cursor.color || '#000', fontSize: '10px' }}
            >
              {cursor.name || userId.slice(0, 6)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
