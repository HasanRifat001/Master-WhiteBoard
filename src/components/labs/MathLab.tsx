import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Maximize2, Minimize2, Plus, Trash2, X } from 'lucide-react';
import { InkStroke, PALETTE } from '../../types';
import { svgToDataUrl } from '../../lib/inkEngine';
import { evaluateMath } from '../../lib/mathEval';
import { uid } from '../../lib/db';

interface MathLabProps {
  panel: 'graph' | 'geom3d';
  boardW: number;
  boardH: number;
  initialExpr?: string;
  pageText?: string;
  darkInkBg?: boolean;
  hasGraph?: boolean;
  onRemoveGraphs?: () => void;
  onAddStrokes: (strokes: InkStroke[]) => void;
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onClose: () => void;
}

interface GraphPlot {
  id: string;
  expr: string;
  color: string;
  visible: boolean;
}

const PLOT_COLORS = ['#c92a2a', '#2563eb', '#16a34a', '#9333ea', '#ea580c', '#0891b2', '#d97706', '#e11d48'];

function escSvgText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Extracts likely plottable y = f(x) equations from written page notes.
 */
export function extractEquationsFromText(text: string): string[] {
  const found: string[] = [];
  const lines = text.split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    const m = /(?:y|f\(x\))\s*=\s*([0-9a-zA-Z_+\-*/^().\sπ√²³–−×÷]+)/i.exec(line);
    if (m && m[1]) {
      const cleaned = m[1]
        .replace(/²/g, '^2')
        .replace(/³/g, '^3')
        .replace(/[–−]/g, '-')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/[,;.]$/, '')
        .trim();
      if (cleaned && /[xX]/.test(cleaned) && !found.includes(cleaned)) {
        found.push(cleaned);
      }
    }
  }
  return found.slice(0, 6);
}

type SolidKind =
  | 'cuboid'
  | 'cylinder'
  | 'cone'
  | 'sphere'
  | 'hemisphere'
  | 'triPyramid'
  | 'rectPyramid';

const SOLIDS: Array<{ id: SolidKind; label: string; vol: string; area: string }> = [
  { id: 'cuboid', label: 'Cuboid', vol: 'V = l · w · h', area: 'A = 2(lw + lh + wh)' },
  { id: 'cylinder', label: 'Cylinder', vol: 'V = πr²h', area: 'A = 2πr(r + h)' },
  { id: 'cone', label: 'Cone', vol: 'V = ⅓πr²h', area: 'A = πr(r + l)' },
  { id: 'sphere', label: 'Sphere', vol: 'V = ⁴⁄₃πr³', area: 'A = 4πr²' },
  { id: 'hemisphere', label: 'Hemisphere', vol: 'V = ⅔πr³', area: 'A = 3πr²' },
  { id: 'triPyramid', label: 'Triangular Pyramid', vol: 'V = ⅓Bh', area: 'A = B + Lateral' },
  { id: 'rectPyramid', label: 'Rectangular Pyramid', vol: 'V = ⅓lwh', area: 'A = lw + Lateral' },
];

interface DiagramStamp {
  id: string;
  label: string;
  group: '2D' | '3D';
  w: number;
  h: number;
  svg: string;
}

const DIAGRAM_STAMPS: DiagramStamp[] = [
  {
    id: 'parallelogram',
    label: 'Parallelogram',
    group: '2D',
    w: 260,
    h: 160,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="160" viewBox="0 0 260 160">
      <polygon points="55,35 230,35 195,125 20,125" fill="#fcf3f5" stroke="#7c1627" stroke-width="3"/>
      <line x1="55" y1="35" x2="55" y2="125" stroke="#475569" stroke-width="1.8" stroke-dasharray="5,4"/>
      <rect x="55" y="113" width="12" height="12" fill="none" stroke="#475569" stroke-width="1.5"/>
      <text x="125" y="146" font-size="13" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">Area = b × h</text>
      <text x="42" y="84" font-size="12" font-family="IBM Plex Mono,monospace" fill="#475569">h</text>
      <text x="115" y="119" font-size="12" font-family="IBM Plex Mono,monospace" fill="#7c1627">b</text>
    </svg>`,
  },
  {
    id: 'rhombus',
    label: 'Rhombus',
    group: '2D',
    w: 240,
    h: 170,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="170" viewBox="0 0 240 170">
      <polygon points="120,18 215,82 120,146 25,82" fill="#fcf3f5" stroke="#7c1627" stroke-width="3"/>
      <line x1="120" y1="18" x2="120" y2="146" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="5,4"/>
      <line x1="25" y1="82" x2="215" y2="82" stroke="#16a34a" stroke-width="1.8" stroke-dasharray="5,4"/>
      <text x="120" y="164" font-size="12" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">Area = ½ d₁ · d₂</text>
    </svg>`,
  },
  {
    id: 'trapezium',
    label: 'Trapezium',
    group: '2D',
    w: 260,
    h: 165,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="165" viewBox="0 0 260 165">
      <polygon points="75,32 185,32 230,126 30,126" fill="#fcf3f5" stroke="#7c1627" stroke-width="3"/>
      <line x1="75" y1="32" x2="75" y2="126" stroke="#475569" stroke-width="1.8" stroke-dasharray="5,4"/>
      <text x="130" y="24" font-size="12" font-family="IBM Plex Mono,monospace" text-anchor="middle" fill="#7c1627">a</text>
      <text x="130" y="142" font-size="12" font-family="IBM Plex Mono,monospace" text-anchor="middle" fill="#7c1627">b</text>
      <text x="61" y="84" font-size="12" font-family="IBM Plex Mono,monospace" fill="#475569">h</text>
      <text x="130" y="159" font-size="12" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">A = ½(a + b)h</text>
    </svg>`,
  },
  {
    id: 'rightTri',
    label: 'Right Triangle',
    group: '2D',
    w: 240,
    h: 175,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="175" viewBox="0 0 240 175">
      <polygon points="45,25 45,135 205,135" fill="#fcf3f5" stroke="#7c1627" stroke-width="3"/>
      <rect x="45" y="121" width="14" height="14" fill="none" stroke="#14213d" stroke-width="2"/>
      <text x="27" y="84" font-size="13" font-family="IBM Plex Mono,monospace" fill="#14213d">a</text>
      <text x="122" y="153" font-size="13" font-family="IBM Plex Mono,monospace" fill="#14213d">b</text>
      <text x="134" y="72" font-size="13" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">c = √(a²+b²)</text>
      <text x="165" y="128" font-size="12" font-family="IBM Plex Mono,monospace" fill="#2563eb">θ</text>
    </svg>`,
  },
  {
    id: 'circleGeom',
    label: 'Circle + Tangent',
    group: '2D',
    w: 240,
    h: 190,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="190" viewBox="0 0 240 190">
      <circle cx="115" cy="90" r="62" fill="#fcf3f5" stroke="#7c1627" stroke-width="3"/>
      <circle cx="115" cy="90" r="3.5" fill="#14213d"/>
      <line x1="115" y1="90" x2="177" y2="90" stroke="#2563eb" stroke-width="2.2"/>
      <line x1="177" y1="18" x2="177" y2="162" stroke="#15803d" stroke-width="2.2"/>
      <line x1="65" y1="53" x2="165" y2="53" stroke="#d97706" stroke-width="2"/>
      <text x="142" y="83" font-size="12" font-family="IBM Plex Mono,monospace" fill="#2563eb">r</text>
      <text x="115" y="46" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#b45309">Chord</text>
      <text x="184" y="112" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#15803d">Tangent</text>
      <text x="115" y="178" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">A = πr² · C = 2πr</text>
    </svg>`,
  },
  {
    id: 'vector2d',
    label: 'Vector Diagram',
    group: '2D',
    w: 250,
    h: 175,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="175" viewBox="0 0 250 175">
      <line x1="35" y1="140" x2="225" y2="140" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="35" y1="140" x2="35" y2="20" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="35" y1="140" x2="185" y2="52" stroke="#7c1627" stroke-width="3.2"/>
      <polygon points="185,52 170,53 177,64" fill="#7c1627"/>
      <line x1="185" y1="52" x2="185" y2="140" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="4,4"/>
      <text x="108" y="84" font-size="13" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">R</text>
      <text x="108" y="156" font-size="12" font-family="IBM Plex Mono,monospace" fill="#14213d">Rₓ = R cosθ</text>
      <text x="191" y="100" font-size="12" font-family="IBM Plex Mono,monospace" fill="#2563eb">Rᵧ</text>
      <path d="M 70,140 A 35,35 0 0 0 64,122" fill="none" stroke="#15803d" stroke-width="2"/>
      <text x="74" y="133" font-size="11" font-family="IBM Plex Mono,monospace" fill="#15803d">θ</text>
    </svg>`,
  },
  {
    id: 'matrix2x2',
    label: '2×2 Matrix',
    group: '2D',
    w: 220,
    h: 130,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="130" viewBox="0 0 220 130">
      <text x="24" y="72" font-size="22" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">A =</text>
      <path d="M 88,24 L 76,24 L 76,106 L 88,106" fill="none" stroke="#14213d" stroke-width="3"/>
      <path d="M 182,24 L 194,24 L 194,106 L 182,106" fill="none" stroke="#14213d" stroke-width="3"/>
      <text x="108" y="54" font-size="22" font-family="IBM Plex Mono,monospace" text-anchor="middle" fill="#14213d">a</text>
      <text x="160" y="54" font-size="22" font-family="IBM Plex Mono,monospace" text-anchor="middle" fill="#14213d">b</text>
      <text x="108" y="92" font-size="22" font-family="IBM Plex Mono,monospace" text-anchor="middle" fill="#14213d">c</text>
      <text x="160" y="92" font-size="22" font-family="IBM Plex Mono,monospace" text-anchor="middle" fill="#14213d">d</text>
      <text x="135" y="122" font-size="11" font-family="IBM Plex Mono,monospace" text-anchor="middle" fill="#475569">det(A) = ad − bc</text>
    </svg>`,
  },
  {
    id: 'axes2d',
    label: 'XY Axes',
    group: '2D',
    w: 240,
    h: 190,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="190" viewBox="0 0 240 190">
      <line x1="20" y1="95" x2="220" y2="95" stroke="#14213d" stroke-width="2.5"/>
      <line x1="120" y1="175" x2="120" y2="15" stroke="#14213d" stroke-width="2.5"/>
      <polygon points="220,95 210,90 210,100" fill="#14213d"/>
      <polygon points="120,15 115,25 125,25" fill="#14213d"/>
      <text x="216" y="114" font-size="13" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">X</text>
      <text x="130" y="24" font-size="13" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">Y</text>
      <text x="106" y="112" font-size="11" font-family="IBM Plex Mono,monospace" fill="#475569">O</text>
    </svg>`,
  },
  {
    id: 'cube3d',
    label: 'Cube',
    group: '3D',
    w: 220,
    h: 190,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="190" viewBox="0 0 220 190">
      <polygon points="55,62 135,62 135,142 55,142" fill="#fcf3f5" stroke="#7c1627" stroke-width="2.6"/>
      <polygon points="90,32 170,32 170,112 90,112" fill="rgba(124,22,39,0.08)" stroke="#7c1627" stroke-width="2.2"/>
      <line x1="55" y1="62" x2="90" y2="32" stroke="#7c1627" stroke-width="2.4"/>
      <line x1="135" y1="62" x2="170" y2="32" stroke="#7c1627" stroke-width="2.4"/>
      <line x1="135" y1="142" x2="170" y2="112" stroke="#7c1627" stroke-width="2.4"/>
      <line x1="55" y1="142" x2="90" y2="112" stroke="#7c1627" stroke-width="1.8" stroke-dasharray="4,4"/>
      <text x="110" y="176" font-size="12" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">Cube · V = a³</text>
    </svg>`,
  },
  {
    id: 'cyl3d',
    label: 'Cylinder',
    group: '3D',
    w: 220,
    h: 195,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="195" viewBox="0 0 220 195">
      <path d="M 55,46 L 55,142 A 55,18 0 0 0 165,142 L 165,46" fill="#fcf3f5" stroke="#7c1627" stroke-width="2.6"/>
      <ellipse cx="110" cy="46" rx="55" ry="18" fill="#f8e4e8" stroke="#7c1627" stroke-width="2.6"/>
      <ellipse cx="110" cy="142" rx="55" ry="18" fill="none" stroke="#7c1627" stroke-width="1.6" stroke-dasharray="5,4"/>
      <line x1="110" y1="46" x2="165" y2="46" stroke="#2563eb" stroke-width="2"/>
      <text x="135" y="40" font-size="11" font-family="IBM Plex Mono,monospace" fill="#2563eb">r</text>
      <text x="174" y="98" font-size="12" font-family="IBM Plex Mono,monospace" fill="#475569">h</text>
      <text x="110" y="184" font-size="12" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">V = πr²h</text>
    </svg>`,
  },
  {
    id: 'cone3d',
    label: 'Cone',
    group: '3D',
    w: 220,
    h: 195,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="195" viewBox="0 0 220 195">
      <path d="M 110,24 L 50,142 A 60,18 0 0 0 170,142 Z" fill="#fcf3f5" stroke="#7c1627" stroke-width="2.6"/>
      <ellipse cx="110" cy="142" rx="60" ry="18" fill="none" stroke="#7c1627" stroke-width="1.6" stroke-dasharray="5,4"/>
      <line x1="110" y1="24" x2="110" y2="142" stroke="#475569" stroke-width="1.8" stroke-dasharray="4,4"/>
      <line x1="110" y1="142" x2="170" y2="142" stroke="#2563eb" stroke-width="2"/>
      <text x="140" y="136" font-size="11" font-family="IBM Plex Mono,monospace" fill="#2563eb">r</text>
      <text x="98" y="96" font-size="12" font-family="IBM Plex Mono,monospace" fill="#475569">h</text>
      <text x="110" y="184" font-size="12" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">V = ⅓πr²h</text>
    </svg>`,
  },
  {
    id: 'sphere3d',
    label: 'Sphere',
    group: '3D',
    w: 220,
    h: 195,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="195" viewBox="0 0 220 195">
      <circle cx="110" cy="92" r="64" fill="#fcf3f5" stroke="#7c1627" stroke-width="2.8"/>
      <ellipse cx="110" cy="92" rx="64" ry="20" fill="none" stroke="#7c1627" stroke-width="1.8" stroke-dasharray="5,4"/>
      <line x1="110" y1="92" x2="174" y2="92" stroke="#2563eb" stroke-width="2.2"/>
      <circle cx="110" cy="92" r="3.5" fill="#14213d"/>
      <text x="142" y="84" font-size="12" font-family="IBM Plex Mono,monospace" fill="#2563eb">r</text>
      <text x="110" y="182" font-size="12" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">V = ⁴⁄₃πr³</text>
    </svg>`,
  },
  {
    id: 'prism3d',
    label: 'Triangular Prism',
    group: '3D',
    w: 240,
    h: 185,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="185" viewBox="0 0 240 185">
      <polygon points="40,140 85,55 128,140" fill="#fcf3f5" stroke="#7c1627" stroke-width="2.5"/>
      <polygon points="125,112 170,27 213,112" fill="rgba(124,22,39,0.08)" stroke="#7c1627" stroke-width="2"/>
      <line x1="85" y1="55" x2="170" y2="27" stroke="#7c1627" stroke-width="2.4"/>
      <line x1="128" y1="140" x2="213" y2="112" stroke="#7c1627" stroke-width="2.4"/>
      <line x1="40" y1="140" x2="125" y2="112" stroke="#7c1627" stroke-width="1.6" stroke-dasharray="4,4"/>
      <text x="120" y="172" font-size="12" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">Prism · V = B × l</text>
    </svg>`,
  },
  {
    id: 'pyramid3d',
    label: 'Square Pyramid',
    group: '3D',
    w: 230,
    h: 190,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="230" height="190" viewBox="0 0 230 190">
      <polygon points="35,136 145,152 195,120 90,108" fill="rgba(124,22,39,0.08)" stroke="#7c1627" stroke-width="1.8" stroke-dasharray="4,4"/>
      <line x1="115" y1="24" x2="35" y2="136" stroke="#7c1627" stroke-width="2.6"/>
      <line x1="115" y1="24" x2="145" y2="152" stroke="#7c1627" stroke-width="2.6"/>
      <line x1="115" y1="24" x2="195" y2="120" stroke="#7c1627" stroke-width="2.6"/>
      <line x1="35" y1="136" x2="145" y2="152" stroke="#7c1627" stroke-width="2.6"/>
      <line x1="145" y1="152" x2="195" y2="120" stroke="#7c1627" stroke-width="2.6"/>
      <line x1="115" y1="24" x2="115" y2="130" stroke="#475569" stroke-width="1.6" stroke-dasharray="4,4"/>
      <text x="115" y="180" font-size="12" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" text-anchor="middle" fill="#14213d">Pyramid · V = ⅓Bh</text>
    </svg>`,
  },
];

export const MathLab: React.FC<MathLabProps> = ({
  panel,
  boardW,
  boardH,
  initialExpr,
  pageText = '',
  darkInkBg = false,
  hasGraph = false,
  onRemoveGraphs,
  onAddStrokes,
  onInsertStamp,
  onClose,
}) => {
  const detected = extractEquationsFromText(pageText);
  const [plots, setPlots] = useState<GraphPlot[]>(() => {
    if (initialExpr) {
      return [{ id: uid(), expr: initialExpr, color: darkInkBg ? '#facc15' : PLOT_COLORS[0], visible: true }];
    }
    if (detected.length > 0) {
      return detected.slice(0, 3).map((eq, idx) => ({
        id: uid(),
        expr: eq,
        color: PLOT_COLORS[idx % PLOT_COLORS.length],
        visible: true,
      }));
    }
    return [
      { id: uid(), expr: 'x^2 - 4', color: darkInkBg ? '#facc15' : '#c92a2a', visible: true },
      { id: uid(), expr: '2*x - 1', color: darkInkBg ? '#38bdf8' : '#2563eb', visible: true },
    ];
  });
  const [xMin, setXMin] = useState(-6);
  const [xMax, setXMax] = useState(6);
  const [yMin, setYMin] = useState(-6);
  const [yMax, setYMax] = useState(6);
  const [showGrid, setShowGrid] = useState(true);
  const [showLegend, setShowLegend] = useState(true);
  const [frameDark, setFrameDark] = useState(darkInkBg);
  const [includeAxes, setIncludeAxes] = useState(true);
  const [degPlot, setDegPlot] = useState(false);
  const [frameW, setFrameW] = useState(560);
  const [frameH, setFrameH] = useState(380);
  const [expanded, setExpanded] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!initialExpr) return;
    setPlots((prev) => {
      if (prev.some((p) => p.expr.trim() === initialExpr.trim())) return prev;
      return [
        ...prev,
        { id: uid(), expr: initialExpr, color: PLOT_COLORS[prev.length % PLOT_COLORS.length], visible: true },
      ];
    });
  }, [initialExpr]);

  const [geomTab, setGeomTab] = useState<'3d' | 'stamps'>('3d');
  const [stampGroup, setStampGroup] = useState<'ALL' | '2D' | '3D'>('ALL');
  const [solid, setSolid] = useState<SolidKind>('cuboid');
  const [rot, setRot] = useState({ x: 0.48, y: 0.65 });
  const dragRef = useRef<{ px: number; py: number; rx: number; ry: number } | null>(null);
  const cv3dRef = useRef<HTMLCanvasElement | null>(null);

  const safeBounds = useMemo(() => {
    const xmin = Number.isFinite(xMin) ? xMin : -6;
    const xmax = Number.isFinite(xMax) && xMax > xmin ? xMax : xmin + 12;
    const ymin = Number.isFinite(yMin) ? yMin : -6;
    const ymax = Number.isFinite(yMax) && yMax > ymin ? yMax : ymin + 12;
    return { xmin, xmax, ymin, ymax };
  }, [xMin, xMax, yMin, yMax]);

  const buildPlotFrameSvg = useMemo(() => {
    const W = Math.max(320, Math.min(1200, Math.round(frameW)));
    const H = Math.max(220, Math.min(900, Math.round(frameH)));
    const padL = 42;
    const padR = 20;
    const padT = 22;
    const padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const { xmin, xmax, ymin, ymax } = safeBounds;
    const xSpan = xmax - xmin;
    const ySpan = ymax - ymin;

    const sx = (x: number) => padL + ((x - xmin) / xSpan) * innerW;
    const sy = (y: number) => padT + ((ymax - y) / ySpan) * innerH;

    const bg = frameDark ? '#0f172a' : '#ffffff';
    const borderCol = frameDark ? '#334155' : '#cbd5e1';
    const gridCol = frameDark ? '#1e293b' : '#e2e8f0';
    const axisCol = frameDark ? '#e2e8f0' : '#0f172a';
    const tickCol = frameDark ? '#94a3b8' : '#475569';

    const niceStep = (span: number) => {
      const rough = span / 8;
      if (rough <= 0.5) return 0.5;
      if (rough <= 1) return 1;
      if (rough <= 2) return 2;
      if (rough <= 5) return 5;
      return Math.ceil(rough / 5) * 5;
    };
    const xStep = niceStep(xSpan);
    const yStep = niceStep(ySpan);

    const gridLines: string[] = [];
    const tickLabels: string[] = [];

    for (let x = Math.ceil(xmin / xStep) * xStep; x <= xmax + 1e-6; x += xStep) {
      const px = sx(x).toFixed(1);
      if (showGrid) {
        gridLines.push(`<line x1="${px}" y1="${padT}" x2="${px}" y2="${H - padB}" stroke="${gridCol}" stroke-width="1"/>`);
      }
      if (Math.abs(x) > 1e-6) {
        const ay = ymin <= 0 && ymax >= 0 ? Math.min(H - padB - 4, Math.max(padT + 14, sy(0) + 14)) : H - padB + 15;
        tickLabels.push(`<text x="${px}" y="${ay.toFixed(1)}" text-anchor="middle" font-size="10" font-family="IBM Plex Mono,monospace" fill="${tickCol}">${Number(x.toFixed(1))}</text>`);
      }
    }
    for (let y = Math.ceil(ymin / yStep) * yStep; y <= ymax + 1e-6; y += yStep) {
      const py = sy(y).toFixed(1);
      if (showGrid) {
        gridLines.push(`<line x1="${padL}" y1="${py}" x2="${W - padR}" y2="${py}" stroke="${gridCol}" stroke-width="1"/>`);
      }
      if (Math.abs(y) > 1e-6) {
        const ax = xmin <= 0 && xmax >= 0 ? Math.max(padL + 6, Math.min(W - padR - 6, sx(0) - 7)) : padL - 7;
        tickLabels.push(`<text x="${ax.toFixed(1)}" y="${(Number(py) + 3).toFixed(1)}" text-anchor="end" font-size="10" font-family="IBM Plex Mono,monospace" fill="${tickCol}">${Number(y.toFixed(1))}</text>`);
      }
    }

    const xAxisY = sy(0);
    const yAxisX = sx(0);
    const axesParts: string[] = [];
    if (ymin <= 0 && ymax >= 0) {
      axesParts.push(`<line x1="${padL}" y1="${xAxisY.toFixed(1)}" x2="${W - padR}" y2="${xAxisY.toFixed(1)}" stroke="${axisCol}" stroke-width="1.8"/>`);
      axesParts.push(`<polygon points="${W - padR},${xAxisY.toFixed(1)} ${W - padR - 7},${(xAxisY - 4).toFixed(1)} ${W - padR - 7},${(xAxisY + 4).toFixed(1)}" fill="${axisCol}"/>`);
      axesParts.push(`<text x="${W - padR - 4}" y="${(xAxisY - 7).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" font-family="IBM Plex Mono,monospace" fill="${axisCol}">x</text>`);
    }
    if (xmin <= 0 && xmax >= 0) {
      axesParts.push(`<line x1="${yAxisX.toFixed(1)}" y1="${H - padB}" x2="${yAxisX.toFixed(1)}" y2="${padT}" stroke="${axisCol}" stroke-width="1.8"/>`);
      axesParts.push(`<polygon points="${yAxisX.toFixed(1)},${padT} ${(yAxisX - 4).toFixed(1)},${padT + 7} ${(yAxisX + 4).toFixed(1)},${padT + 7}" fill="${axisCol}"/>`);
      axesParts.push(`<text x="${(yAxisX + 8).toFixed(1)}" y="${padT + 10}" font-size="11" font-weight="700" font-family="IBM Plex Mono,monospace" fill="${axisCol}">y</text>`);
    }

    const samples = 280;
    const dx = xSpan / samples;
    const curvePaths: string[] = [];
    const legendItems: string[] = [];
    let validCount = 0;

    for (const p of plots) {
      if (!p.visible) continue;
      const cleaned = p.expr.replace(/^\s*(?:y|f\(x\))\s*=/i, '').trim();
      if (!cleaned) continue;
      const segs: string[] = [];
      let curPts: string[] = [];
      let prevY = NaN;
      for (let i = 0; i <= samples; i++) {
        const x = xmin + i * dx;
        let y: number;
        try {
          y = evaluateMath(cleaned, { deg: degPlot, x });
        } catch {
          y = NaN;
        }
        const jump = Number.isFinite(prevY) && Number.isFinite(y) && Math.abs(y - prevY) > ySpan * 1.4;
        if (Number.isFinite(y) && y >= ymin - ySpan * 0.4 && y <= ymax + ySpan * 0.4 && !jump) {
          curPts.push(`${sx(x).toFixed(1)},${sy(y).toFixed(1)}`);
        } else {
          if (curPts.length > 1) segs.push(`M ${curPts.join(' L ')}`);
          curPts = [];
        }
        prevY = y;
      }
      if (curPts.length > 1) segs.push(`M ${curPts.join(' L ')}`);
      if (segs.length > 0) {
        validCount++;
        curvePaths.push(`<path d="${segs.join(' ')}" fill="none" stroke="${p.color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`);
        legendItems.push(`${escSvgText(cleaned)}|${p.color}`);
      }
    }

    let legendSvg = '';
    if (showLegend && legendItems.length > 0) {
      const boxBg = frameDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
      const textCol = frameDark ? '#f8fafc' : '#0f172a';
      const rows = legendItems.map((entry, idx) => {
        const [label, col] = entry.split('|');
        const yOff = padT + 18 + idx * 17;
        return `<line x1="${padL + 14}" y1="${yOff - 3}" x2="${padL + 30}" y2="${yOff - 3}" stroke="${col}" stroke-width="2.8" stroke-linecap="round"/>
          <text x="${padL + 36}" y="${yOff}" font-size="11" font-family="IBM Plex Mono,monospace" font-weight="600" fill="${textCol}">y = ${label.slice(0, 22)}</text>`;
      });
      const maxLen = Math.max(...legendItems.map((e) => e.split('|')[0].slice(0, 22).length));
      const boxW = Math.min(240, Math.max(108, maxLen * 7.2 + 54));
      const boxH = legendItems.length * 17 + 12;
      legendSvg = `<rect x="${padL + 6}" y="${padT + 4}" width="${boxW}" height="${boxH}" rx="6" fill="${boxBg}" stroke="${borderCol}" stroke-width="1"/>${rows.join('')}`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs><clipPath id="plotClip"><rect x="${padL}" y="${padT}" width="${innerW}" height="${innerH}"/></clipPath></defs>
      <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="10" fill="${bg}" stroke="${borderCol}" stroke-width="2"/>
      <g clip-path="url(#plotClip)">${gridLines.join('')}${axesParts.join('')}${curvePaths.join('')}</g>
      <rect x="${padL}" y="${padT}" width="${innerW}" height="${innerH}" fill="none" stroke="${borderCol}" stroke-width="1"/>
      ${tickLabels.join('')}
      ${legendSvg}
      <text x="${W - padR}" y="${H - 10}" text-anchor="end" font-size="9" font-family="IBM Plex Mono,monospace" fill="${tickCol}">${degPlot ? 'DEG' : 'RAD'} · x:[${xmin},${xmax}] y:[${ymin},${ymax}]</text>
    </svg>`;
    return { svg, validCount, W, H };
  }, [plots, safeBounds, showGrid, showLegend, frameDark, degPlot, frameW, frameH]);

  const handleAddFramedGraph = () => {
    setErr('');
    if (buildPlotFrameSvg.validCount === 0) {
      setErr('Add at least one valid visible function such as x^2 - 4 or sin(x).');
      return;
    }
    const label = plots
      .filter((p) => p.visible && p.expr.trim())
      .map((p) => p.expr.trim())
      .join(', ')
      .slice(0, 42);
    onInsertStamp(svgToDataUrl(buildPlotFrameSvg.svg), buildPlotFrameSvg.W, buildPlotFrameSvg.H, `Graph: ${label}`);
  };

  const handlePlotOnAxes = (overrideExpr?: string) => {
    setErr('');
    const targetPlots: GraphPlot[] = overrideExpr
      ? [{ id: 'tmp', expr: overrideExpr, color: PLOT_COLORS[0], visible: true }]
      : plots.filter((p) => p.visible && p.expr.trim());
    if (!targetPlots.length) {
      setErr('Enable or add at least one graph to plot.');
      return;
    }

    const cx = boardW / 2;
    const cy = boardH / 2;
    const step = 35;
    const maxX = cx / step;
    const maxY = cy / step;
    const strokes: InkStroke[] = [];
    if (includeAxes) {
      strokes.push({
        id: uid(),
        kind: 'axes',
        color: darkInkBg ? '#e2e8f0' : '#14213d',
        width: 2,
        points: [[0, 0], [boardW, boardH]],
        label: 'graph-plot',
      });
    }

    let plottedCurves = 0;
    for (const p of targetPlots) {
      const cleaned = p.expr.replace(/^\s*(?:y|f\(x\))\s*=/i, '').trim();
      if (!cleaned) continue;
      const segments: Array<[number, number][]> = [];
      let cur: [number, number][] = [];
      for (let x = -maxX; x <= maxX; x += 0.05) {
        let y: number;
        try {
          y = evaluateMath(cleaned, { deg: degPlot, x });
        } catch {
          y = NaN;
        }
        if (Number.isFinite(y) && Math.abs(y) <= maxY + 1.2) {
          cur.push([
            Math.round((cx + step * x) * 10) / 10,
            Math.round((cy - step * y) * 10) / 10,
          ]);
        } else {
          if (cur.length > 1) segments.push(cur);
          cur = [];
        }
      }
      if (cur.length > 1) segments.push(cur);
      if (segments.length) {
        plottedCurves++;
        for (const pts of segments) {
          strokes.push({
            id: uid(),
            kind: 'free',
            color: p.color,
            width: 3,
            points: pts,
            label: 'graph-plot',
          });
        }
      }
    }
    if (!plottedCurves) {
      setErr('Could not plot those expressions. Try x^2 - 3, sin(x), cos(x), ln(x).');
      return;
    }
    onAddStrokes(strokes);
  };

  const updatePlot = (id: string, patch: Partial<GraphPlot>) => {
    setPlots((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addPlotRow = (expr = '') => {
    setPlots((prev) => [
      ...prev,
      {
        id: uid(),
        expr: expr || 'sin(x)',
        color: PLOT_COLORS[prev.length % PLOT_COLORS.length],
        visible: true,
      },
    ]);
  };

  const removePlotRow = (id: string) => {
    setPlots((prev) => (prev.length > 1 ? prev.filter((p) => p.id !== id) : prev));
  };

  // Render interactive 3D wireframe solid
  useEffect(() => {
    if (panel !== 'geom3d' || geomTab !== '3d' || !cv3dRef.current) return;
    const cv = cv3dRef.current;
    const ctx = cv.getContext('2d')!;
    const W = cv.width;
    const H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    type Vec3 = [number, number, number];
    const verts: Vec3[] = [];
    const edges: Array<[number, number, boolean?]> = [];

    if (solid === 'cuboid') {
      const s = 1.05;
      const sx = 1.25;
      const sy = 0.85;
      verts.push(
        [-sx, -sy, -s], [sx, -sy, -s], [sx, sy, -s], [-sx, sy, -s],
        [-sx, -sy, s], [sx, -sy, s], [sx, sy, s], [-sx, sy, s]
      );
      edges.push(
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7]
      );
    } else if (solid === 'triPyramid') {
      verts.push([0, -1.25, 0], [-1.1, 0.9, -0.7], [1.1, 0.9, -0.7], [0, 0.9, 1.15]);
      edges.push([0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]);
    } else if (solid === 'rectPyramid') {
      verts.push(
        [0, -1.3, 0],
        [-1.1, 0.9, -0.9], [1.1, 0.9, -0.9], [1.1, 0.9, 0.9], [-1.1, 0.9, 0.9]
      );
      edges.push([0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [2, 3], [3, 4], [4, 1]);
    } else if (solid === 'cylinder' || solid === 'cone') {
      const segs = 28;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        verts.push([Math.cos(a), 0.95, Math.sin(a)]);
      }
      if (solid === 'cylinder') {
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          verts.push([Math.cos(a), -0.95, Math.sin(a)]);
        }
        for (let i = 0; i < segs; i++) {
          const next = (i + 1) % segs;
          edges.push([i, next], [i + segs, next + segs]);
          if (i % 7 === 0) edges.push([i, i + segs, true]);
        }
      } else {
        const apex = verts.length;
        verts.push([0, -1.3, 0]);
        for (let i = 0; i < segs; i++) {
          edges.push([i, (i + 1) % segs]);
          if (i % 7 === 0) edges.push([i, apex, true]);
        }
      }
    } else {
      // Sphere or Hemisphere latitude/longitude rings
      const segs = 28;
      const latList = solid === 'hemisphere' ? [0, 0.35, 0.7, 1.05] : [-1.05, -0.55, 0, 0.55, 1.05];
      for (const lat of latList) {
        const base = verts.length;
        const r = Math.cos(lat) * 1.15;
        const y = -Math.sin(lat) * 1.15;
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          verts.push([Math.cos(a) * r, y + (solid === 'hemisphere' ? 0.35 : 0), Math.sin(a) * r]);
          edges.push([base + i, base + ((i + 1) % segs), lat !== 0]);
        }
      }
      const lonCount = 6;
      for (let m = 0; m < lonCount; m++) {
        const lon = (m / lonCount) * Math.PI;
        const base = verts.length;
        const maxLat = solid === 'hemisphere' ? Math.PI : Math.PI * 2;
        const steps = 28;
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * maxLat;
          const r = 1.15;
          const x = Math.cos(t) * r * Math.cos(lon);
          const y = -Math.sin(t) * r + (solid === 'hemisphere' ? 0.35 : 0);
          const z = Math.cos(t) * r * Math.sin(lon);
          verts.push([x, y, z]);
          if (i > 0) edges.push([base + i - 1, base + i, true]);
        }
      }
    }

    const project = ([x, y, z]: Vec3): [number, number] => {
      const cy = Math.cos(rot.y);
      const sy = Math.sin(rot.y);
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const cx = Math.cos(rot.x);
      const sx = Math.sin(rot.x);
      const y2 = y * cx - z1 * sx;
      const z2 = y * sx + z1 * cx;
      const d = 4.6;
      const k = (Math.min(W, H) * 0.42 * d) / (d + z2);
      return [W / 2 + x1 * k, H / 2 + y2 * k];
    };

    const pts = verts.map(project);
    ctx.lineCap = 'round';
    for (const [a, b, faint] of edges) {
      ctx.beginPath();
      ctx.strokeStyle = faint ? 'rgba(124,22,39,0.45)' : '#7c1627';
      ctx.lineWidth = faint ? 1.4 : 2.3;
      ctx.moveTo(pts[a][0], pts[a][1]);
      ctx.lineTo(pts[b][0], pts[b][1]);
      ctx.stroke();
    }

    // Label corner
    const meta = SOLIDS.find((s) => s.id === solid)!;
    ctx.fillStyle = '#14213d';
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(meta.label, 14, 24);
    ctx.font = '500 12px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#475569';
    ctx.fillText(`${meta.vol}   |   ${meta.area}`, 14, H - 14);
  }, [panel, geomTab, solid, rot]);

  if (panel === 'graph') {
    const previewUrl = svgToDataUrl(buildPlotFrameSvg.svg);
    const SIZE_PRESETS: Array<[string, number, number]> = [
      ['S', 420, 290],
      ['M', 560, 380],
      ['L', 760, 500],
      ['XL', 920, 600],
    ];
    return (
      <div
        className={`no-print fixed z-40 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900 ${
          expanded
            ? 'inset-4 m-auto max-h-[92vh] w-auto max-w-[1040px]'
            : 'right-4 top-20 max-h-[84vh] w-[420px] max-w-[calc(100vw-24px)]'
        }`}
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Multi-Graph Preview Frame
            </h3>
            <p className="text-[10px] text-slate-500">
              Plot multiple curves, resize the frame, then add to board or onto axes
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-1 rounded border border-slate-200 px-1.5 py-1 text-[10px] font-semibold text-slate-600 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-300"
              title={expanded ? 'Compact panel' : 'Expand graph preview'}
            >
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{expanded ? 'Compact' : 'Big View'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Dedicated Separate Live Graph Frame Preview */}
        <div className="mb-2.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1 shadow-inner dark:border-slate-700 dark:bg-slate-950">
          <img
            src={previewUrl}
            alt="Multi-graph live preview frame"
            className={`mx-auto block rounded-lg object-contain ${expanded ? 'max-h-[52vh] w-auto' : 'h-auto w-full'}`}
          />
        </div>

        {/* Graph Frame Size Controls */}
        <div className="mb-2.5 rounded-lg border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-700 dark:bg-slate-950/60">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold text-slate-700 dark:text-slate-200">
              Frame Size ({frameW} × {frameH} px)
            </span>
            <div className="flex items-center gap-1">
              {SIZE_PRESETS.map(([lbl, pw, ph]) => {
                const active = frameW === pw && frameH === ph;
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => {
                      setFrameW(pw);
                      setFrameH(ph);
                    }}
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold transition ${
                      active
                        ? 'border-[#7c1627] bg-[#7c1627] text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-600 dark:text-slate-300">
            <label className="flex items-center gap-1.5">
              <span className="w-7 font-semibold">W</span>
              <input
                type="range"
                min={360}
                max={1000}
                step={20}
                value={frameW}
                onChange={(e) => setFrameW(Number(e.target.value))}
                className="flex-1 accent-[#7c1627]"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span className="w-7 font-semibold">H</span>
              <input
                type="range"
                min={240}
                max={760}
                step={20}
                value={frameH}
                onChange={(e) => setFrameH(Number(e.target.value))}
                className="flex-1 accent-[#7c1627]"
              />
            </label>
          </div>
        </div>

        {detected.length > 0 && (
          <div className="mb-2.5 rounded-lg border border-[#7c1627]/20 bg-[#fcf3f5] p-2 dark:border-[#f1a7b3]/20 dark:bg-[#2a151b]">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#7c1627] dark:text-[#f1a7b3]">
              Detected on Page (Tap to Add)
            </div>
            <div className="flex flex-wrap gap-1">
              {detected.map((eq) => (
                <button
                  key={eq}
                  type="button"
                  onClick={() => addPlotRow(eq)}
                  className="rounded border border-[#7c1627]/30 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-slate-900 dark:text-[#f1c4cb]"
                >
                  + y = {eq}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Per-Plot Equation List with Color Picker, Visibility & Delete */}
        <div className="mb-2.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
              Curves ({plots.length})
            </span>
            <button
              type="button"
              onClick={() => addPlotRow('sin(x)')}
              className="flex items-center gap-1 rounded-md border border-[#7c1627]/40 bg-[#fcf3f5] px-2 py-0.5 text-[11px] font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#2a151b] dark:text-[#f1a7b3]"
            >
              <Plus className="h-3 w-3" /> Add Graph
            </button>
          </div>
          {plots.map((p, idx) => (
            <div
              key={p.id}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950"
            >
              <input
                type="color"
                value={p.color}
                onChange={(e) => updatePlot(p.id, { color: e.target.value })}
                className="h-6 w-6 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                title="Change curve color"
              />
              <span className="shrink-0 font-mono text-[10px] font-bold text-slate-500">
                f{idx + 1}=
              </span>
              <input
                type="text"
                value={p.expr}
                onChange={(e) => updatePlot(p.id, { expr: e.target.value })}
                placeholder="x^2 - 4"
                className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-900 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => updatePlot(p.id, { visible: !p.visible })}
                className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                title={p.visible ? 'Hide curve' : 'Show curve'}
              >
                {p.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 opacity-50" />}
              </button>
              <button
                type="button"
                onClick={() => removePlotRow(p.id)}
                disabled={plots.length <= 1}
                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/40"
                title="Remove curve"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Quick color presets for the last curve + Function presets */}
        <div className="mb-2 flex flex-wrap items-center gap-1">
          {PALETTE.slice(0, 7).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                const last = plots[plots.length - 1];
                if (last) updatePlot(last.id, { color: c });
              }}
              className="h-4 w-4 rounded-full border border-slate-300 transition hover:scale-110"
              style={{ backgroundColor: c }}
              title="Apply color to last curve"
            />
          ))}
          <span className="mx-1 text-[10px] text-slate-400">|</span>
          {['x^2 - 4', 'sin(x)', 'cos(x)', 'tan(x)', '0.2*x^3', 'ln(x)', 'exp(x)', 'sqrt(x)'].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => addPlotRow(preset)}
              className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300"
              title="Add preset curve"
            >
              +{preset}
            </button>
          ))}
        </div>

        {/* Domain Window Controls */}
        <div className="mb-2.5 grid grid-cols-4 gap-1.5 text-[10px]">
          <label className="flex flex-col font-semibold text-slate-600 dark:text-slate-300">
            xMin
            <input type="number" value={xMin} onChange={(e) => setXMin(Number(e.target.value))} className="mt-0.5 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" />
          </label>
          <label className="flex flex-col font-semibold text-slate-600 dark:text-slate-300">
            xMax
            <input type="number" value={xMax} onChange={(e) => setXMax(Number(e.target.value))} className="mt-0.5 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" />
          </label>
          <label className="flex flex-col font-semibold text-slate-600 dark:text-slate-300">
            yMin
            <input type="number" value={yMin} onChange={(e) => setYMin(Number(e.target.value))} className="mt-0.5 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" />
          </label>
          <label className="flex flex-col font-semibold text-slate-600 dark:text-slate-300">
            yMax
            <input type="number" value={yMax} onChange={(e) => setYMax(Number(e.target.value))} className="mt-0.5 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950" />
          </label>
        </div>

        {/* Display Options */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} className="accent-[#7c1627]" />
            Grid
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={showLegend} onChange={(e) => setShowLegend(e.target.checked)} className="accent-[#7c1627]" />
            Legend
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={frameDark} onChange={(e) => setFrameDark(e.target.checked)} className="accent-[#7c1627]" />
            Dark Frame
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={degPlot} onChange={(e) => setDegPlot(e.target.checked)} className="accent-[#7c1627]" />
            Deg
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={includeAxes} onChange={(e) => setIncludeAxes(e.target.checked)} className="accent-[#7c1627]" />
            Axes
          </label>
        </div>

        {err && <p className="mb-2 text-xs text-red-600">{err}</p>}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAddFramedGraph}
            className="flex-1 rounded-lg bg-[#7c1627] px-3 py-2 text-xs font-bold text-white shadow hover:bg-[#61111e]"
          >
            Add Frame to Board
          </button>
          <button
            type="button"
            onClick={() => handlePlotOnAxes()}
            className="rounded-lg border border-[#7c1627] bg-white px-3 py-2 text-xs font-bold text-[#7c1627] hover:bg-[#fcf3f5] dark:bg-slate-800 dark:text-[#f1a7b3]"
          >
            Plot on Axes
          </button>
          <button
            type="button"
            onClick={() =>
              onAddStrokes([
                {
                  id: uid(),
                  kind: 'axes',
                  color: darkInkBg ? '#e2e8f0' : '#14213d',
                  width: 2,
                  points: [[0, 0], [boardW, boardH]],
                  label: 'graph-plot',
                },
              ])
            }
            className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Axes
          </button>
        </div>

        {hasGraph && onRemoveGraphs && (
          <button
            type="button"
            onClick={onRemoveGraphs}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove Plot / Axes from Board
          </button>
        )}
      </div>
    );
  }

  const activeMeta = SOLIDS.find((s) => s.id === solid)!;
  const visibleStamps = DIAGRAM_STAMPS.filter((s) => stampGroup === 'ALL' || s.group === stampGroup);

  return (
    <div className="no-print fixed right-4 top-28 z-40 max-h-[82vh] w-[400px] max-w-[calc(100vw-32px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          2D &amp; 3D Geometry Studio
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setGeomTab('3d')}
          className={`rounded-md py-1 ${geomTab === '3d' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'}`}
        >
          Interactive 3D
        </button>
        <button
          type="button"
          onClick={() => setGeomTab('stamps')}
          className={`rounded-md py-1 ${geomTab === 'stamps' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'}`}
        >
          2D &amp; 3D Images / Stamps
        </button>
      </div>

      {geomTab === 'stamps' ? (
        <div className="space-y-2.5">
          <div className="flex gap-1 text-[10px] font-bold">
            {(['ALL', '2D', '3D'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setStampGroup(g)}
                className={`rounded-full px-2.5 py-1 ${
                  stampGroup === g
                    ? 'bg-[#7c1627] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {g === 'ALL' ? 'All Figures' : `${g} Shapes`}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {visibleStamps.map((st) => {
              const url = svgToDataUrl(st.svg);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onInsertStamp(url, st.w, st.h, st.label)}
                  className="group flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-center transition hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-950"
                >
                  <img
                    src={url}
                    alt={st.label}
                    className="h-20 w-full object-contain"
                  />
                  <span className="mt-1 text-[10px] font-bold text-slate-700 group-hover:text-[#7c1627] dark:text-slate-200">
                    {st.label} · {st.group}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-center text-[10px] text-slate-500">
            Tap any 2D or 3D diagram to drop a crisp draggable figure straight onto your board!
          </p>
        </div>
      ) : (
        <>
          <div className="mb-2.5 flex flex-wrap gap-1">
            {SOLIDS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSolid(s.id)}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                  solid === s.id
                    ? 'border-[#7c1627] bg-[#7c1627] text-white'
                    : 'border-slate-200 text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <canvas
            ref={cv3dRef}
            width={356}
            height={240}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = { px: e.clientX, py: e.clientY, rx: rot.x, ry: rot.y };
            }}
            onPointerMove={(e) => {
              const d = dragRef.current;
              if (!d) return;
              setRot({
                x: Math.max(-1.4, Math.min(1.4, d.rx + (e.clientY - d.py) * 0.01)),
                y: d.ry + (e.clientX - d.px) * 0.01,
              });
            }}
            onPointerUp={() => (dragRef.current = null)}
            className="w-full cursor-grab rounded-lg border border-slate-200 bg-white active:cursor-grabbing dark:border-slate-700"
          />
          <p className="mt-1.5 text-center font-mono text-[11px] text-slate-500">
            Drag to rotate · {activeMeta.vol} · {activeMeta.area}
          </p>

          <button
            type="button"
            onClick={() => {
              if (!cv3dRef.current) return;
              onInsertStamp(
                cv3dRef.current.toDataURL('image/png'),
                356,
                240,
                activeMeta.label
              );
            }}
            className="mt-3 w-full rounded-md bg-[#7c1627] px-3 py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
          >
            Insert 3D Figure onto Board
          </button>
        </>
      )}
    </div>
  );
};
