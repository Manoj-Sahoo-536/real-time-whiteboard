import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import { v4 as uuidv4 } from 'uuid';

export default function Whiteboard() {
  const canvasRef = useRef(null);
  const contextRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPath, setCurrentPath] = useState([]);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });

  const { elements, tool, color, strokeWidth, addElement, socket, roomId, cursors } = useStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    const context = canvas.getContext('2d');
    context.lineCap = 'round';
    context.lineJoin = 'round';
    contextRef.current = context;

    const handleResize = () => {
      // Save current image data
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      // Restore image data
      context.putImageData(imageData, 0, 0);
      redrawCanvas();
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    redrawCanvas();
  }, [elements]);

  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);

    elements.forEach(element => drawElement(context, element));
    
    // Draw current path if drawing freehand
    if (isDrawing && (tool === 'pencil' || tool === 'eraser')) {
      drawElement(context, {
        type: tool,
        points: currentPath,
        color: tool === 'eraser' ? '#ffffff' : color,
        strokeWidth
      });
    }
  };

  const drawElement = (context, element) => {
    context.beginPath();
    context.strokeStyle = element.color;
    context.lineWidth = element.strokeWidth;

    if (element.type === 'pencil' || element.type === 'eraser') {
      if (!element.points || element.points.length === 0) return;
      context.moveTo(element.points[0].x, element.points[0].y);
      for (let i = 1; i < element.points.length; i++) {
        context.lineTo(element.points[i].x, element.points[i].y);
      }
      context.stroke();
    } else if (element.type === 'rectangle') {
      context.rect(element.x, element.y, element.width, element.height);
      context.stroke();
    } else if (element.type === 'circle') {
      context.arc(element.x, element.y, element.radius, 0, 2 * Math.PI);
      context.stroke();
    } else if (element.type === 'text') {
      context.font = `${element.strokeWidth * 5}px Arial`;
      context.fillStyle = element.color;
      context.fillText(element.text, element.x, element.y);
    }
  };

  const startDrawing = ({ nativeEvent }) => {
    const { offsetX, offsetY } = nativeEvent;
    
    if (tool === 'text') {
      const text = prompt('Enter text:');
      if (text) {
        const newElement = {
          id: uuidv4(),
          type: 'text',
          x: offsetX,
          y: offsetY,
          text,
          color,
          strokeWidth
        };
        addElement(newElement);
      }
      return;
    }

    setIsDrawing(true);
    setStartPos({ x: offsetX, y: offsetY });

    if (tool === 'pencil' || tool === 'eraser') {
      setCurrentPath([{ x: offsetX, y: offsetY }]);
    }
  };

  const draw = ({ nativeEvent }) => {
    const { offsetX, offsetY } = nativeEvent;
    
    // Emit cursor move
    if (roomId) {
      socket.emit('cursor-move', { roomId, cursor: { x: offsetX, y: offsetY } });
    }

    if (!isDrawing) return;

    if (tool === 'pencil' || tool === 'eraser') {
      setCurrentPath(prev => [...prev, { x: offsetX, y: offsetY }]);
      redrawCanvas();
    } else {
      // For shapes, we just redraw the canvas and draw the temporary shape on top
      redrawCanvas();
      const context = contextRef.current;
      context.beginPath();
      context.strokeStyle = color;
      context.lineWidth = strokeWidth;

      if (tool === 'rectangle') {
        context.rect(startPos.x, startPos.y, offsetX - startPos.x, offsetY - startPos.y);
      } else if (tool === 'circle') {
        const radius = Math.sqrt(Math.pow(offsetX - startPos.x, 2) + Math.pow(offsetY - startPos.y, 2));
        context.arc(startPos.x, startPos.y, radius, 0, 2 * Math.PI);
      }
      context.stroke();
    }
  };

  const finishDrawing = ({ nativeEvent }) => {
    if (!isDrawing) return;
    const { offsetX, offsetY } = nativeEvent;
    setIsDrawing(false);

    let newElement = null;

    if (tool === 'pencil' || tool === 'eraser') {
      newElement = {
        id: uuidv4(),
        type: tool,
        points: currentPath,
        color: tool === 'eraser' ? '#ffffff' : color,
        strokeWidth
      };
      setCurrentPath([]);
    } else if (tool === 'rectangle') {
      newElement = {
        id: uuidv4(),
        type: 'rectangle',
        x: startPos.x,
        y: startPos.y,
        width: offsetX - startPos.x,
        height: offsetY - startPos.y,
        color,
        strokeWidth
      };
    } else if (tool === 'circle') {
      const radius = Math.sqrt(Math.pow(offsetX - startPos.x, 2) + Math.pow(offsetY - startPos.y, 2));
      newElement = {
        id: uuidv4(),
        type: 'circle',
        x: startPos.x,
        y: startPos.y,
        radius,
        color,
        strokeWidth
      };
    }

    if (newElement) {
      addElement(newElement);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-gray-50">
      <canvas
        ref={canvasRef}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={finishDrawing}
        onMouseLeave={finishDrawing}
        className="touch-none"
      />
      
      {/* Render other users' cursors */}
      {Object.entries(cursors).map(([userId, cursor]) => {
        if (!cursor) return null;
        return (
          <div
            key={userId}
            className="absolute pointer-events-none transition-all duration-75 ease-linear"
            style={{
              left: cursor.x,
              top: cursor.y,
              transform: 'translate(-50%, -50%)'
            }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M5.65376 21.2087L2.91157 2.46654C2.71691 1.13637 4.04708 -0.193802 5.37725 0.000858641L24.1194 2.74305C25.5683 2.95511 26.0463 4.79375 24.9663 5.87375L18.4237 12.4164L23.4164 17.4091C24.1974 18.1901 24.1974 19.4565 23.4164 20.2375L20.2375 23.4164C19.4565 24.1974 18.1901 24.1974 17.4091 23.4164L12.4164 18.4237L5.87375 24.9663C4.79375 26.0463 2.95511 25.5683 2.74305 24.1194L5.65376 21.2087Z" fill={cursor.color || '#000'} stroke="white" strokeWidth="2"/>
            </svg>
          </div>
        );
      })}
    </div>
  );
}
