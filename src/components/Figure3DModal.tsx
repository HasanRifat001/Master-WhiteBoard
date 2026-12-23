import React, { useMemo, useRef, useState } from 'react';
import { Box, Check, RotateCcw, X } from 'lucide-react';
import { ShapeKind } from '../types';
import { svgToDataUrl } from '../lib/inkEngine';

export type Figure3DKind =
  | 'cube'
  | 'cuboid'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'pyramid'
  | 'prism';

interface Figure3DModalProps {
  open: boolean;
  initialShape?: ShapeKind;
  initialColor?: string;
  onStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onClose: () => void;
}

const FIGURES: Array<{ id: Figure3DKind; label: string; bn: string; formula: string }> = [
  { id: 'cube', label: 'Cube', bn: 'ঘনক', formula: 'V = a³ · A = 6a²' },
  { id: 'cuboid', label: 'Cuboid', bn: 'আয়তঘনক', formula: 'V = lwh · A = 2(lw+lh+wh)' },
  { id: 'sphere', label: 'Sphere', bn: 'গোলক', formula: 'V = ⁴⁄₃πr³ · A = 4πr²' },
  { id: 'cylinder', label: 'Cylinder', bn: 'সিলিন্ডার', formula: 'V = πr²h · A = 2πr(r+h)' },
  { id: 'cone', label: 'Cone', bn: 'কোণক', formula: 'V = ⅓πr²h · l = √(r²+h²)' },
  { id: 'pyramid', label: 'Pyramid', bn: 'পিরামিড', formula: 'V = ⅓Bh' },
  { id: 'prism', label: 'Tri-Prism', bn: 'ত্রিভুজ প্রিজম', formula: 'V = ½bhl' },
];

const COLORS = ['#1d4ed8', '#7c1627', '#15803d', '#d97706', '#6d28d9', '#0f172a', '#0891b2'];

function map2Dto3D(shape?: ShapeKind): Figure3DKind {
  if (shape === 'circle' || shape === 'ellipse') return 'sphere';
  if (shape === 'tri' || shape === 'rtri') return 'cone';
  if (shape === 'para' || shape === 'trap') return 'prism';
  if (shape === 'rect') return 'cube';
  return 'cube';
}

type Vec3 = [number, number, number];

function rotatePoint([x, y, z]: Vec3, rx: number, ry: number): Vec3 {
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;
  return [x1, y2, z2];
}

function project(v: Vec3, cx: number, cy: number, scale: number): [number, number, number] {
  const persp = 4.6 / (4.6 - v[2]);
  return [cx + v[0] * scale * persp, cy - v[1] * scale * persp, v[2]];
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function build3DSvg(
  kind: Figure3DKind,
  rotXDeg: number,
  rotYDeg: number,
  color: string,
  shaded: boolean,
  showLabels: boolean,
  depthScale: number
): string {
  const W = 360;
  const H = 320;
  const cx = W / 2;
  const cy = H / 2 - 6;
  const scale = 88;
  const rx = (rotXDeg * Math.PI) / 180;
  const ry = (rotYDeg * Math.PI) / 180;

  const p = (v: Vec3) => project(rotatePoint(v, rx, ry), cx, cy, scale);
  const parts: string[] = [];

  const drawFaces = (verts: Vec3[], faces: number[][]) => {
    const projected = verts.map(p);
    const ordered = faces
      .map((f) => ({
        f,
        z: f.reduce((acc, idx) => acc + projected[idx][2], 0) / f.length,
      }))
      .sort((a, b) => a.z - b.z);

    ordered.forEach(({ f, z }, i) => {
      const pts = f.map((idx) => `${projected[idx][0].toFixed(1)},${projected[idx][1].toFixed(1)}`).join(' ');
      const shadeAlpha = shaded ? 0.14 + Math.min(0.32, Math.max(0, (z + 1.2) * 0.14)) + (i % 2) * 0.04 : 0;
      parts.push(
        `<polygon points="${pts}" fill="${shaded ? hexToRgba(color, shadeAlpha) : 'none'}" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" />`
      );
    });
  };

  if (kind === 'cube' || kind === 'cuboid') {
    const sx = kind === 'cuboid' ? 1.25 : 0.85;
    const sy = 0.85;
    const sz = kind === 'cuboid' ? 0.72 * depthScale : 0.85 * depthScale;
    const v: Vec3[] = [
      [-sx, -sy, -sz], [sx, -sy, -sz], [sx, sy, -sz], [-sx, sy, -sz],
      [-sx, -sy, sz], [sx, -sy, sz], [sx, sy, sz], [-sx, sy, sz],
    ];
    const faces = [
      [0, 1, 2, 3], [4, 5, 6, 7],
      [0, 1, 5, 4], [2, 3, 7, 6],
      [1, 2, 6, 5], [0, 3, 7, 4],
    ];
    drawFaces(v, faces);
    if (showLabels) {
      const a = p([0, -sy - 0.16, sz]);
      const h = p([sx + 0.18, 0, sz]);
      parts.push(`<text x="${a[0].toFixed(1)}" y="${a[1].toFixed(1)}" font-size="14" font-weight="700" fill="${color}" text-anchor="middle">${kind === 'cuboid' ? 'l' : 'a'}</text>`);
      parts.push(`<text x="${h[0].toFixed(1)}" y="${h[1].toFixed(1)}" font-size="14" font-weight="700" fill="${color}" text-anchor="middle">${kind === 'cuboid' ? 'h' : 'a'}</text>`);
    }
  } else if (kind === 'pyramid') {
    const s = 0.95 * Math.max(0.7, depthScale * 0.9);
    const v: Vec3[] = [
      [-s, -0.75, -s], [s, -0.75, -s], [s, -0.75, s], [-s, -0.75, s],
      [0, 1.05, 0],
    ];
    drawFaces(v, [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]);
    if (showLabels) {
      const top = p([0, 1.05, 0]);
      const base = p([0, -0.75, 0]);
      parts.push(`<line x1="${top[0].toFixed(1)}" y1="${top[1].toFixed(1)}" x2="${base[0].toFixed(1)}" y2="${base[1].toFixed(1)}" stroke="${color}" stroke-width="1.4" stroke-dasharray="5,4"/>`);
      parts.push(`<text x="${((top[0] + base[0]) / 2 + 12).toFixed(1)}" y="${((top[1] + base[1]) / 2).toFixed(1)}" font-size="14" font-weight="700" fill="${color}">h</text>`);
    }
  } else if (kind === 'prism') {
    const z = 0.95 * depthScale;
    const v: Vec3[] = [
      [-0.95, -0.7, -z], [0.95, -0.7, -z], [0, 0.9, -z],
      [-0.95, -0.7, z], [0.95, -0.7, z], [0, 0.9, z],
    ];
    drawFaces(v, [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]]);
    if (showLabels) {
      const len = p([0.95, -0.82, 0]);
      parts.push(`<text x="${len[0].toFixed(1)}" y="${len[1].toFixed(1)}" font-size="14" font-weight="700" fill="${color}">l</text>`);
    }
  } else if (kind === 'cylinder') {
    const segs = 28;
    const r = 0.78;
    const h = 0.92 * depthScale;
    const topPts: [number, number, number][] = [];
    const botPts: [number, number, number][] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      topPts.push(p([Math.cos(a) * r, h, Math.sin(a) * r]));
      botPts.push(p([Math.cos(a) * r, -h, Math.sin(a) * r]));
    }
    if (shaded) {
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        const zAvg = (topPts[i][2] + botPts[i][2] + topPts[j][2] + botPts[j][2]) / 4;
        if (zAvg < 0) continue;
        parts.push(
          `<polygon points="${topPts[i][0].toFixed(1)},${topPts[i][1].toFixed(1)} ${topPts[j][0].toFixed(1)},${topPts[j][1].toFixed(1)} ${botPts[j][0].toFixed(1)},${botPts[j][1].toFixed(1)} ${botPts[i][0].toFixed(1)},${botPts[i][1].toFixed(1)}" fill="${hexToRgba(color, 0.14 + zAvg * 0.14)}" stroke="none"/>`
        );
      }
    }
    const topD = topPts.map((pt) => `${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(' ');
    const botD = botPts.map((pt) => `${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(' ');
    const leftIdx = topPts.reduce((best, pt, idx) => (pt[0] < topPts[best][0] ? idx : best), 0);
    const rightIdx = topPts.reduce((best, pt, idx) => (pt[0] > topPts[best][0] ? idx : best), 0);
    parts.push(`<polygon points="${botD}" fill="${shaded ? hexToRgba(color, 0.12) : 'none'}" stroke="${color}" stroke-width="2" stroke-dasharray="4,3"/>`);
    parts.push(`<polygon points="${topD}" fill="${shaded ? hexToRgba(color, 0.28) : 'none'}" stroke="${color}" stroke-width="2.3"/>`);
    parts.push(`<line x1="${topPts[leftIdx][0].toFixed(1)}" y1="${topPts[leftIdx][1].toFixed(1)}" x2="${botPts[leftIdx][0].toFixed(1)}" y2="${botPts[leftIdx][1].toFixed(1)}" stroke="${color}" stroke-width="2.3"/>`);
    parts.push(`<line x1="${topPts[rightIdx][0].toFixed(1)}" y1="${topPts[rightIdx][1].toFixed(1)}" x2="${botPts[rightIdx][0].toFixed(1)}" y2="${botPts[rightIdx][1].toFixed(1)}" stroke="${color}" stroke-width="2.3"/>`);
    if (showLabels) {
      const tc = p([0, h, 0]);
      const tr = p([r, h, 0]);
      parts.push(`<line x1="${tc[0].toFixed(1)}" y1="${tc[1].toFixed(1)}" x2="${tr[0].toFixed(1)}" y2="${tr[1].toFixed(1)}" stroke="${color}" stroke-width="1.6"/>`);
      parts.push(`<text x="${((tc[0] + tr[0]) / 2).toFixed(1)}" y="${(tc[1] - 6).toFixed(1)}" font-size="14" font-weight="700" fill="${color}" text-anchor="middle">r</text>`);
      parts.push(`<text x="${(topPts[rightIdx][0] + 12).toFixed(1)}" y="${cy.toFixed(1)}" font-size="14" font-weight="700" fill="${color}">h</text>`);
    }
  } else if (kind === 'cone') {
    const segs = 28;
    const r = 0.88;
    const apex = p([0, 1.05 * Math.max(0.75, depthScale), 0]);
    const botPts: [number, number, number][] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      botPts.push(p([Math.cos(a) * r, -0.78, Math.sin(a) * r]));
    }
    const leftIdx = botPts.reduce((best, pt, idx) => (pt[0] < botPts[best][0] ? idx : best), 0);
    const rightIdx = botPts.reduce((best, pt, idx) => (pt[0] > botPts[best][0] ? idx : best), 0);
    const botD = botPts.map((pt) => `${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(' ');
    parts.push(`<polygon points="${botD}" fill="${shaded ? hexToRgba(color, 0.16) : 'none'}" stroke="${color}" stroke-width="2" stroke-dasharray="4,3"/>`);
    if (shaded) {
      parts.push(`<polygon points="${apex[0].toFixed(1)},${apex[1].toFixed(1)} ${botPts[leftIdx][0].toFixed(1)},${botPts[leftIdx][1].toFixed(1)} ${botPts[rightIdx][0].toFixed(1)},${botPts[rightIdx][1].toFixed(1)}" fill="${hexToRgba(color, 0.22)}" stroke="none"/>`);
    }
    parts.push(`<line x1="${apex[0].toFixed(1)}" y1="${apex[1].toFixed(1)}" x2="${botPts[leftIdx][0].toFixed(1)}" y2="${botPts[leftIdx][1].toFixed(1)}" stroke="${color}" stroke-width="2.3"/>`);
    parts.push(`<line x1="${apex[0].toFixed(1)}" y1="${apex[1].toFixed(1)}" x2="${botPts[rightIdx][0].toFixed(1)}" y2="${botPts[rightIdx][1].toFixed(1)}" stroke="${color}" stroke-width="2.3"/>`);
    if (showLabels) {
      const center = p([0, -0.78, 0]);
      parts.push(`<line x1="${apex[0].toFixed(1)}" y1="${apex[1].toFixed(1)}" x2="${center[0].toFixed(1)}" y2="${center[1].toFixed(1)}" stroke="${color}" stroke-width="1.4" stroke-dasharray="5,4"/>`);
      parts.push(`<text x="${(center[0] + 10).toFixed(1)}" y="${((apex[1] + center[1]) / 2).toFixed(1)}" font-size="14" font-weight="700" fill="${color}">h</text>`);
      parts.push(`<line x1="${center[0].toFixed(1)}" y1="${center[1].toFixed(1)}" x2="${botPts[rightIdx][0].toFixed(1)}" y2="${botPts[rightIdx][1].toFixed(1)}" stroke="${color}" stroke-width="1.5"/>`);
      parts.push(`<text x="${((center[0] + botPts[rightIdx][0]) / 2).toFixed(1)}" y="${(center[1] + 16).toFixed(1)}" font-size="14" font-weight="700" fill="${color}">r</text>`);
    }
  } else if (kind === 'sphere') {
    const rPx = 92 * Math.max(0.75, Math.min(1.15, depthScale));
    const gradId = `sph_${color.replace('#', '')}`;
    parts.push(`<defs><radialGradient id="${gradId}" cx="35%" cy="32%" r="70%"><stop offset="0%" stop-color="#ffffff" stop-opacity="${shaded ? '0.88' : '0'}"/><stop offset="45%" stop-color="${color}" stop-opacity="${shaded ? '0.28' : '0'}"/><stop offset="100%" stop-color="${color}" stop-opacity="${shaded ? '0.62' : '0'}"/></radialGradient></defs>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${rPx}" fill="url(#${gradId})" stroke="${color}" stroke-width="2.4"/>`);
    // Latitude & Longitude wireframe arcs
    const eqPts: string[] = [];
    const merPts: string[] = [];
    const segs = 32;
    const rad = rPx / scale;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const e = p([Math.cos(a) * rad, 0, Math.sin(a) * rad]);
      const m = p([0, Math.sin(a) * rad, Math.cos(a) * rad]);
      eqPts.push(`${e[0].toFixed(1)},${e[1].toFixed(1)}`);
      merPts.push(`${m[0].toFixed(1)},${m[1].toFixed(1)}`);
    }
    parts.push(`<polyline points="${eqPts.join(' ')}" fill="none" stroke="${color}" stroke-width="1.3" stroke-dasharray="5,4" opacity="0.8"/>`);
    parts.push(`<polyline points="${merPts.join(' ')}" fill="none" stroke="${color}" stroke-width="1.2" stroke-dasharray="4,4" opacity="0.55"/>`);
    if (showLabels) {
      parts.push(`<line x1="${cx}" y1="${cy}" x2="${cx + rPx}" y2="${cy}" stroke="${color}" stroke-width="1.6"/>`);
      parts.push(`<circle cx="${cx}" cy="${cy}" r="3" fill="${color}"/>`);
      parts.push(`<text x="${cx + rPx * 0.5}" y="${cy - 8}" font-size="14" font-weight="700" fill="${color}" text-anchor="middle">r</text>`);
    }
  }

  const meta = FIGURES.find((f) => f.id === kind)!;
  parts.push(
    `<text x="${cx}" y="${H - 12}" font-size="13" font-family="IBM Plex Mono, monospace" font-weight="700" fill="#334155" text-anchor="middle">${meta.label} · ${meta.formula}</text>`
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>`;
}

export const Figure3DModal: React.FC<Figure3DModalProps> = ({
  open,
  initialShape,
  initialColor,
  onStamp,
  onClose,
}) => {
  const [kind, setKind] = useState<Figure3DKind>(() => map2Dto3D(initialShape));
  const [rotX, setRotX] = useState(22);
  const [rotY, setRotY] = useState(-32);
  const [color, setColor] = useState(initialColor && initialColor !== '#ffffff' ? initialColor : '#7c1627');
  const [shaded, setShaded] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [depthScale, setDepthScale] = useState(1);
  const dragRef = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null);

  const svg = useMemo(
    () => build3DSvg(kind, rotX, rotY, color, shaded, showLabels, depthScale),
    [kind, rotX, rotY, color, shaded, showLabels, depthScale]
  );

  if (!open) return null;

  const activeMeta = FIGURES.find((f) => f.id === kind)!;

  return (
    <div className="no-print fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[2px]">
      <div className="flex max-h-[92vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]">
              <Box className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                2D → 3D Figure Converter
              </h3>
              <p className="text-[11px] text-slate-500">
                Drag figure to rotate in 3D, then stamp onto board
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="thin-scroll space-y-3 overflow-y-auto p-4">
          {/* 3D Figure Picker */}
          <div className="flex flex-wrap gap-1.5">
            {FIGURES.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setKind(f.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  kind === f.id
                    ? 'border-[#7c1627] bg-[#7c1627] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#7c1627]/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {f.label} <span className="opacity-75">({f.bn})</span>
              </button>
            ))}
          </div>

          {/* Interactive Drag-to-Rotate Preview */}
          <div
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = { x: e.clientX, y: e.clientY, rx: rotX, ry: rotY };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              setRotY(dragRef.current.ry + dx * 0.7);
              setRotX(Math.max(-75, Math.min(75, dragRef.current.rx + dy * 0.7)));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            className="relative flex h-[280px] cursor-grab touch-none select-none items-center justify-center rounded-xl border border-slate-200 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:16px_16px] active:cursor-grabbing dark:border-slate-700 dark:bg-slate-950"
          >
            <img
              src={svgToDataUrl(svg)}
              alt={`${activeMeta.label} 3D preview`}
              draggable={false}
              className="pointer-events-none h-full max-h-[265px] w-auto object-contain"
            />
            <button
              type="button"
              onClick={() => {
                setRotX(22);
                setRotY(-32);
                setDepthScale(1);
              }}
              className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/90 px-2 py-1 text-[10px] font-semibold text-slate-600 shadow-xs hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <RotateCcw className="h-3 w-3" /> Reset Angle
            </button>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-800/50">
            <label className="space-y-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>Tilt (X): {Math.round(rotX)}°</span>
              <input
                type="range"
                min={-75}
                max={75}
                value={rotX}
                onChange={(e) => setRotX(Number(e.target.value))}
                className="w-full accent-[#7c1627]"
              />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>Spin (Y): {Math.round(rotY)}°</span>
              <input
                type="range"
                min={-180}
                max={180}
                value={rotY}
                onChange={(e) => setRotY(Number(e.target.value))}
                className="w-full accent-[#7c1627]"
              />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>Depth / Height: {depthScale.toFixed(2)}×</span>
              <input
                type="range"
                min={0.65}
                max={1.45}
                step={0.05}
                value={depthScale}
                onChange={(e) => setDepthScale(Number(e.target.value))}
                className="w-full accent-[#7c1627]"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={shaded}
                  onChange={(e) => setShaded(e.target.checked)}
                  className="accent-[#7c1627]"
                />
                Shaded
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                  className="accent-[#7c1627]"
                />
                Labels (r, h, a)
              </label>
            </div>
          </div>

          {/* Color picker + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    color === hex ? 'scale-110 border-slate-900 dark:border-white' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-transparent"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onStamp(svgToDataUrl(svg), 340, 300, `${activeMeta.label} 3D`);
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-xl bg-[#7c1627] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#61111e]"
            >
              <Check className="h-4 w-4" />
              Stamp 3D on Board
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
