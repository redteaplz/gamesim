import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PaintBucket, PenTool, Trash2, Undo2 } from 'lucide-react';
import { drawSingleStroke, renderStrokesToCanvas } from './drawLogic';
import {
  DRAW_CANVAS_HEIGHT,
  DRAW_CANVAS_WIDTH,
  type DrawStroke,
  type DrawTool,
} from './types';

interface DrawCanvasProps {
  canDraw: boolean;
  strokes: DrawStroke[];
  drawVersion: number;
  currentUserId: string;
  onEmitStroke: (stroke: DrawStroke) => void;
  onUndo: () => void;
  onClear: () => void;
}

const COLORS = [
  '#1c1917',
  '#64748b',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#92400e',
  '#fda4af',
];

const BRUSH_SIZES = [4, 8, 16, 28];

export const DrawCanvas: React.FC<DrawCanvasProps> = ({
  canDraw,
  strokes,
  drawVersion,
  currentUserId,
  onEmitStroke,
  onUndo,
  onClear,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<DrawTool>('pen');
  const [color, setColor] = useState('#1c1917');
  const [size, setSize] = useState(8);

  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const lastFlushLenRef = useRef(0);
  const chunkIndexRef = useRef(0);
  const lastRenderedVersionRef = useRef<number>(-1);
  const renderedStrokeCountRef = useRef(0);
  const localHistoryRef = useRef<DrawStroke[]>([]);

  // Reset & render strokes whenever drawVersion changes or new strokes arrive
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sorted = [...strokes].sort((a, b) => a.seq - b.seq);
    const shouldFullRedraw =
      drawVersion !== lastRenderedVersionRef.current ||
      sorted.length < renderedStrokeCountRef.current ||
      isDrawingRef.current;

    if (shouldFullRedraw) {
      const merged =
        activeStrokeRef.current && isDrawingRef.current
          ? [
              ...sorted.filter(
                (s) =>
                  s.id !== activeStrokeRef.current!.id &&
                  s.groupId !== activeStrokeRef.current!.id
              ),
              activeStrokeRef.current,
            ]
          : sorted;
      renderStrokesToCanvas(ctx, merged);
      lastRenderedVersionRef.current = drawVersion;
      renderedStrokeCountRef.current = sorted.length;
      localHistoryRef.current = sorted;
      return;
    }

    // Fast path: draw only newly added / updated trailing stroke(s)
    const startIdx = Math.max(0, renderedStrokeCountRef.current - 1);
    for (let i = startIdx; i < sorted.length; i += 1) {
      const s = sorted[i];
      const prev = localHistoryRef.current[i];
      if (!prev || prev.id !== s.id || prev.points.length !== s.points.length) {
        drawSingleStroke(ctx, s);
      }
    }
    renderedStrokeCountRef.current = sorted.length;
    localHistoryRef.current = sorted;
  }, [strokes, drawVersion]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * DRAW_CANVAS_WIDTH;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * DRAW_CANVAS_HEIGHT;
    return [
      Math.max(0, Math.min(DRAW_CANVAS_WIDTH, Math.round(x))),
      Math.max(0, Math.min(DRAW_CANVAS_HEIGHT, Math.round(y))),
    ];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const [x, y] = getCanvasPoint(e);
    const now = Date.now();
    const strokeId = `s_${now}_${Math.random().toString(36).slice(2, 6)}`;

    if (tool === 'fill') {
      const fillStroke: DrawStroke = {
        id: strokeId,
        tool: 'fill',
        color,
        size,
        points: [x, y],
        seq: now,
        uid: currentUserId,
      };
      drawSingleStroke(ctx, fillStroke);
      onEmitStroke(fillStroke);
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const stroke: DrawStroke = {
      id: strokeId,
      groupId: strokeId,
      tool,
      color: tool === 'eraser' ? '#ffffff' : color,
      size: tool === 'eraser' ? Math.max(14, size * 1.6) : size,
      points: [x, y],
      seq: now,
      uid: currentUserId,
    };
    activeStrokeRef.current = stroke;
    lastFlushLenRef.current = 0;
    chunkIndexRef.current = 0;
    drawSingleStroke(ctx, stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || !isDrawingRef.current || !activeStrokeRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const [x, y] = getCanvasPoint(e);
    const pts = activeStrokeRef.current.points;
    const lx = pts[pts.length - 2];
    const ly = pts[pts.length - 1];
    if (Math.hypot(x - lx, y - ly) < 4) return;

    pts.push(x, y);
    // Draw incremental segment immediately for zero-lag local feedback
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = activeStrokeRef.current.tool === 'eraser' ? '#ffffff' : activeStrokeRef.current.color;
    ctx.lineWidth = Math.max(2, activeStrokeRef.current.size);
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();

    // Stream incremental overlapping chunks (12 new points = 24 numbers) instead of resending entire stroke
    if (pts.length - lastFlushLenRef.current >= 24) {
      const startOffset = Math.max(0, lastFlushLenRef.current - 2);
      const chunkPoints = pts.slice(startOffset);
      const cIdx = chunkIndexRef.current;
      chunkIndexRef.current += 1;
      lastFlushLenRef.current = pts.length;
      onEmitStroke({
        id: `${activeStrokeRef.current.id}_${cIdx}`,
        groupId: activeStrokeRef.current.id,
        tool: activeStrokeRef.current.tool,
        color: activeStrokeRef.current.color,
        size: activeStrokeRef.current.size,
        points: chunkPoints,
        seq: activeStrokeRef.current.seq + cIdx,
        uid: activeStrokeRef.current.uid,
      });
    }
  };

  const finishStroke = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    if (e && canvasRef.current?.hasPointerCapture(e.pointerId)) {
      canvasRef.current.releasePointerCapture(e.pointerId);
    }
    const base = activeStrokeRef.current;
    const pts = base.points;
    if (chunkIndexRef.current === 0) {
      // Short stroke: emit in a single message
      onEmitStroke({
        ...base,
        groupId: base.id,
        points: [...pts],
      });
    } else if (pts.length > lastFlushLenRef.current) {
      const startOffset = Math.max(0, lastFlushLenRef.current - 2);
      const chunkPoints = pts.slice(startOffset);
      const cIdx = chunkIndexRef.current;
      onEmitStroke({
        id: `${base.id}_${cIdx}`,
        groupId: base.id,
        tool: base.tool,
        color: base.color,
        size: base.size,
        points: chunkPoints,
        seq: base.seq + cIdx,
        uid: base.uid,
      });
    }
    activeStrokeRef.current = null;
    lastFlushLenRef.current = 0;
    chunkIndexRef.current = 0;
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="relative overflow-hidden rounded-2xl border-2 border-stone-200 bg-white shadow-inner">
        <canvas
          ref={canvasRef}
          width={DRAW_CANVAS_WIDTH}
          height={DRAW_CANVAS_HEIGHT}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={finishStroke}
          style={{ touchAction: 'none' }}
          className={`block aspect-[800/520] w-full bg-white ${
            canDraw ? 'cursor-crosshair' : 'cursor-default'
          }`}
        />
      </div>

      {canDraw && (
        <div className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-stone-50/90 p-2.5 shadow-sm">
          {/* Palette row */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {COLORS.map((hex) => {
                const active = tool !== 'eraser' && color === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`顏色 ${hex}`}
                    onClick={() => {
                      setColor(hex);
                      if (tool === 'eraser') setTool('pen');
                    }}
                    className={`h-6 w-6 cursor-pointer rounded-full border transition hover:scale-110 ${
                      active
                        ? 'scale-110 border-stone-900 ring-2 ring-amber-400 ring-offset-1'
                        : hex === '#ffffff'
                          ? 'border-stone-300'
                          : 'border-black/10'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>

            {/* Brush sizes */}
            <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-1.5 py-1">
              {BRUSH_SIZES.map((s) => {
                const active = size === s;
                return (
                  <button
                    key={s}
                    type="button"
                    aria-label={`筆刷粗細 ${s}`}
                    onClick={() => setSize(s)}
                    className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg transition ${
                      active ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <span
                      className="rounded-full"
                      style={{
                        width: Math.max(4, Math.min(14, s / 1.8)),
                        height: Math.max(4, Math.min(14, s / 1.8)),
                        backgroundColor: active ? '#fff' : '#1c1917',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tools row */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'pen', label: '畫筆', icon: PenTool },
                  { id: 'eraser', label: '橡皮擦', icon: Eraser },
                  { id: 'fill', label: '油漆桶', icon: PaintBucket },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTool(item.id)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition ${
                      active
                        ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-amber-300 hover:bg-amber-50'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onUndo}
                disabled={strokes.length === 0}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-stone-700 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>復原</span>
              </button>
              <button
                type="button"
                onClick={onClear}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>清空</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
