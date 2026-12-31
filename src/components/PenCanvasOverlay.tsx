import React, { useEffect, useRef, useState } from 'react';
import type { PenPoint, PenStroke, PenTool } from '../types';
import { dbService } from '../services/db';

export type SPenReadBehavior = 'fade' | 'off' | 'permanent';

interface PenCanvasOverlayProps {
  bookId: string;
  pageKey: string;
  activeTool: PenTool;
  penColor: string;
  penSize: number; // 1 = thin, 2 = medium, 3 = thick
  autoSPen: boolean;
  sPenReadBehavior?: SPenReadBehavior;
  forcePointerAuto?: boolean;
  width: number;
  height: number;
  refreshSignal?: number;
}

export const PenCanvasOverlay: React.FC<PenCanvasOverlayProps> = ({
  bookId,
  pageKey,
  activeTool,
  penColor,
  penSize,
  autoSPen,
  sPenReadBehavior = 'fade',
  forcePointerAuto = false,
  width,
  height,
  refreshSignal = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<PenStroke[]>([]);
  const activeStrokeRef = useRef<PenStroke | null>(null);
  const isDrawingRef = useRef(false);

  // Load strokes for this page
  useEffect(() => {
    let cancelled = false;
    dbService.getStrokes(bookId, pageKey).then((loaded) => {
      if (!cancelled) setStrokes(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, pageKey, refreshSignal]);

  // Redraw all strokes whenever strokes or canvas dimensions change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const all = activeStrokeRef.current
      ? [...strokes, activeStrokeRef.current]
      : strokes;

    for (const stroke of all) {
      drawStroke(ctx, stroke, width, height);
    }
  }, [strokes, width, height]);

  const drawStroke = (
    ctx: CanvasRenderingContext2D,
    stroke: PenStroke,
    w: number,
    h: number
  ) => {
    if (stroke.points.length === 0) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = Math.max(2, stroke.width * w);

    if (stroke.tool === 'highlighter') {
      ctx.globalAlpha = 0.36;
    } else {
      ctx.globalAlpha = 0.95;
    }

    ctx.beginPath();
    const pts = stroke.points;
    ctx.moveTo(pts[0].x * w, pts[0].y * h);

    if (pts.length === 1) {
      ctx.lineTo(pts[0].x * w + 0.1, pts[0].y * h + 0.1);
    } else {
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = ((pts[i].x + pts[i + 1].x) / 2) * w;
        const midY = ((pts[i].y + pts[i + 1].y) / 2) * h;
        ctx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x * w, last.y * h);
    }

    ctx.stroke();
    ctx.restore();
  };

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): PenPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const eraseAtPoint = async (pt: PenPoint) => {
    const threshold = 0.025;
    const toDelete = strokes.filter((s) =>
      s.points.some(
        (p) => Math.hypot(p.x - pt.x, p.y - pt.y) < threshold
      )
    );
    if (toDelete.length === 0) return;

    const deleteIds = new Set(toDelete.map((s) => s.id));
    setStrokes((prev) => prev.filter((s) => !deleteIds.has(s.id)));
    for (const s of toDelete) {
      await dbService.deleteStroke(s.id);
    }
  };

  const shouldHandlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool === 'eraser') return true;
    if (activeTool === 'pen' || activeTool === 'highlighter') return true;
    if (autoSPen && sPenReadBehavior !== 'off' && e.pointerType === 'pen') return true;
    return false;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!shouldHandlePointer(e)) return;

    // Palm rejection: if user is touching with finger while autoSPen is on and activeTool is 'none', ignore finger
    if (activeTool === 'none' && e.pointerType !== 'pen') return;

    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = getNormalizedPoint(e);

    if (activeTool === 'eraser') {
      isDrawingRef.current = true;
      void eraseAtPoint(pt);
      return;
    }

    const toolType: 'highlighter' | 'pen' =
      activeTool === 'highlighter' ? 'highlighter' : activeTool === 'pen' ? 'pen' : 'highlighter';

    const baseWidth =
      toolType === 'highlighter' ? 0.016 * (0.7 + penSize * 0.3) : 0.0028 * (0.7 + penSize * 0.35);

    const newStroke: PenStroke = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      bookId,
      pageKey,
      tool: toolType,
      color: penColor,
      width: baseWidth,
      points: [pt],
      createdAt: Date.now(),
    };

    isDrawingRef.current = true;
    activeStrokeRef.current = newStroke;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && canvas) {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStroke(ctx, newStroke, width, height);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();

    const pt = getNormalizedPoint(e);

    if (activeTool === 'eraser') {
      void eraseAtPoint(pt);
      return;
    }

    const current = activeStrokeRef.current;
    if (!current) return;

    current.points.push(pt);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && canvas) {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (const s of strokes) drawStroke(ctx, s, width, height);
      drawStroke(ctx, current, width, height);
    }
  };

  const finishStroke = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }

    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (finished && finished.points.length > 0) {
      // If user is in Arrow/Read mode with 'fade' behavior: show temporarily, then auto-remove after 1.5s!
      const isTempFade = activeTool === 'none' && sPenReadBehavior === 'fade';
      setStrokes((prev) => [...prev, finished]);
      if (isTempFade) {
        window.setTimeout(() => {
          setStrokes((prev) => prev.filter((s) => s.id !== finished.id));
        }, 1500);
      } else {
        await dbService.saveStroke(finished);
      }
    }
  };

  const isInteractive = activeTool !== 'none';

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishStroke}
      onPointerCancel={finishStroke}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        touchAction: isInteractive || forcePointerAuto ? 'none' : 'pan-y pinch-zoom',
        pointerEvents: isInteractive || forcePointerAuto ? 'auto' : 'none',
      }}
      className={`absolute inset-0 z-10 ${
        activeTool === 'eraser'
          ? 'cursor-cell'
          : isInteractive
            ? 'cursor-crosshair'
            : 'pointer-events-none'
      }`}
    />
  );
};
