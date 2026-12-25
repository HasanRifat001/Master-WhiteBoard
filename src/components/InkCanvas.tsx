import React, { useCallback, useEffect, useRef } from 'react';
import {
  EraserMode,
  InkPoint,
  InkStroke,
  ShapeKind,
  StampPreset,
  ToolMode,
} from '../types';
import {
  ResizeCorner,
  buildStampAsset,
  computeSnapGuides,
  drawAllStrokes,
  drawStroke,
  erasePartialStroke,
  getMultiBounds,
  hitTestResizeHandle,
  hitTestStroke,
  recognizeAutoShape,
  rectIntersectsStroke,
  resizeStamp,
  strokeInPolygon,
  translateStroke,
} from '../lib/inkEngine';
import { uid } from '../lib/db';

interface InkCanvasProps {
  strokes: InkStroke[];
  boardW?: number;
  boardH?: number;
  mode: ToolMode;
  eraserMode?: EraserMode;
  color: string;
  fillColor: string;
  strokeSize: number;
  strokeOpacity?: number;
  roughStyle?: boolean;
  shape: ShapeKind;
  stampPreset?: StampPreset;
  autoShape?: boolean;
  circleGame?: boolean;
  onCircleScore?: (res: { score: number; grade: string }) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  selectedIds?: string[];
  onSelectMany?: (ids: string[]) => void;
  onSelectEmpty?: (clientX: number, clientY: number) => void;
  onChange: (next: InkStroke[]) => void;
  onCommitHistory: (prev: InkStroke[]) => void;
  className?: string;
}

function scoreFreehandCircle(points: InkPoint[]): { score: number; grade: string } | null {
  if (points.length < 18) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let sx = 0, sy = 0;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    sx += x;
    sy += y;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 50 || h < 50) return null;
  const diam = (w + h) / 2;
  const first = points[0];
  const last = points[points.length - 1];
  const gap = Math.hypot(last[0] - first[0], last[1] - first[1]);
  // Must be a closed loop so regular writing/lines don't trigger the game
  if (gap > diam * 0.48) return null;

  const cx = sx / points.length;
  const cy = sy / points.length;
  const radii = points.map(([x, y]) => Math.hypot(x - cx, y - cy));
  const meanR = radii.reduce((a, b) => a + b, 0) / radii.length;
  if (meanR < 22) return null;

  const variance = radii.reduce((acc, r) => acc + (r - meanR) ** 2, 0) / radii.length;
  const cv = Math.sqrt(variance) / meanR; // 0 = perfect circle
  const aspectRatio = Math.min(w, h) / Math.max(w, h); // 1 = perfect

  // Check angular coverage across 12 sectors
  const sectors = new Set<number>();
  for (const [x, y] of points) {
    const a = Math.atan2(y - cy, x - cx) + Math.PI;
    sectors.add(Math.min(11, Math.floor((a / (Math.PI * 2)) * 12)));
  }
  if (sectors.size < 10) return null;

  const radialScore = Math.max(0, 100 - cv * 280);
  const aspectScore = aspectRatio * 100;
  const gapPenalty = Math.min(18, (gap / diam) * 36);
  const raw = radialScore * 0.7 + aspectScore * 0.3 - gapPenalty;
  const score = Math.max(10, Math.min(100, Math.round(raw)));
  const grade =
    score >= 95
      ? 'Legendary! 👑'
      : score >= 88
      ? 'Awesome! 🔥'
      : score >= 75
      ? 'Pretty Round! 👍'
      : 'Keep Practicing!';
  return { score, grade };
}

interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

interface ActivePointerStroke {
  stroke: InkStroke;
  lastPt: InkPoint;
  lastT: number;
}

/**
 * Dual-layer, low-latency, true multi-touch InkCanvas.
 * - Base canvas holds committed strokes (only redrawn on commit/selection/glow tick).
 * - Live overlay canvas uses { desynchronized: true } and tracks concurrent pointers
 *   by pointerId in a Map so multiple fingers/styluses write simultaneously with zero lag.
 * - Uses getCoalescedEvents() for high-refresh stylus/touch fidelity.
 * - Supports Stroke Eraser, Area/Box-Select Eraser, and corner-handle resizing for images/stamps.
 */
export const InkCanvas: React.FC<InkCanvasProps> = ({
  strokes,
  boardW = 1000,
  boardH = 700,
  mode,
  eraserMode = 'stroke',
  color,
  fillColor,
  strokeSize,
  strokeOpacity = 1,
  roughStyle = false,
  shape,
  stampPreset = 'star',
  autoShape = true,
  circleGame = false,
  onCircleScore,
  selectedId,
  onSelect,
  selectedIds = [],
  onSelectMany,
  onSelectEmpty,
  onChange,
  onCommitHistory,
  className = '',
}) => {
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const liveRef = useRef<HTMLCanvasElement | null>(null);
  const baseCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const liveCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const hasGlowRef = useRef(false);
  const skipNextBaseRef = useRef<InkStroke[] | null>(null);
  const pendingChangeRef = useRef<InkStroke[] | null>(null);
  const changeRafRef = useRef<number | null>(null);

  const strokesRef = useRef<InkStroke[]>(strokes);
  const selectedIdsRef = useRef<string[]>(selectedIds);
  const activeMapRef = useRef<Map<number, ActivePointerStroke>>(new Map());
  const draggingRef = useRef<{
    pointerId: number;
    id: string;
    startPt: InkPoint;
    orig: InkStroke;
    pushed: boolean;
    resizeCorner?: ResizeCorner;
  } | null>(null);
  const multiDragRef = useRef<{
    pointerId: number;
    startPt: InkPoint;
    origMap: Map<string, InkStroke>;
    pushed: boolean;
  } | null>(null);
  const lassoPtsRef = useRef<{
    pointerId: number;
    pts: InkPoint[];
  } | null>(null);
  const eraserCursorRef = useRef<InkPoint | null>(null);
  const eraseBoxRef = useRef<{
    pointerId: number;
    start: InkPoint;
    end: InkPoint;
  } | null>(null);
  const selectBoxRef = useRef<{
    pointerId: number;
    start: InkPoint;
    end: InkPoint;
    clientStart: { x: number; y: number };
    hadSelection: boolean;
  } | null>(null);
  const snapGuideRef = useRef<{ x: number | null; y: number | null }>({ x: null, y: null });
  const erasingRef = useRef(false);
  const laserTrailRef = useRef<Map<number, LaserPoint[]>>(new Map());
  const activePenIdsRef = useRef<Set<number>>(new Set());
  const rafRef = useRef<number | null>(null);
  const liveRafRef = useRef<number | null>(null);

  strokesRef.current = strokes;
  selectedIdsRef.current = selectedIds;
  const pixelEraserRadius = Math.max(12, strokeSize * 4);
  const hasGlow = strokes.some((s) => s.glow);
  hasGlowRef.current = hasGlow;

  const getBaseCtx = () => {
    const cv = baseRef.current;
    if (!cv) return null;
    if (!baseCtxRef.current || baseCtxRef.current.canvas !== cv) {
      baseCtxRef.current = cv.getContext('2d');
    }
    return baseCtxRef.current;
  };

  const getLiveCtx = () => {
    const cv = liveRef.current;
    if (!cv) return null;
    if (!liveCtxRef.current || liveCtxRef.current.canvas !== cv) {
      liveCtxRef.current =
        cv.getContext('2d', { desynchronized: true, alpha: true }) ||
        cv.getContext('2d');
    }
    return liveCtxRef.current;
  };

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const scheduleChange = (next: InkStroke[]) => {
    strokesRef.current = next;
    pendingChangeRef.current = next;
    if (changeRafRef.current === null) {
      changeRafRef.current = requestAnimationFrame(() => {
        changeRafRef.current = null;
        const payload = pendingChangeRef.current;
        pendingChangeRef.current = null;
        if (payload) onChangeRef.current(payload);
      });
    }
  };

  const flushChange = () => {
    if (changeRafRef.current !== null) {
      cancelAnimationFrame(changeRafRef.current);
      changeRafRef.current = null;
    }
    const payload = pendingChangeRef.current;
    pendingChangeRef.current = null;
    if (payload) onChangeRef.current(payload);
  };

  const renderBase = useCallback(
    (nowTs?: number) => {
      const cv = baseRef.current;
      const ctx = getBaseCtx();
      if (!cv || !ctx) return;

      const scaleX = cv.width / boardW;
      const scaleY = cv.height / boardH;
      const now = nowTs ?? performance.now();
      const glowPulse = (Math.sin(now * 0.005) + 1) / 2;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      drawAllStrokes(
        ctx,
        strokesRef.current,
        boardW,
        boardH,
        selectedId,
        () => renderBase(),
        glowPulse
      );
    },
    [boardW, boardH, selectedId]
  );

  const renderLive = useCallback(
    (nowTs?: number) => {
      const cv = liveRef.current;
      const ctx = getLiveCtx();
      if (!cv || !ctx) return;

      const scaleX = cv.width / boardW;
      const scaleY = cv.height / boardH;
      const now = nowTs ?? performance.now();
      const glowPulse = (Math.sin(now * 0.005) + 1) / 2;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // Draw all concurrent active multi-touch strokes
      activeMapRef.current.forEach(({ stroke }) => {
        drawStroke(ctx, stroke, boardW, boardH, undefined, glowPulse);
      });

      // Draw area-eraser selection rectangle
      if (eraseBoxRef.current) {
        const { start, end } = eraseBoxRef.current;
        const x = Math.min(start[0], end[0]);
        const y = Math.min(start[1], end[1]);
        const w = Math.abs(end[0] - start[0]);
        const h = Math.abs(end[1] - start[1]);
        ctx.save();
        ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
      }

      // Draw drag-box selection marquee in Select mode
      if (mode === 'select' && selectBoxRef.current) {
        const { start, end } = selectBoxRef.current;
        const x = Math.min(start[0], end[0]);
        const y = Math.min(start[1], end[1]);
        const w = Math.abs(end[0] - start[0]);
        const h = Math.abs(end[1] - start[1]);
        if (w > 4 || h > 4) {
          ctx.save();
          ctx.fillStyle = 'rgba(124, 22, 39, 0.08)';
          ctx.strokeStyle = '#7c1627';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 4]);
          ctx.fillRect(x, y, w, h);
          ctx.strokeRect(x, y, w, h);
          ctx.restore();
        }
      }

      // Draw pixel/partial eraser circular cursor preview
      if (mode === 'eraser' && eraserMode === 'pixel' && eraserCursorRef.current) {
        const [cx, cy] = eraserCursorRef.current;
        ctx.save();
        ctx.fillStyle = 'rgba(220, 38, 38, 0.10)';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, pixelEraserRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw freehand Lasso selection loop
      if (lassoPtsRef.current && lassoPtsRef.current.pts.length >= 2) {
        const pts = lassoPtsRef.current.pts;
        ctx.save();
        ctx.fillStyle = 'rgba(124, 22, 39, 0.08)';
        ctx.strokeStyle = '#7c1627';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw unified multi-selection bounding box around lassoed/grouped items
      const selIds = selectedIdsRef.current;
      if (selIds.length > 0) {
        const selSet = new Set(selIds);
        const selStrokes = strokesRef.current.filter((s) => selSet.has(s.id));
        const mb = getMultiBounds(selStrokes, boardW, boardH);
        if (mb) {
          const pad = 10;
          const bx = mb.x - pad;
          const by = mb.y - pad;
          const bw = mb.w + pad * 2;
          const bh = mb.h + pad * 2;
          ctx.save();
          ctx.fillStyle = 'rgba(124, 22, 39, 0.06)';
          ctx.strokeStyle = '#7c1627';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 4]);
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeRect(bx, by, bw, bh);
          ctx.setLineDash([]);
          const corners: Array<[number, number]> = [
            [bx, by],
            [bx + bw, by],
            [bx, by + bh],
            [bx + bw, by + bh],
          ];
          for (const [hx, hy] of corners) {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#7c1627';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(hx, hy, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Draw smart alignment & center snap guides (Excalidraw style)
      if (snapGuideRef.current.x !== null || snapGuideRef.current.y !== null) {
        ctx.save();
        ctx.strokeStyle = '#c92a2a';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        if (snapGuideRef.current.x !== null) {
          ctx.beginPath();
          ctx.moveTo(snapGuideRef.current.x, 0);
          ctx.lineTo(snapGuideRef.current.x, boardH);
          ctx.stroke();
        }
        if (snapGuideRef.current.y !== null) {
          ctx.beginPath();
          ctx.moveTo(0, snapGuideRef.current.y);
          ctx.lineTo(boardW, snapGuideRef.current.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Multi-touch fading laser trails
      laserTrailRef.current.forEach((trail, pid) => {
        const alive = trail.filter((p) => now - p.t < 750);
        if (!alive.length) {
          laserTrailRef.current.delete(pid);
          return;
        }
        laserTrailRef.current.set(pid, alive);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < alive.length; i++) {
          const a = alive[i - 1];
          const b = alive[i];
          const life = 1 - (now - b.t) / 750;
          ctx.strokeStyle = `rgba(220, 38, 38, ${Math.max(0, life * 0.85)})`;
          ctx.lineWidth = Math.max(2, 8 * life);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        const head = alive[alive.length - 1];
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(head.x, head.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });
    },
    [boardW, boardH, mode, eraserMode, pixelEraserRadius]
  );

  const scheduleLive = useCallback(() => {
    if (liveRafRef.current !== null) return;
    liveRafRef.current = requestAnimationFrame((ts) => {
      liveRafRef.current = null;
      renderLive(ts);
    });
  }, [renderLive]);

  const ensureLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const tick = (ts: number) => {
      const hasCommittedGlow = hasGlowRef.current;
      let hasLiveGlow = false;
      activeMapRef.current.forEach(({ stroke }) => {
        if (stroke.glow) hasLiveGlow = true;
      });
      const hasLaser = laserTrailRef.current.size > 0;

      if (hasCommittedGlow) renderBase(ts);
      if (hasLiveGlow || hasLaser) renderLive(ts);

      if (hasCommittedGlow || hasLiveGlow || hasLaser) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [renderBase, renderLive]);

  useEffect(() => {
    if (skipNextBaseRef.current === strokes) {
      skipNextBaseRef.current = null;
      renderLive();
    } else {
      renderBase();
      renderLive();
    }
    if (hasGlow) ensureLoop();
  }, [strokes, selectedId, selectedIds, mode, eraserMode, pixelEraserRadius, hasGlow, renderBase, renderLive, ensureLoop]);

  useEffect(() => {
    const base = baseRef.current;
    const live = liveRef.current;
    if (!base || !live) return;
    const syncSize = () => {
      const rect = live.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      rectRef.current = rect;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (base.width !== w || base.height !== h) {
        base.width = w;
        base.height = h;
        baseCtxRef.current = null;
      }
      if (live.width !== w || live.height !== h) {
        live.width = w;
        live.height = h;
        liveCtxRef.current = null;
      }
      renderBase();
      renderLive();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(live);
    return () => ro.disconnect();
  }, [renderBase, renderLive]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (liveRafRef.current !== null) cancelAnimationFrame(liveRafRef.current);
      if (changeRafRef.current !== null) cancelAnimationFrame(changeRafRef.current);
    };
  }, []);

  const toBoardPointFromCoords = (
    clientX: number,
    clientY: number,
    rect: DOMRect
  ): InkPoint => {
    const x = ((clientX - rect.left) / rect.width) * boardW;
    const y = ((clientY - rect.top) / rect.height) * boardH;
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  };

  const eraseAt = (pt: InkPoint) => {
    const current = strokesRef.current;
    const next = current.filter((s) => s.locked || !hitTestStroke(s, pt, 16, boardW, boardH));
    if (next.length < current.length) {
      if (!erasingRef.current) {
        onCommitHistory(current);
        erasingRef.current = true;
      }
      scheduleChange(next);
    }
  };

  const erasePixelAt = (pt: InkPoint) => {
    const current = strokesRef.current;
    let changed = false;
    const next: InkStroke[] = [];
    for (const s of current) {
      const pieces = erasePartialStroke(s, pt, pixelEraserRadius, uid);
      if (pieces.length !== 1 || pieces[0] !== s) changed = true;
      for (const p of pieces) next.push(p);
    }
    if (changed) {
      if (!erasingRef.current) {
        onCommitHistory(current);
        erasingRef.current = true;
      }
      scheduleChange(next);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode === 'type' || mode === 'pan') return;
    // Smart Board palm rejection: track active stylus/pen pointers and ignore resting palms
    if (e.pointerType === 'pen') {
      activePenIdsRef.current.add(e.pointerId);
    } else if (e.pointerType === 'touch' && mode !== 'eraser' && mode !== 'select' && mode !== 'lasso') {
      if (activePenIdsRef.current.size > 0) return;
      if (e.width > 44 || e.height > 44) return;
    }
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unsupported for synthetic pointer
    }
    const rect = e.currentTarget.getBoundingClientRect();
    rectRef.current = rect;
    const pt = toBoardPointFromCoords(e.clientX, e.clientY, rect);
    const now = performance.now();

    if (mode === 'laser') {
      laserTrailRef.current.set(e.pointerId, [{ x: pt[0], y: pt[1], t: now }]);
      scheduleLive();
      ensureLoop();
      return;
    }

    if (mode === 'eraser') {
      if (eraserMode === 'area') {
        eraseBoxRef.current = { pointerId: e.pointerId, start: pt, end: pt };
        renderLive(now);
      } else if (eraserMode === 'pixel') {
        eraserCursorRef.current = pt;
        erasingRef.current = false;
        erasePixelAt(pt);
        renderLive(now);
      } else {
        erasingRef.current = false;
        eraseAt(pt);
      }
      return;
    }

    if (mode === 'lasso') {
      onSelect(null);
      const current = strokesRef.current;
      const selIds = selectedIdsRef.current;
      if (selIds.length > 0) {
        const selSet = new Set(selIds);
        const selStrokes = current.filter((s) => selSet.has(s.id));
        const mb = getMultiBounds(selStrokes, boardW, boardH);
        const pad = 12;
        if (
          mb &&
          pt[0] >= mb.x - pad &&
          pt[0] <= mb.x + mb.w + pad &&
          pt[1] >= mb.y - pad &&
          pt[1] <= mb.y + mb.h + pad
        ) {
          const origMap = new Map<string, InkStroke>();
          selStrokes.forEach((s) => {
            if (!s.locked) origMap.set(s.id, s);
          });
          if (origMap.size > 0) {
            multiDragRef.current = {
              pointerId: e.pointerId,
              startPt: pt,
              origMap,
              pushed: false,
            };
          }
          return;
        }
      }
      if (onSelectMany) onSelectMany([]);
      lassoPtsRef.current = { pointerId: e.pointerId, pts: [pt] };
      renderLive(now);
      return;
    }

    if (mode === 'stamp') {
      const asset = buildStampAsset(stampPreset);
      onCommitHistory(strokesRef.current);
      const stamp: InkStroke = {
        id: uid(),
        kind: 'stamp',
        color,
        width: 2,
        points: [],
        src: asset.src,
        label: asset.label,
        x: Math.round(pt[0] - asset.w / 2),
        y: Math.round(pt[1] - asset.h / 2),
        w: asset.w,
        h: asset.h,
      };
      onChange([...strokesRef.current, stamp]);
      onSelect(stamp.id);
      return;
    }

    if (mode === 'select') {
      const current = strokesRef.current;
      // Allow dragging existing multi-selection bounding box directly in Select mode
      const selIds = selectedIdsRef.current;
      if (selIds.length > 0) {
        const selSet = new Set(selIds);
        const selStrokes = current.filter((s) => selSet.has(s.id));
        const mb = getMultiBounds(selStrokes, boardW, boardH);
        const pad = 12;
        if (
          mb &&
          pt[0] >= mb.x - pad &&
          pt[0] <= mb.x + mb.w + pad &&
          pt[1] >= mb.y - pad &&
          pt[1] <= mb.y + mb.h + pad
        ) {
          const origMap = new Map<string, InkStroke>();
          selStrokes.forEach((s) => {
            if (!s.locked) origMap.set(s.id, s);
          });
          if (origMap.size > 0) {
            multiDragRef.current = {
              pointerId: e.pointerId,
              startPt: pt,
              origMap,
              pushed: false,
            };
            return;
          }
        }
      }
      // Check resize handle on currently selected stamp/image first
      if (selectedId) {
        const sel = current.find((s) => s.id === selectedId);
        if (sel) {
          const corner = hitTestResizeHandle(sel, pt, 18);
          if (corner) {
            draggingRef.current = {
              pointerId: e.pointerId,
              id: sel.id,
              startPt: pt,
              orig: sel,
              pushed: false,
              resizeCorner: corner,
            };
            return;
          }
        }
      }
      for (let i = current.length - 1; i >= 0; i--) {
        if (hitTestStroke(current[i], pt, 14, boardW, boardH)) {
          const hit = current[i];
          if (hit.groupId && onSelectMany) {
            const grp = current.filter((s) => s.groupId === hit.groupId);
            onSelect(null);
            onSelectMany(grp.map((s) => s.id));
            const origMap = new Map<string, InkStroke>();
            grp.forEach((s) => {
              if (!s.locked) origMap.set(s.id, s);
            });
            if (origMap.size > 0) {
              multiDragRef.current = {
                pointerId: e.pointerId,
                startPt: pt,
                origMap,
                pushed: false,
              };
            }
            return;
          }
          if (onSelectMany && selectedIdsRef.current.length > 0) onSelectMany([]);
          onSelect(hit.id);
          if (!hit.locked) {
            draggingRef.current = {
              pointerId: e.pointerId,
              id: hit.id,
              startPt: pt,
              orig: hit,
              pushed: false,
            };
          }
          return;
        }
      }
      const hadSelection = Boolean(selectedId) || selectedIdsRef.current.length > 0;
      onSelect(null);
      if (onSelectMany && selectedIdsRef.current.length > 0) onSelectMany([]);
      selectBoxRef.current = {
        pointerId: e.pointerId,
        start: pt,
        end: pt,
        clientStart: { x: e.clientX, y: e.clientY },
        hadSelection,
      };
      return;
    }

    // Multi-touch concurrent drawing stroke
    onSelect(null);
    if (onSelectMany && selectedIdsRef.current.length > 0) onSelectMany([]);
    const isHL = mode === 'highlighter';
    const isGlow = mode === 'glow';
    const isSoft = mode === 'soft';
    const isBrush = mode === 'brush';
    const pressure = e.pressure > 0 && e.pressure < 1 ? e.pressure : 0.65;
    const initWidth =
      isHL || isGlow
        ? strokeSize * 5.2
        : isBrush
        ? strokeSize * 2.4
        : isSoft
        ? Math.max(1.5, strokeSize * (0.6 + pressure * 1.1))
        : strokeSize;

    const strokeColor =
      isHL && color === '#14213d'
        ? '#facc15'
        : color;

    const newStroke: InkStroke = {
      id: uid(),
      kind:
        mode === 'shape'
          ? 'shape'
          : mode === 'calligraphy'
          ? 'calligraphy'
          : isSoft
          ? 'soft'
          : isBrush
          ? 'brush'
          : 'free',
      shape: mode === 'shape' ? shape : undefined,
      color: strokeColor,
      fill: mode === 'shape' && fillColor !== 'transparent' ? fillColor : undefined,
      width: isHL || isGlow ? strokeSize * 5.2 : isBrush ? strokeSize * 2.6 : strokeSize,
      highlight: isHL,
      glow: isGlow,
      opacity: strokeOpacity < 1 ? strokeOpacity : undefined,
      rough: roughStyle && mode === 'shape' ? true : undefined,
      points: isSoft ? [[pt[0], pt[1], initWidth]] : [pt],
    };

    activeMapRef.current.set(e.pointerId, {
      stroke: newStroke,
      lastPt: pt,
      lastT: now,
    });
    scheduleLive();
    if (isGlow) ensureLoop();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = rectRef.current || e.currentTarget.getBoundingClientRect();
    if (!rectRef.current) rectRef.current = rect;
    const native = e.nativeEvent;
    const events =
      typeof native.getCoalescedEvents === 'function'
        ? native.getCoalescedEvents()
        : [native];
    const now = performance.now();

    if (mode === 'laser') {
      if (e.buttons > 0 || e.pointerType === 'touch') {
        const list = laserTrailRef.current.get(e.pointerId) || [];
        for (const ev of events) {
          const p = toBoardPointFromCoords(ev.clientX, ev.clientY, rect);
          list.push({ x: p[0], y: p[1], t: now });
        }
        laserTrailRef.current.set(e.pointerId, list);
        scheduleLive();
        ensureLoop();
      }
      return;
    }

    if (mode === 'eraser') {
      if (eraserMode === 'area' && eraseBoxRef.current?.pointerId === e.pointerId) {
        eraseBoxRef.current.end = toBoardPointFromCoords(e.clientX, e.clientY, rect);
        scheduleLive();
      } else if (eraserMode === 'pixel') {
        const pt = toBoardPointFromCoords(e.clientX, e.clientY, rect);
        eraserCursorRef.current = pt;
        if (e.buttons > 0 || e.pointerType === 'touch') {
          for (const ev of events) {
            erasePixelAt(toBoardPointFromCoords(ev.clientX, ev.clientY, rect));
          }
        }
        scheduleLive();
      } else if (eraserMode === 'stroke' && (e.buttons > 0 || e.pointerType === 'touch')) {
        for (const ev of events) {
          eraseAt(toBoardPointFromCoords(ev.clientX, ev.clientY, rect));
        }
      }
      return;
    }

    if (multiDragRef.current?.pointerId === e.pointerId) {
      const drag = multiDragRef.current;
      const pt = toBoardPointFromCoords(e.clientX, e.clientY, rect);
      const dx = pt[0] - drag.startPt[0];
      const dy = pt[1] - drag.startPt[1];
      if (!drag.pushed) {
        onCommitHistory(strokesRef.current);
        drag.pushed = true;
      }
      scheduleChange(
        strokesRef.current.map((s) => {
          const orig = drag.origMap.get(s.id);
          return orig ? translateStroke(orig, dx, dy) : s;
        })
      );
      scheduleLive();
      return;
    }

    if (mode === 'lasso' && lassoPtsRef.current?.pointerId === e.pointerId) {
      for (const ev of events) {
        const pt = toBoardPointFromCoords(ev.clientX, ev.clientY, rect);
        const pts = lassoPtsRef.current.pts;
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 4) {
          pts.push(pt);
        }
      }
      scheduleLive();
      return;
    }

    if (mode === 'select' && selectBoxRef.current?.pointerId === e.pointerId) {
      selectBoxRef.current.end = toBoardPointFromCoords(e.clientX, e.clientY, rect);
      scheduleLive();
      return;
    }

    if (mode === 'select' && draggingRef.current?.pointerId === e.pointerId) {
      const drag = draggingRef.current;
      const pt = toBoardPointFromCoords(e.clientX, e.clientY, rect);
      if (!drag.pushed) {
        onCommitHistory(strokesRef.current);
        drag.pushed = true;
      }
      let nextStroke = drag.resizeCorner
        ? resizeStamp(drag.orig, drag.resizeCorner, pt, !e.shiftKey)
        : translateStroke(drag.orig, pt[0] - drag.startPt[0], pt[1] - drag.startPt[1]);
      if (!drag.resizeCorner) {
        const snap = computeSnapGuides(nextStroke, strokesRef.current, boardW, boardH, 8);
        if (snap.dx !== 0 || snap.dy !== 0) {
          nextStroke = translateStroke(nextStroke, snap.dx, snap.dy);
        }
        snapGuideRef.current = { x: snap.guideX, y: snap.guideY };
        scheduleLive();
      }
      scheduleChange(strokesRef.current.map((s) => (s.id === drag.id ? nextStroke : s)));
      return;
    }

    const active = activeMapRef.current.get(e.pointerId);
    if (!active) return;

    const s = active.stroke;
    if (s.kind === 'shape') {
      const pt = toBoardPointFromCoords(e.clientX, e.clientY, rect);
      s.points = [s.points[0], pt];
      active.lastPt = pt;
      active.lastT = now;
    } else if (s.kind === 'soft') {
      for (const ev of events) {
        const pt = toBoardPointFromCoords(ev.clientX, ev.clientY, rect);
        let width = strokeSize;
        if (ev.pressure > 0 && ev.pressure < 1) {
          width = Math.max(1.2, strokeSize * (0.4 + ev.pressure * 1.45));
        } else {
          const dist = Math.hypot(pt[0] - active.lastPt[0], pt[1] - active.lastPt[1]);
          const dt = Math.max(6, now - active.lastT);
          const speed = dist / dt;
          width = Math.max(
            Math.max(1.2, strokeSize * 0.45),
            Math.min(strokeSize * 1.85, strokeSize * (1.7 - speed * 0.9))
          );
        }
        s.points.push([pt[0], pt[1], width]);
        active.lastPt = pt;
        active.lastT = now;
      }
    } else {
      for (const ev of events) {
        const pt = toBoardPointFromCoords(ev.clientX, ev.clientY, rect);
        const last = s.points[s.points.length - 1];
        if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 2.2) {
          s.points.push(pt);
        }
        active.lastPt = pt;
      }
    }

    if (liveRafRef.current === null) {
      liveRafRef.current = requestAnimationFrame((ts) => {
        liveRafRef.current = null;
        renderLive(ts);
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'pen') activePenIdsRef.current.delete(e.pointerId);
    rectRef.current = null;
    flushChange();
    if (mode === 'eraser' && eraseBoxRef.current?.pointerId === e.pointerId) {
      const { start, end } = eraseBoxRef.current;
      eraseBoxRef.current = null;
      const box = {
        x: Math.min(start[0], end[0]),
        y: Math.min(start[1], end[1]),
        w: Math.abs(end[0] - start[0]),
        h: Math.abs(end[1] - start[1]),
      };
      if (box.w > 6 && box.h > 6) {
        const current = strokesRef.current;
        const next = current.filter((s) => s.locked || !rectIntersectsStroke(s, box, boardW, boardH));
        if (next.length < current.length) {
          onCommitHistory(current);
          onChange(next);
        }
      }
      renderLive();
      return;
    }

    const active = activeMapRef.current.get(e.pointerId);
    if (active) {
      activeMapRef.current.delete(e.pointerId);
      let finalized = active.stroke;
      const activePoints = finalized.points;
      if (
        circleGame &&
        onCircleScore &&
        finalized.kind === 'free' &&
        !finalized.highlight &&
        !finalized.glow
      ) {
        const res = scoreFreehandCircle(activePoints);
        if (res) onCircleScore(res);
      }
      if (
        !circleGame &&
        autoShape &&
        finalized.kind === 'free' &&
        !finalized.highlight &&
        !finalized.glow
      ) {
        const match = recognizeAutoShape(finalized.points);
        if (match) {
          finalized = {
            ...finalized,
            kind: 'shape',
            shape: match.shape,
            rough: roughStyle ? true : undefined,
            points: match.pts,
          };
        }
      }
      const prev = strokesRef.current;
      const next = [...prev, finalized];
      // Paint immediately onto base canvas to eliminate 1-frame commit blink
      const baseCv = baseRef.current;
      const baseCtx = getBaseCtx();
      if (baseCv && baseCtx && !finalized.glow) {
        const scaleX = baseCv.width / boardW;
        const scaleY = baseCv.height / boardH;
        baseCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        drawStroke(baseCtx, finalized, boardW, boardH);
        skipNextBaseRef.current = next;
      }
      strokesRef.current = next;
      onCommitHistory(prev);
      onChange(next);
      renderLive();
    }

    if (multiDragRef.current?.pointerId === e.pointerId) {
      multiDragRef.current = null;
      renderLive();
      return;
    }

    if (mode === 'lasso' && lassoPtsRef.current?.pointerId === e.pointerId) {
      const poly = lassoPtsRef.current.pts;
      lassoPtsRef.current = null;
      if (poly.length >= 4 && onSelectMany) {
        const current = strokesRef.current;
        const matched = new Set<string>();
        const matchedGroups = new Set<string>();
        for (const s of current) {
          if (strokeInPolygon(s, poly, boardW, boardH)) {
            matched.add(s.id);
            if (s.groupId) matchedGroups.add(s.groupId);
          }
        }
        // Automatically expand selection to include full groups
        if (matchedGroups.size > 0) {
          for (const s of current) {
            if (s.groupId && matchedGroups.has(s.groupId)) matched.add(s.id);
          }
        }
        onSelectMany(Array.from(matched));
      }
      renderLive();
      return;
    }

    if (mode === 'select' && selectBoxRef.current?.pointerId === e.pointerId) {
      const { start, end, clientStart, hadSelection } = selectBoxRef.current;
      selectBoxRef.current = null;
      const box = {
        x: Math.min(start[0], end[0]),
        y: Math.min(start[1], end[1]),
        w: Math.abs(end[0] - start[0]),
        h: Math.abs(end[1] - start[1]),
      };
      if (box.w > 8 || box.h > 8) {
        const current = strokesRef.current;
        const matched = new Set<string>();
        const matchedGroups = new Set<string>();
        for (const s of current) {
          if (rectIntersectsStroke(s, box, boardW, boardH)) {
            matched.add(s.id);
            if (s.groupId) matchedGroups.add(s.groupId);
          }
        }
        if (matchedGroups.size > 0) {
          for (const s of current) {
            if (s.groupId && matchedGroups.has(s.groupId)) matched.add(s.id);
          }
        }
        const ids = Array.from(matched);
        if (ids.length === 1 && !onSelectMany) {
          onSelect(ids[0]);
        } else if (ids.length === 1 && onSelectMany) {
          onSelect(ids[0]);
        } else if (ids.length > 0 && onSelectMany) {
          onSelect(null);
          onSelectMany(ids);
        }
      } else if (!hadSelection && onSelectEmpty) {
        onSelectEmpty(clientStart.x, clientStart.y);
      }
      renderLive();
      return;
    }

    if (draggingRef.current?.pointerId === e.pointerId) {
      draggingRef.current = null;
      snapGuideRef.current = { x: null, y: null };
      renderLive();
    }
    erasingRef.current = false;
  };

  const handlePointerLeave = () => {
    if (eraserCursorRef.current) {
      eraserCursorRef.current = null;
      renderLive();
    }
  };

  const penDotCursor =
    mode === 'pen' || mode === 'highlighter' || mode === 'glow' || mode === 'soft' || mode === 'brush'
      ? `url("data:image/svg+xml,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="4" fill="${color || '#7c1627'}" stroke="#ffffff" stroke-width="1.5"/></svg>`
        )}") 6 6, pointer`
      : mode === 'lasso'
      ? `url("data:image/svg+xml,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="4.5" fill="none" stroke="#7c1627" stroke-width="1.8" stroke-dasharray="2.5 2"/></svg>`
        )}") 7 7, crosshair`
      : undefined;

  const cursorClass =
    mode === 'type' || mode === 'pan'
      ? 'pointer-events-none'
      : mode === 'select'
      ? 'cursor-default'
      : mode === 'eraser'
      ? eraserMode === 'area'
        ? 'cursor-crosshair'
        : eraserMode === 'pixel'
        ? 'cursor-none'
        : 'cursor-cell'
      : mode === 'stamp'
      ? 'cursor-copy'
      : mode === 'shape'
      ? 'cursor-crosshair'
      : '';

  return (
    <div className={`pointer-events-none ${className}`}>
      <canvas
        ref={baseRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <canvas
        ref={liveRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        style={penDotCursor ? { cursor: penDotCursor } : undefined}
        className={`${
          mode === 'type' || mode === 'pan' ? 'pointer-events-none' : 'pointer-events-auto'
        } absolute inset-0 h-full w-full touch-none select-none ${cursorClass}`}
      />
    </div>
  );
};
