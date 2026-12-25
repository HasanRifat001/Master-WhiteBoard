import React, { useEffect, useRef, useState } from 'react';
import { Palette, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import { FloatingTool } from '../types';

export interface GeometryDrawPayload {
  kind: 'line' | 'angle' | 'tri30' | 'tri45' | 'arc';
  value?: number; // length px or angle deg
  angleDeg?: number; // rotation deg
  originX?: number; // screen clientX center
  originY?: number; // screen clientY center
  armPx?: number; // optional angle arm length in px
  arcDeg?: number; // optional compass arc span in degrees
  startAngleDeg?: number; // optional compass arc start angle in degrees (0 = right, CCW)
  color?: string; // optional override stroke color
  centerDot?: boolean; // draw center pin dot on arcs/circles
  arcOnly?: boolean; // when true, stamp only the curved angle arc + label (no arm lines)
  labelText?: string; // optional exact measurement label (e.g., "7.5 cm", "37°", "r = 3.0 cm")
}

interface FloatingToolsProps {
  activeTools: FloatingTool[];
  onCloseTool: (tool: FloatingTool) => void;
  onDrawCompassCircle?: (radiusPx: number, originX?: number, originY?: number, labelText?: string, color?: string, centerDot?: boolean) => void;
  onDrawGeometry?: (payload: GeometryDrawPayload) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
}

const GEOM_COLOR_SWATCHES = ['#7c1627', '#1e293b', '#2563eb', '#16a34a', '#c92a2a', '#9333ea', '#ea580c'];

export const FloatingTools: React.FC<FloatingToolsProps> = ({
  activeTools,
  onCloseTool,
  onDrawCompassCircle,
  onDrawGeometry,
  zoom,
  onZoomChange,
}) => {
  return (
    <>
      {activeTools.includes('ruler') && (
        <RulerOverlay
          onClose={() => onCloseTool('ruler')}
          onDrawLine={(payload) => onDrawGeometry?.(payload)}
        />
      )}

      {activeTools.includes('protractor') && (
        <ProtractorOverlay
          onClose={() => onCloseTool('protractor')}
          onDrawAngle={(payload) => onDrawGeometry?.(payload)}
        />
      )}

      {activeTools.includes('set30') && (
        <DraggableInstrument
          initX={340}
          initY={180}
          width={260}
          height={420}
          onClose={() => onCloseTool('set30')}
          actionLabel="Stamp 30°-60°-90°"
          onAction={(angle, cx, cy) =>
            onDrawGeometry?.({ kind: 'tri30', angleDeg: angle, originX: cx, originY: cy })
          }
        >
          <svg width="260" height="420" className="block drop-shadow-md">
            <polygon
              points="10,410 10,20 245,410"
              fill="rgba(226, 232, 240, 0.72)"
              stroke="#7c1627"
              strokeWidth="1.8"
            />
            <polygon
              points="52,368 52,165 178,368"
              fill="rgba(255,255,255,0.45)"
              stroke="#64748b"
              strokeWidth="1"
            />
            <text x="20" y="398" fontSize="11" fontWeight="600" fill="#1e293b">90°</text>
            <text x="20" y="72" fontSize="11" fontWeight="600" fill="#1e293b">30°</text>
            <text x="198" y="398" fontSize="11" fontWeight="600" fill="#1e293b">60°</text>
          </svg>
        </DraggableInstrument>
      )}

      {activeTools.includes('set45') && (
        <DraggableInstrument
          initX={460}
          initY={200}
          width={300}
          height={300}
          onClose={() => onCloseTool('set45')}
          actionLabel="Stamp 45°-45°-90°"
          onAction={(angle, cx, cy) =>
            onDrawGeometry?.({ kind: 'tri45', angleDeg: angle, originX: cx, originY: cy })
          }
        >
          <svg width="300" height="300" className="block drop-shadow-md">
            <polygon
              points="12,288 12,18 282,288"
              fill="rgba(254, 243, 199, 0.68)"
              stroke="#92400e"
              strokeWidth="1.5"
            />
            <polygon
              points="58,242 58,125 175,242"
              fill="rgba(255,255,255,0.45)"
              stroke="#b45309"
              strokeWidth="1"
            />
            <text x="22" y="276" fontSize="11" fontWeight="600" fill="#78350f">90°</text>
            <text x="20" y="62" fontSize="11" fontWeight="600" fill="#78350f">45°</text>
            <text x="234" y="276" fontSize="11" fontWeight="600" fill="#78350f">45°</text>
          </svg>
        </DraggableInstrument>
      )}

      {activeTools.includes('compass') && (
        <CompassOverlay
          onClose={() => onCloseTool('compass')}
          onDrawCircle={onDrawCompassCircle}
          onDrawArc={(radiusPx, arcDeg, startAngleDeg, cx, cy, labelText, color, centerDot) =>
            onDrawGeometry?.({
              kind: 'arc',
              value: radiusPx,
              arcDeg,
              startAngleDeg,
              color,
              centerDot,
              originX: cx,
              originY: cy,
              labelText,
            })
          }
        />
      )}

      {activeTools.includes('spotlight') && (
        <SpotlightOverlay onClose={() => onCloseTool('spotlight')} />
      )}

      {activeTools.includes('cover') && (
        <CoverOverlay onClose={() => onCloseTool('cover')} />
      )}

      {activeTools.includes('timer') && (
        <TimerOverlay onClose={() => onCloseTool('timer')} />
      )}

      {activeTools.includes('magnifier') && (
        <MagnifierBar
          zoom={zoom}
          onZoomChange={onZoomChange}
          onClose={() => onCloseTool('magnifier')}
        />
      )}
    </>
  );
};

const DraggableInstrument: React.FC<{
  initX: number;
  initY: number;
  width: number;
  height: number;
  onClose: () => void;
  actionLabel?: string;
  onAction?: (angleDeg: number, centerX: number, centerY: number) => void;
  children: React.ReactNode;
}> = ({ initX, initY, width, height, onClose, actionLabel, onAction, children }) => {
  const [state, setState] = useState({ x: initX, y: initY, angle: 0 });
  const modeRef = useRef<{
    type: 'move' | 'rotate';
    px: number;
    py: number;
    ox: number;
    oy: number;
    cx: number;
    cy: number;
    a0: number;
  } | null>(null);
  const elRef = useRef<HTMLDivElement | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>, type: 'move' | 'rotate') => {
    e.preventDefault();
    e.stopPropagation();
    elRef.current?.setPointerCapture(e.pointerId);
    const rect = elRef.current!.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    modeRef.current = {
      type,
      px: e.clientX,
      py: e.clientY,
      ox: state.x,
      oy: state.y,
      cx,
      cy,
      a0: state.angle - (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = modeRef.current;
    if (!m) return;
    if (m.type === 'move') {
      setState((s) => ({ ...s, x: m.ox + e.clientX - m.px, y: m.oy + e.clientY - m.py }));
    } else {
      const ang = m.a0 + (Math.atan2(e.clientY - m.cy, e.clientX - m.cx) * 180) / Math.PI;
      setState((s) => ({ ...s, angle: Math.round(ang) }));
    }
  };

  const onPointerUp = () => {
    modeRef.current = null;
  };

  return (
    <div
      ref={elRef}
      onPointerDown={(e) => onPointerDown(e, 'move')}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{
        width,
        height,
        transform: `translate(${state.x}px, ${state.y}px) rotate(${state.angle}deg)`,
      }}
      className="no-print fixed left-0 top-0 z-40 cursor-move touch-none select-none"
    >
      {children}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onClose}
        className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow hover:bg-red-50 hover:text-red-700"
        title="Close"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div
        onPointerDown={(e) => onPointerDown(e, 'rotate')}
        className="absolute -right-4 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-grab items-center justify-center rounded-full bg-[#7c1627] text-[10px] font-mono text-white shadow"
        title="Drag to rotate"
      >
        {state.angle}°
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            const rect = elRef.current?.getBoundingClientRect();
            const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
            const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
            onAction(state.angle, cx, cy);
          }}
          className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#7c1627] px-3 py-1 text-[11px] font-bold text-white shadow-lg hover:bg-[#61111e]"
        >
          ✎ {actionLabel}
        </button>
      )}
    </div>
  );
};

const PX_PER_CM = 38;

function fmtCm(val: number): string {
  return Number.isInteger(val) ? `${val} cm` : `${Number(val.toFixed(1))} cm`;
}

const RulerOverlay: React.FC<{
  onClose: () => void;
  onDrawLine: (payload: GeometryDrawPayload) => void;
}> = ({ onClose, onDrawLine }) => {
  const [pos, setPos] = useState({ x: 180, y: 220 });
  const [angle, setAngle] = useState(0);
  const [lengthCm, setLengthCm] = useState(8);
  const [strokeColor, setStrokeColor] = useState('#7c1627');
  const [showLabel, setShowLabel] = useState(true);
  const elRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<{
    type: 'move' | 'rotate';
    px: number;
    py: number;
    ox: number;
    oy: number;
    cx: number;
    cy: number;
    a0: number;
  } | null>(null);

  const clampedCm = Math.max(0.5, Math.min(20, Number.isFinite(lengthCm) ? lengthCm : 1));
  const width = Math.max(240, Math.min(760, Math.round(Math.max(12, Math.min(20, clampedCm + 2)) * PX_PER_CM)));
  const maxCmTick = Math.floor((width - 20) / PX_PER_CM);
  const highlightPx = Math.min(width - 20, clampedCm * PX_PER_CM);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>, type: 'move' | 'rotate') => {
    if (type === 'move' && (e.target as HTMLElement).closest('button, input, label')) return;
    e.preventDefault();
    e.stopPropagation();
    elRef.current?.setPointerCapture(e.pointerId);
    const rect = elRef.current!.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    modeRef.current = {
      type,
      px: e.clientX,
      py: e.clientY,
      ox: pos.x,
      oy: pos.y,
      cx,
      cy,
      a0: angle - (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI,
    };
  };

  return (
    <div
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      className="no-print fixed left-0 top-0 z-40 select-none"
    >
      <div
        ref={elRef}
        onPointerDown={(e) => startDrag(e, 'move')}
        onPointerMove={(e) => {
          const m = modeRef.current;
          if (!m) return;
          if (m.type === 'move') {
            setPos({ x: m.ox + e.clientX - m.px, y: m.oy + e.clientY - m.py });
          } else {
            const ang = m.a0 + (Math.atan2(e.clientY - m.cy, e.clientX - m.cx) * 180) / Math.PI;
            const norm = ((Math.round(ang) + 180) % 360) - 180;
            setAngle(norm);
          }
        }}
        onPointerUp={() => {
          modeRef.current = null;
        }}
        onPointerCancel={() => {
          modeRef.current = null;
        }}
        style={{ width, height: 68, transform: `rotate(${angle}deg)` }}
        className="relative cursor-move touch-none rounded-md border border-[#7c1627]/70 bg-amber-50/92 shadow-lg backdrop-blur-xs"
      >
        <svg width={width} height="68" className="block">
          {/* Active measured span highlight */}
          <rect
            x={10}
            y={0}
            width={highlightPx}
            height={10}
            fill={strokeColor}
            fillOpacity="0.28"
          />
          <line x1={10} y1={1} x2={10 + highlightPx} y2={1} stroke={strokeColor} strokeWidth="3" />
          <circle cx={10} cy={6} r="3" fill={strokeColor} />
          <circle cx={10 + highlightPx} cy={6} r="3" fill={strokeColor} />

          {Array.from({ length: maxCmTick * 10 + 1 }, (_, i) => {
            const x = 10 + i * (PX_PER_CM / 10);
            if (x > width - 8) return null;
            const isCm = i % 10 === 0;
            const isHalf = i % 5 === 0;
            const h = isCm ? 24 : isHalf ? 16 : 9;
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={h}
                  stroke={isCm ? '#1e293b' : '#475569'}
                  strokeWidth={isCm ? 1.4 : 0.75}
                />
                {isCm && (
                  <text
                    x={x}
                    y={40}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="700"
                    fill="#1e293b"
                  >
                    {i / 10}
                  </text>
                )}
              </g>
            );
          })}
          <text
            x={width - 14}
            y={58}
            textAnchor="end"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
            fill="#7c1627"
          >
            {fmtCm(clampedCm)} · {angle}°
          </text>
        </svg>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="absolute -left-2.5 -top-2.5 flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow hover:bg-red-50 hover:text-red-700"
          title="Close Ruler"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div
          onPointerDown={(e) => startDrag(e, 'rotate')}
          className="absolute -right-4 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-grab items-center justify-center rounded-full bg-[#7c1627] font-mono text-[9px] font-bold text-white shadow"
          title="Drag to rotate ruler"
        >
          {angle}°
        </div>
      </div>

      {/* Advanced Ruler Control Bar */}
      <div className="mt-2 flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-[11px] shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
            Len
            <input
              type="number"
              min={0.5}
              max={20}
              step={0.5}
              value={lengthCm}
              onChange={(e) => setLengthCm(Number(e.target.value))}
              className="w-14 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-bold text-[#7c1627] outline-none focus:border-[#7c1627] dark:border-slate-600 dark:bg-slate-800 dark:text-[#f1a7b3]"
            />
            <span className="font-mono text-[10px] text-slate-500">cm</span>
          </label>
          <input
            type="range"
            min={0.5}
            max={20}
            step={0.5}
            value={clampedCm}
            onChange={(e) => setLengthCm(Number(e.target.value))}
            className="w-24 accent-[#7c1627]"
          />
          <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
            Ang
            <input
              type="number"
              min={-180}
              max={180}
              step={1}
              value={angle}
              onChange={(e) => setAngle(Math.max(-180, Math.min(180, Number(e.target.value) || 0)))}
              className="w-14 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-bold outline-none focus:border-[#7c1627] dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
            <span className="font-mono text-[10px] text-slate-500">°</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1 text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showLabel}
              onChange={(e) => setShowLabel(e.target.checked)}
              className="accent-[#7c1627]"
            />
            Label
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {[-45, 0, 30, 45, 60, 90].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAngle(preset)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                  angle === preset
                    ? 'bg-[#7c1627] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {preset}°
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {GEOM_COLOR_SWATCHES.slice(0, 5).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setStrokeColor(c)}
                className={`h-4 w-4 rounded-full border-2 ${
                  strokeColor === c ? 'border-slate-900 dark:border-white' : 'border-slate-300'
                }`}
                style={{ backgroundColor: c }}
                title="Line color"
              />
            ))}
            <input
              type="color"
              value={strokeColor}
              onChange={(e) => setStrokeColor(e.target.value)}
              className="h-5 w-5 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
              title="Custom color"
            />
            <button
              type="button"
              onClick={() => {
                // Exact screen midpoint of the highlighted top edge (10..10+highlightPx, y=2)
                const localCx = width / 2;
                const localCy = 34;
                const segMidX = 10 + highlightPx / 2 - localCx;
                const segMidY = 2 - localCy;
                const rad = (angle * Math.PI) / 180;
                const originX = pos.x + localCx + segMidX * Math.cos(rad) - segMidY * Math.sin(rad);
                const originY = pos.y + localCy + segMidX * Math.sin(rad) + segMidY * Math.cos(rad);
                onDrawLine({
                  kind: 'line',
                  value: Math.round(clampedCm * PX_PER_CM),
                  angleDeg: angle,
                  color: strokeColor,
                  originX,
                  originY,
                  labelText: showLabel ? `${fmtCm(clampedCm)} (${Math.round(clampedCm * 10)} mm)` : undefined,
                });
              }}
              className="ml-1 whitespace-nowrap rounded-lg bg-[#7c1627] px-2.5 py-1 text-[11px] font-bold text-white shadow hover:bg-[#61111e]"
            >
              ✎ Draw Line
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ProtractorOverlay: React.FC<{
  onClose: () => void;
  onDrawAngle: (payload: GeometryDrawPayload) => void;
}> = ({ onClose, onDrawAngle }) => {
  const [angle, setAngle] = useState(60);
  const [armCm, setArmCm] = useState(5);
  const [showLabel, setShowLabel] = useState(true);
  const [pos, setPos] = useState({ x: 340, y: 170 });
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const armDragRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const clampedAngle = Math.max(1, Math.min(360, Number.isFinite(angle) ? Math.round(angle) : 60));
  const clampedArmCm = Math.max(1, Math.min(12, Number.isFinite(armCm) ? armCm : 5));
  const rad = (clampedAngle * Math.PI) / 180;
  const rx = 170 + 148 * Math.cos(rad);
  const ry = 172 - 148 * Math.sin(rad);
  const largeArc = clampedAngle > 180 ? 1 : 0;

  const updateAngleFromPointer = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const vx = rect.left + 170;
    const vy = rect.top + 172;
    const deg = (Math.atan2(vy - clientY, clientX - vx) * 180) / Math.PI;
    const norm = deg <= 0 ? 360 + deg : deg;
    setAngle(Math.max(1, Math.min(360, Math.round(norm))));
  };

  return (
    <div
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      className="no-print fixed left-0 top-0 z-40 select-none"
    >
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, input, label, [data-arm-handle="true"]')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
        }}
        onPointerMove={(e) => {
          if (armDragRef.current) {
            updateAngleFromPointer(e.clientX, e.clientY);
            return;
          }
          if (!dragRef.current) return;
          setPos({ x: e.clientX - dragRef.current.dx, y: e.clientY - dragRef.current.dy });
        }}
        onPointerUp={() => {
          dragRef.current = null;
          armDragRef.current = false;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          armDragRef.current = false;
        }}
        className="cursor-move touch-none"
      >
        <svg ref={svgRef} width="340" height="220" viewBox="0 0 340 220" className="block overflow-visible drop-shadow-md">
          <path
            d="M 10 172 A 160 160 0 0 1 330 172 Z"
            fill="rgba(219, 234, 254, 0.78)"
            stroke="#7c1627"
            strokeWidth="1.8"
          />
          <path
            d="M 90 172 A 80 80 0 0 1 250 172 Z"
            fill="rgba(255, 255, 255, 0.45)"
            stroke="#7c1627"
            strokeWidth="1"
          />
          {/* Live Angle Sector Wedge (supports 1°–360°) */}
          {clampedAngle < 360 ? (
            <path
              d={`M 170 172 L 318 172 A 148 148 0 ${largeArc} 0 ${rx} ${ry} Z`}
              fill="rgba(201, 42, 42, 0.22)"
              stroke="#c92a2a"
              strokeWidth="2.4"
            />
          ) : (
            <circle cx={170} cy={172} r={148} fill="rgba(201, 42, 42, 0.16)" stroke="#c92a2a" strokeWidth="2.4" />
          )}
          {Array.from({ length: 37 }, (_, i) => {
            const deg = i * 5;
            const r = (deg * Math.PI) / 180;
            const c = Math.cos(r);
            const s = Math.sin(r);
            const isMajor = deg % 10 === 0;
            const len = isMajor ? 15 : 8;
            return (
              <g key={deg}>
                <line
                  x1={170 + 160 * c}
                  y1={172 - 160 * s}
                  x2={170 + (160 - len) * c}
                  y2={172 - (160 - len) * s}
                  stroke="#1e293b"
                  strokeWidth={isMajor ? 1.2 : 0.7}
                />
                {deg % 30 === 0 && (
                  <text
                    x={170 + 132 * c}
                    y={172 - 132 * s + 3}
                    textAnchor="middle"
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="700"
                    fill="#1e293b"
                  >
                    {deg}°
                  </text>
                )}
              </g>
            );
          })}
          {/* Vertex Crosshair */}
          <line x1={156} y1={172} x2={184} y2={172} stroke="#c92a2a" strokeWidth="1.3" strokeDasharray="3 2" />
          <line x1={170} y1={158} x2={170} y2={186} stroke="#c92a2a" strokeWidth="1.3" strokeDasharray="3 2" />
          <circle cx={170} cy={172} r="4.5" fill="#7c1627" stroke="#ffffff" strokeWidth="1.5" />
          {/* Draggable Angle Arm Knob */}
          <g
            data-arm-handle="true"
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget.closest('div') as HTMLDivElement | null)?.setPointerCapture(e.pointerId);
              armDragRef.current = true;
            }}
          >
            <circle cx={rx} cy={ry} r="13" fill="rgba(201,42,42,0.18)" />
            <circle cx={rx} cy={ry} r="7.5" fill="#c92a2a" stroke="#ffffff" strokeWidth="2" />
          </g>
        </svg>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow hover:bg-red-50 hover:text-red-700"
        title="Close Protractor"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="mt-1 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 text-[11px] shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
          Angle
          <input
            type="number"
            min={1}
            max={360}
            step={1}
            value={angle}
            onChange={(e) => setAngle(Number(e.target.value))}
            className="w-14 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-bold text-[#7c1627] outline-none focus:border-[#7c1627] dark:border-slate-600 dark:bg-slate-800 dark:text-[#f1a7b3]"
          />
          <span className="font-mono text-slate-500">°</span>
        </label>
        <input
          type="range"
          min={1}
          max={360}
          step={1}
          value={clampedAngle}
          onChange={(e) => setAngle(Number(e.target.value))}
          className="w-24 accent-[#7c1627]"
        />
        <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
          Arm
          <input
            type="number"
            min={1}
            max={12}
            step={0.5}
            value={armCm}
            onChange={(e) => setArmCm(Number(e.target.value))}
            className="w-12 rounded border border-slate-300 bg-slate-50 px-1 py-0.5 font-mono text-xs font-bold outline-none focus:border-[#7c1627] dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
          <span className="font-mono text-slate-500">cm</span>
        </label>
        <label className="flex cursor-pointer items-center gap-1 text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={showLabel}
            onChange={(e) => setShowLabel(e.target.checked)}
            className="accent-[#7c1627]"
          />
          Lbl
        </label>
        <button
          type="button"
          onClick={() =>
            onDrawAngle({
              kind: 'angle',
              value: clampedAngle,
              armPx: Math.round(clampedArmCm * PX_PER_CM),
              arcOnly: true,
              originX: pos.x + 170,
              originY: pos.y + 172,
              labelText: showLabel ? `${clampedAngle}°` : undefined,
            })
          }
          title="Stamp only the curved angle arc between 2 existing lines"
          className="whitespace-nowrap rounded-lg border border-[#7c1627] bg-white px-2 py-1 text-[11px] font-bold text-[#7c1627] hover:bg-[#fcf3f5] dark:bg-slate-800 dark:text-[#f1a7b3]"
        >
          Arc Only
        </button>
        <button
          type="button"
          onClick={() =>
            onDrawAngle({
              kind: 'angle',
              value: clampedAngle,
              armPx: Math.round(clampedArmCm * PX_PER_CM),
              originX: pos.x + 170,
              originY: pos.y + 172,
              labelText: showLabel ? `${clampedAngle}°` : undefined,
            })
          }
          className="whitespace-nowrap rounded-lg bg-[#7c1627] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#61111e]"
        >
          Draw Angle
        </button>
      </div>
    </div>
  );
};

const CompassOverlay: React.FC<{
  onClose: () => void;
  onDrawCircle?: (r: number, originX?: number, originY?: number, labelText?: string, color?: string, centerDot?: boolean) => void;
  onDrawArc?: (
    r: number,
    arcDeg: number,
    startAngleDeg: number,
    originX?: number,
    originY?: number,
    labelText?: string,
    color?: string,
    centerDot?: boolean
  ) => void;
}> = ({ onClose, onDrawCircle, onDrawArc }) => {
  const [radiusCm, setRadiusCm] = useState(3);
  const [arcDeg, setArcDeg] = useState(120);
  const [startAngle, setStartAngle] = useState(0);
  const [strokeColor, setStrokeColor] = useState('#7c1627');
  const [showLabel, setShowLabel] = useState(true);
  const [centerDot, setCenterDot] = useState(true);
  const [pos, setPos] = useState({ x: 380, y: 180 });
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  const clampedCm = Math.max(0.5, Math.min(8, Number.isFinite(radiusCm) ? radiusCm : 3));
  const clampedArc = Math.max(10, Math.min(360, Number.isFinite(arcDeg) ? Math.round(arcDeg) : 120));
  const clampedStart = ((Math.round(Number.isFinite(startAngle) ? startAngle : 0) % 360) + 360) % 360;
  const radiusPx = Math.round(clampedCm * PX_PER_CM);
  const label = showLabel ? `r = ${fmtCm(clampedCm)}` : undefined;

  // Live SVG arc preview math
  const prevR = Math.max(16, Math.min(48, Math.round(clampedCm * 6)));
  const prevCx = 80;
  const prevCy = 58;
  const sRad = (clampedStart * Math.PI) / 180;
  const eRad = ((clampedStart + clampedArc) * Math.PI) / 180;
  const sx = prevCx + prevR * Math.cos(sRad);
  const sy = prevCy - prevR * Math.sin(sRad);
  const ex = prevCx + prevR * Math.cos(eRad);
  const ey = prevCy - prevR * Math.sin(eRad);
  const large = clampedArc > 180 ? 1 : 0;

  return (
    <div
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      className="no-print fixed left-0 top-0 z-40 w-[290px] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"
    >
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, input, label')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPos({ x: e.clientX - dragRef.current.dx, y: e.clientY - dragRef.current.dy });
        }}
        onPointerUp={() => (dragRef.current = null)}
        onPointerCancel={() => (dragRef.current = null)}
        className="mb-2 flex cursor-move items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100"
      >
        <span>Compass · Any Arc &amp; Circle</span>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Live Preview of Exact Arc / Circle */}
      <div className="mb-2 flex justify-center rounded-lg border border-slate-200 bg-slate-50 py-1 dark:border-slate-700 dark:bg-slate-950">
        <svg width="160" height="116" viewBox="0 0 160 116">
          <line x1="16" y1={prevCy} x2="144" y2={prevCy} stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 3" />
          <line x1={prevCx} y1="8" x2={prevCx} y2="108" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 3" />
          {clampedArc >= 360 ? (
            <circle cx={prevCx} cy={prevCy} r={prevR} fill={strokeColor} fillOpacity="0.08" stroke={strokeColor} strokeWidth="2.4" />
          ) : (
            <>
              <path
                d={`M ${sx} ${sy} A ${prevR} ${prevR} 0 ${large} 0 ${ex} ${ey}`}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <line x1={prevCx} y1={prevCy} x2={sx} y2={sy} stroke="#64748b" strokeWidth="1.2" strokeDasharray="3 2" />
              <line x1={prevCx} y1={prevCy} x2={ex} y2={ey} stroke={strokeColor} strokeWidth="1.2" strokeDasharray="3 2" />
              <circle cx={sx} cy={sy} r="3" fill="#475569" />
              <circle cx={ex} cy={ey} r="3.5" fill={strokeColor} />
            </>
          )}
          {centerDot && <circle cx={prevCx} cy={prevCy} r="3.2" fill="#c92a2a" />}
          <text x={prevCx + 6} y={110} fontSize="9" fontFamily="IBM Plex Mono,monospace" fill="#475569">
            r={fmtCm(clampedCm)} · {clampedStart}°→{(clampedStart + clampedArc) % 360}°
          </text>
        </svg>
      </div>

      {/* Radius, Start Angle, Arc Span */}
      <div className="mb-1.5 space-y-1.5 text-[11px]">
        <label className="block font-semibold text-slate-700 dark:text-slate-200">
          <div className="flex justify-between">
            <span>Radius (Size)</span>
            <span className="font-mono text-[#7c1627] dark:text-[#f1a7b3]">
              {fmtCm(clampedCm)} ({radiusPx} px)
            </span>
          </div>
          <input
            type="range"
            min={0.5}
            max={8}
            step={0.25}
            value={clampedCm}
            onChange={(e) => setRadiusCm(Number(e.target.value))}
            className="mt-0.5 w-full accent-[#7c1627]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-0.5 font-semibold text-slate-600 dark:text-slate-300">
            Start Angle (°)
            <input
              type="number"
              min={0}
              max={360}
              step={5}
              value={startAngle}
              onChange={(e) => setStartAngle(Number(e.target.value))}
              className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-xs font-bold outline-none focus:border-[#7c1627] dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="flex flex-col gap-0.5 font-semibold text-slate-600 dark:text-slate-300">
            Arc Span (°)
            <input
              type="number"
              min={10}
              max={360}
              step={5}
              value={arcDeg}
              onChange={(e) => setArcDeg(Number(e.target.value))}
              className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-xs font-bold text-[#7c1627] outline-none focus:border-[#7c1627] dark:border-slate-600 dark:bg-slate-800 dark:text-[#f1a7b3]"
            />
          </label>
        </div>

        <input
          type="range"
          min={10}
          max={360}
          step={5}
          value={clampedArc}
          onChange={(e) => setArcDeg(Number(e.target.value))}
          className="w-full accent-[#7c1627]"
        />

        <div className="flex flex-wrap gap-1">
          {[45, 60, 90, 120, 180, 270, 360].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setArcDeg(sp)}
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                clampedArc === sp
                  ? 'bg-[#7c1627] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {sp}°
            </button>
          ))}
        </div>
      </div>

      {/* Color swatches + toggles */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {GEOM_COLOR_SWATCHES.slice(0, 6).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setStrokeColor(c)}
              className={`h-4 w-4 rounded-full border-2 ${
                strokeColor === c ? 'border-slate-900 dark:border-white' : 'border-slate-300'
              }`}
              style={{ backgroundColor: c }}
              title="Arc / circle color"
            />
          ))}
          <input
            type="color"
            value={strokeColor}
            onChange={(e) => setStrokeColor(e.target.value)}
            className="h-5 w-5 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
            title="Custom color"
          />
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
        <label className="flex cursor-pointer items-center gap-1">
          <input type="checkbox" checked={showLabel} onChange={(e) => setShowLabel(e.target.checked)} className="accent-[#7c1627]" />
          Label
        </label>
        <label className="flex cursor-pointer items-center gap-1">
          <input type="checkbox" checked={centerDot} onChange={(e) => setCenterDot(e.target.checked)} className="accent-[#7c1627]" />
          Center Dot
        </label>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onDrawCircle?.(radiusPx, pos.x + 145, pos.y + 130, label, strokeColor, centerDot)}
          className="rounded-md bg-[#7c1627] px-2 py-1.5 text-[11px] font-bold text-white hover:bg-[#61111e]"
        >
          Circle 360°
        </button>
        <button
          type="button"
          onClick={() =>
            onDrawArc?.(radiusPx, clampedArc, clampedStart, pos.x + 145, pos.y + 130, label, strokeColor, centerDot)
          }
          className="rounded-md border border-[#7c1627] bg-[#fcf3f5] px-2 py-1.5 text-[11px] font-bold text-[#7c1627] hover:bg-[#f6dfe4] dark:bg-[#2a151b] dark:text-[#f1a7b3]"
        >
          Arc {clampedArc}°
        </button>
      </div>
      <div className="mt-1.5 text-center text-[10px] text-slate-400">
        Drag compass to pivot point, pick color &amp; angles, then tap draw
      </div>
    </div>
  );
};

const SpotlightOverlay: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [size, setSize] = useState(240);
  const [pos, setPos] = useState({
    x: Math.round(window.innerWidth / 2 - 120),
    y: Math.round(window.innerHeight / 2 - 120),
  });
  const modeRef = useRef<{
    type: 'move' | 'resize';
    px: number;
    py: number;
    ox: number;
    oy: number;
    cx: number;
    cy: number;
  } | null>(null);

  return (
    <div
      style={{
        width: size,
        height: size,
        transform: `translate(${pos.x}px, ${pos.y}px)`,
        boxShadow: '0 0 0 4000px rgba(10, 14, 24, 0.78)',
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        modeRef.current = {
          type: 'move',
          px: e.clientX,
          py: e.clientY,
          ox: pos.x,
          oy: pos.y,
          cx: pos.x + size / 2,
          cy: pos.y + size / 2,
        };
      }}
      onPointerMove={(e) => {
        const m = modeRef.current;
        if (!m) return;
        if (m.type === 'move') {
          setPos({ x: m.ox + e.clientX - m.px, y: m.oy + e.clientY - m.py });
        } else {
          const nextSize = Math.max(90, Math.min(700, Math.round(2 * Math.hypot(e.clientX - m.cx, e.clientY - m.cy))));
          setSize(nextSize);
          setPos({ x: m.cx - nextSize / 2, y: m.cy - nextSize / 2 });
        }
      }}
      onPointerUp={() => (modeRef.current = null)}
      className="no-print fixed left-0 top-0 z-40 cursor-move touch-none rounded-full border-2 border-white/80"
    >
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onClose}
        className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-900 shadow"
        title="Close spotlight"
      >
        <X className="h-4 w-4" />
      </button>
      <div
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.parentElement?.setPointerCapture(e.pointerId);
          modeRef.current = {
            type: 'resize',
            px: e.clientX,
            py: e.clientY,
            ox: pos.x,
            oy: pos.y,
            cx: pos.x + size / 2,
            cy: pos.y + size / 2,
          };
        }}
        className="absolute -right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full bg-[#c92a2a] text-[10px] font-bold text-white shadow"
        title="Drag to resize"
      >
        ↔
      </div>
    </div>
  );
};

const CURTAIN_THEMES = [
  { id: 'burgundy', name: 'Royal Burgundy', primary: '#6f0f20', dark: '#2d060d', accent: '#eab308', light: '#a31c34' },
  { id: 'navy', name: 'Midnight Navy', primary: '#1e3a8a', dark: '#0b1739', accent: '#cbd5e1', light: '#3b82f6' },
  { id: 'emerald', name: 'Emerald Velvet', primary: '#065f46', dark: '#022c22', accent: '#fbbf24', light: '#10b981' },
  { id: 'plum', name: 'Imperial Plum', primary: '#581c87', dark: '#250a3a', accent: '#f9a8d4', light: '#9333ea' },
  { id: 'cinema', name: 'Cinema Slate', primary: '#1f2937', dark: '#030712', accent: '#f59e0b', light: '#4b5563' },
  { id: 'rose', name: 'Crimson Rose', primary: '#9f1239', dark: '#4c0519', accent: '#fde68a', light: '#e11d48' },
];

type CurtainDesign = 'velvet' | 'solid' | 'spotlight' | 'shade';
type CurtainAnim = 'split' | 'up' | 'down' | 'fade';

const CoverOverlay: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [design, setDesign] = useState<CurtainDesign>('velvet');
  const [revealAnim, setRevealAnim] = useState<CurtainAnim>('split');
  const [themeId, setThemeId] = useState<string>('burgundy');
  const [customHex, setCustomHex] = useState<string>('');
  const [title, setTitle] = useState('Welcome to Class');
  const [subtitle, setSubtitle] = useState('Tap Open Curtain when ready');
  const [showControls, setShowControls] = useState(false);
  const [height, setHeight] = useState(Math.round(window.innerHeight * 0.72));
  const [revealing, setRevealing] = useState(false);
  const dragRef = useRef(false);

  const baseTheme = CURTAIN_THEMES.find((t) => t.id === themeId) || CURTAIN_THEMES[0];
  const primary = customHex || baseTheme.primary;
  const dark = customHex ? '#0b1120' : baseTheme.dark;
  const highlight = customHex ? primary : baseTheme.light;
  const accent = baseTheme.accent;

  // 100% OPAQUE realistic velvet folds — zero alpha stops so ZERO board content behind ever shows!
  const pleatBg = `repeating-linear-gradient(90deg, ${dark} 0px, ${primary} 16px, ${highlight} 28px, ${primary} 42px, ${dark} 58px)`;
  const shadeBg = `repeating-linear-gradient(180deg, ${dark} 0px, ${primary} 10px, ${highlight} 20px, ${primary} 30px, ${dark} 40px)`;
  const matteBg = `linear-gradient(160deg, ${dark} 0%, ${primary} 55%, ${dark} 100%)`;

  const triggerReveal = () => {
    setRevealing(true);
    window.setTimeout(() => onClose(), 850);
  };

  const settingsBar = showControls && !revealing && (
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed bottom-5 left-1/2 z-[48] flex w-[min(94vw,660px)] -translate-x-1/2 flex-col gap-2.5 rounded-2xl border border-white/20 bg-slate-950 p-3.5 text-xs text-white shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Palette className="h-3.5 w-3.5 text-amber-300" />
          {CURTAIN_THEMES.map((th) => (
            <button
              key={th.id}
              type="button"
              onClick={() => {
                setThemeId(th.id);
                setCustomHex('');
              }}
              className={`h-6 w-6 rounded-full border-2 transition ${
                !customHex && themeId === th.id ? 'scale-110 border-white ring-2 ring-amber-300/60' : 'border-white/30'
              }`}
              style={{ background: `linear-gradient(135deg, ${th.primary}, ${th.accent})` }}
              title={th.name}
            />
          ))}
          <input
            type="color"
            value={primary}
            onChange={(e) => setCustomHex(e.target.value)}
            className="h-6 w-6 cursor-pointer rounded-full border border-white/40 bg-transparent p-0"
            title="Pick Custom Curtain Color"
          />
        </div>

        <div className="flex flex-wrap gap-1">
          {(
            [
              ['velvet', 'Velvet Stage'],
              ['solid', 'Solid Matte'],
              ['spotlight', 'Spotlight'],
              ['shade', 'Roll Shade'],
            ] as Array<[CurtainDesign, string]>
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setDesign(id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                design === id ? 'bg-white text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Open Anim:</span>
        {(
          [
            ['split', 'Split ↔'],
            ['up', 'Slide Up ↑'],
            ['down', 'Drop ↓'],
            ['fade', 'Zoom Fade'],
          ] as Array<[CurtainAnim, string]>
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setRevealAnim(id)}
            className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
              revealAnim === id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Curtain title…"
          className="min-w-[140px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
        />
        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Subtitle…"
          className="min-w-[140px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
        />
      </div>
    </div>
  );

  // Classic 100% Opaque Roll-Down Shade with quick height presets
  if (design === 'shade') {
    return (
      <div className="no-print">
        <div
          style={{
            height: revealing ? 0 : height,
            backgroundColor: dark,
            backgroundImage: shadeBg,
            borderBottomColor: accent,
          }}
          onPointerMove={(e) => {
            if (!dragRef.current) return;
            setHeight(Math.max(64, Math.min(window.innerHeight - 16, e.clientY)));
          }}
          onPointerUp={() => (dragRef.current = false)}
          onPointerCancel={() => (dragRef.current = false)}
          className={`fixed left-0 right-0 top-0 z-[45] flex flex-col justify-end overflow-hidden border-b-4 shadow-2xl ${
            revealing ? 'transition-all duration-700 ease-in-out' : ''
          }`}
        >
          {/* Opaque scrim for clean legible text */}
          <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(2,6,23,0.42) 0%, rgba(2,6,23,0.18) 50%, rgba(2,6,23,0.5) 100%)' }} />

          <div className="absolute left-4 top-3 z-10 flex items-center gap-1">
            {[
              ['25%', 0.25],
              ['50%', 0.5],
              ['75%', 0.75],
              ['Full', 1],
            ].map(([lbl, frac]) => (
              <button
                key={lbl as string}
                type="button"
                onClick={() => setHeight(Math.round(window.innerHeight * (frac as number)))}
                className="rounded-lg border border-white/20 bg-slate-950/90 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="absolute right-4 top-3 z-10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowControls((s) => !s)}
              className="rounded-lg border border-white/20 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {showControls ? 'Hide Style' : 'Style / Color'}
            </button>
            <button
              type="button"
              onClick={triggerReveal}
              className="rounded-lg px-3.5 py-1 text-xs font-extrabold text-slate-950 shadow-lg"
              style={{ backgroundColor: accent }}
            >
              Reveal All
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/20 bg-slate-950/90 p-1.5 text-white hover:bg-red-600"
              title="Close Curtain"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative z-10 mx-auto mb-12 px-4 text-center text-white">
            <div className="text-3xl font-extrabold tracking-tight drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)] sm:text-4xl">
              {title}
            </div>
            {subtitle && (
              <div className="mt-1.5 text-sm font-medium text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]">
                {subtitle}
              </div>
            )}
          </div>

          <div
            onPointerDown={(e) => {
              e.currentTarget.parentElement?.setPointerCapture(e.pointerId);
              dragRef.current = true;
            }}
            className="relative z-10 mx-auto -mb-3.5 flex h-9 w-52 cursor-ns-resize touch-none items-center justify-center rounded-full border-2 border-slate-950/30 text-[11px] font-extrabold text-slate-950 shadow-2xl"
            style={{ backgroundColor: accent }}
          >
            ⇅ Drag Shade (পর্দা)
          </div>
        </div>
        {settingsBar}
      </div>
    );
  }

  // 100% Opaque Theatrical Velvet / Solid Matte / Spotlight Split Curtains
  const isSolid = design === 'solid';
  const isSpotlight = design === 'spotlight';
  const leftAnimClass = !revealing
    ? 'translate-x-0 translate-y-0 opacity-100 scale-100'
    : revealAnim === 'up'
    ? '-translate-y-full'
    : revealAnim === 'down'
    ? 'translate-y-full'
    : revealAnim === 'fade'
    ? 'scale-105 opacity-0'
    : '-translate-x-full';
  const rightAnimClass = !revealing
    ? 'translate-x-0 translate-y-0 opacity-100 scale-100'
    : revealAnim === 'up'
    ? '-translate-y-full'
    : revealAnim === 'down'
    ? 'translate-y-full'
    : revealAnim === 'fade'
    ? 'scale-105 opacity-0'
    : 'translate-x-full';

  return (
    <div className="no-print pointer-events-auto fixed inset-0 z-[45] overflow-hidden">
      {/* Left Solid Panel — solid backgroundColor ALWAYS guarantees zero bleed-through */}
      <div
        className={`fixed inset-y-0 left-0 w-1/2 overflow-hidden shadow-2xl transition-all duration-[850ms] ease-[cubic-bezier(0.77,0,0.175,1)] ${leftAnimClass}`}
        style={{
          backgroundColor: dark,
          backgroundImage: isSolid ? matteBg : pleatBg,
          borderRight: `2px solid ${accent}`,
        }}
      >
        {/* Subtle top-to-bottom fabric shadow for realistic depth (never transparent to board!) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isSolid
              ? 'radial-gradient(circle at 80% 45%, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.35) 100%)'
              : 'linear-gradient(180deg, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0.18) 72%, rgba(0,0,0,0.58) 100%)',
          }}
        />
        {isSolid && (
          <div
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
        )}
        {!isSolid && (
          <>
            <div
              className="pointer-events-none absolute right-6 top-1/2 h-24 w-4 -translate-y-1/2 rounded-full border border-black/30 shadow-xl"
              style={{ background: `linear-gradient(180deg, ${accent}, #78350f, ${accent})` }}
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5"
              style={{ backgroundColor: accent }}
            />
          </>
        )}
      </div>

      {/* Right Solid Panel */}
      <div
        className={`fixed inset-y-0 right-0 w-1/2 overflow-hidden shadow-2xl transition-all duration-[850ms] ease-[cubic-bezier(0.77,0,0.175,1)] ${rightAnimClass}`}
        style={{
          backgroundColor: dark,
          backgroundImage: isSolid ? matteBg : pleatBg,
          borderLeft: `2px solid ${accent}`,
        }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isSolid
              ? 'radial-gradient(circle at 20% 45%, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.35) 100%)'
              : 'linear-gradient(180deg, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0.18) 72%, rgba(0,0,0,0.58) 100%)',
          }}
        />
        {isSolid && (
          <div
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
        )}
        {!isSolid && (
          <>
            <div
              className="pointer-events-none absolute left-6 top-1/2 h-24 w-4 -translate-y-1/2 rounded-full border border-black/30 shadow-xl"
              style={{ background: `linear-gradient(180deg, ${accent}, #78350f, ${accent})` }}
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5"
              style={{ backgroundColor: accent }}
            />
          </>
        )}
      </div>

      {/* Rich Solid Top Valance Bar for Velvet Stage */}
      {design === 'velvet' && (
        <div
          className={`fixed left-0 right-0 top-0 h-14 shadow-2xl transition-transform duration-700 ${
            revealing ? '-translate-y-full' : 'translate-y-0'
          }`}
          style={{
            backgroundColor: dark,
            backgroundImage: `linear-gradient(180deg, ${dark} 0%, ${primary} 85%, ${accent} 100%)`,
            borderBottom: `3px solid ${accent}`,
          }}
        />
      )}

      {/* Stage Spotlight Glow */}
      {isSpotlight && !revealing && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 44%, rgba(254,240,138,0.22) 0%, rgba(0,0,0,0.12) 40%, rgba(0,0,0,0.72) 100%)',
          }}
        />
      )}

      {/* Crisp Top Right Action Pill */}
      {!revealing && (
        <div className="fixed right-4 top-3.5 z-[48] flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowControls((s) => !s)}
            className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-white shadow-lg hover:bg-slate-800"
          >
            <Palette className="h-3.5 w-3.5 text-amber-300" />
            {showControls ? 'Hide Style' : 'Style / Color'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/25 bg-slate-950/90 p-1.5 text-white shadow-lg hover:bg-red-600"
            title="Close Curtain"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Center Grand Title Plaque & Reveal Trigger */}
      <div
        className={`fixed inset-0 z-[46] flex flex-col items-center justify-center px-6 text-center text-white transition-all duration-500 ${
          revealing ? 'pointer-events-none scale-105 opacity-0' : 'opacity-100'
        }`}
      >
        <div
          className="flex max-w-xl flex-col items-center gap-3.5 rounded-3xl border border-white/15 px-8 py-7 shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
          style={{ backgroundColor: `${dark}f2` }}
        >
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg"
            style={{ backgroundColor: accent, color: '#0f172a' }}
          >
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            {title}
          </h2>
          {subtitle && (
            <p className="max-w-md text-sm font-medium text-white/80 sm:text-base">
              {subtitle}
            </p>
          )}
          <button
            type="button"
            onClick={triggerReveal}
            className="mt-1 rounded-2xl px-8 py-3 text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-xl transition hover:scale-105 active:scale-95"
            style={{ background: `linear-gradient(135deg, ${accent}, #fef08a)` }}
          >
            Open Curtain (পর্দা খুলুন)
          </button>
        </div>
      </div>

      {settingsBar}
    </div>
  );
};

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(523.25, ctx.currentTime + 0.4);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // ignore audio block
  }
}

const TimerOverlay: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = useState<'timer' | 'clock' | 'stopwatch' | 'score'>('timer');
  const [now, setNow] = useState(() => new Date());
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const [swSeconds, setSwSeconds] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [pos, setPos] = useState({ x: 24, y: 110 });
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          playChime();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!swRunning) return;
    const id = setInterval(() => setSwSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [swRunning]);

  const fmt = (total: number) =>
    `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

  return (
    <div
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      className="no-print fixed left-0 top-0 z-40 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
    >
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPos({ x: e.clientX - dragRef.current.dx, y: e.clientY - dragRef.current.dy });
        }}
        onPointerUp={() => (dragRef.current = null)}
        className="mb-2 flex cursor-move items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300"
      >
        <span>Timer · Clock · Scoreboard</span>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mb-2.5 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-0.5 text-[10px] font-semibold dark:bg-slate-800">
        {(
          [
            ['timer', 'Timer'],
            ['clock', 'Clock'],
            ['stopwatch', 'Stopw.'],
            ['score', 'Score'],
          ] as const
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md py-1 ${tab === id ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'}`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'clock' && (
        <div className="py-3 text-center">
          <div className="tabular-nums font-mono text-3xl font-bold text-[#7c1627] dark:text-[#f1a7b3]">
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          </div>
        </div>
      )}

      {tab === 'timer' && (
        <>
          <div
            className={`tabular-nums mb-2.5 text-center font-mono text-4xl font-semibold ${
              secondsLeft === 0 ? 'animate-pulse text-red-600' : 'text-[#7c1627] dark:text-[#f1a7b3]'
            }`}
          >
            {fmt(secondsLeft)}
          </div>
          <div className="mb-2 grid grid-cols-4 gap-1 text-[11px]">
            {[60, 180, 300, 600].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(sec);
                }}
                className="rounded border border-slate-200 py-1 font-mono hover:border-[#7c1627] dark:border-slate-700"
              >
                {sec / 60}m
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex flex-1 items-center justify-center gap-1 rounded-md bg-[#7c1627] py-1.5 text-xs font-medium text-white hover:bg-[#61111e]"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(300);
              }}
              className="flex items-center justify-center rounded-md border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}

      {tab === 'stopwatch' && (
        <>
          <div className="tabular-nums mb-3 text-center font-mono text-4xl font-semibold text-[#7c1627] dark:text-[#f1a7b3]">
            {fmt(swSeconds)}
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setSwRunning((r) => !r)}
              className="flex flex-1 items-center justify-center gap-1 rounded-md bg-[#7c1627] py-1.5 text-xs font-medium text-white hover:bg-[#61111e]"
            >
              {swRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {swRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSwRunning(false);
                setSwSeconds(0);
              }}
              className="flex items-center justify-center rounded-md border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}

      {tab === 'score' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-2 text-center dark:border-blue-900/60 dark:bg-blue-950/30">
              <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">Team A</div>
              <div className="my-1 font-mono text-3xl font-extrabold text-blue-800 dark:text-blue-200">{scoreA}</div>
              <div className="flex justify-center gap-1">
                <button
                  type="button"
                  onClick={() => setScoreA((v) => Math.max(0, v - 1))}
                  className="rounded border border-blue-200 bg-white px-2 py-0.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-slate-800 dark:text-blue-200"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => { setScoreA((v) => v + 1); playChime(); }}
                  className="rounded bg-blue-600 px-2 py-0.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  +1
                </button>
              </div>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2 text-center dark:border-rose-900/60 dark:bg-rose-950/30">
              <div className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">Team B</div>
              <div className="my-1 font-mono text-3xl font-extrabold text-rose-800 dark:text-rose-200">{scoreB}</div>
              <div className="flex justify-center gap-1">
                <button
                  type="button"
                  onClick={() => setScoreB((v) => Math.max(0, v - 1))}
                  className="rounded border border-rose-200 bg-white px-2 py-0.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-800 dark:text-rose-200"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => { setScoreB((v) => v + 1); playChime(); }}
                  className="rounded bg-rose-600 px-2 py-0.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  +1
                </button>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { setScoreA(0); setScoreB(0); }}
            className="flex w-full items-center justify-center gap-1 rounded-md border border-slate-200 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Scores
          </button>
        </div>
      )}
    </div>
  );
};

const MagnifierBar: React.FC<{
  zoom: number;
  onZoomChange: (z: number) => void;
  onClose: () => void;
}> = ({ zoom, onZoomChange, onClose }) => (
  <div className="no-print fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
      Zoom Lens
    </span>
    <input
      type="range"
      min={0.6}
      max={2.6}
      step={0.1}
      value={zoom}
      onChange={(e) => onZoomChange(Number(e.target.value))}
      className="w-36 accent-[#7c1627]"
    />
    <span className="tabular-nums w-12 text-right font-mono text-xs font-semibold text-[#7c1627] dark:text-[#f1a7b3]">
      {Math.round(zoom * 100)}%
    </span>
    <button
      type="button"
      onClick={() => onZoomChange(1)}
      className="rounded border border-slate-200 px-2 py-0.5 text-[11px] hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
    >
      100%
    </button>
    <button
      type="button"
      onClick={onClose}
      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      <X className="h-3.5 w-3.5" />
    </button>
  </div>
);
