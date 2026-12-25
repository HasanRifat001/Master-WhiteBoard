import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Code2,
  Copy,
  GripVertical,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Stamp,
  Trash2,
  X,
} from 'lucide-react';
import { svgToDataUrl } from '../lib/inkEngine';
import { evaluateMath } from '../lib/mathEval';
import {
  CircuitViewMode,
  LOGIC_COMPONENTS,
  LogicComponentId,
  buildCircuitSvg,
  buildTruthTable,
  buildTruthTableSvg,
  computeBinaryArithmetic,
  computeTwosComplement,
  evalLogicOutputs,
  evaluateBooleanExpr,
  matchComponentByQuery,
} from '../lib/digitalLogic';

interface IctCodeLabProps {
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onInsertText: (text: string) => void;
  onClose: () => void;
}

const SAMPLE_C = `#include <stdio.h>

int main() {
    int a = 12, b = 8;
    int sum = a + b;
    printf("Sum = %d\\n", sum);
    for (int i = 1; i <= 3; i++) {
        printf("Step %d\\n", i);
    }
    return 0;
}`;

const SAMPLE_PY = `# Python Classroom Example
a = 12
b = 8
print("Sum =", a + b)
for i in range(1, 4):
    print("Square:", i * i)`;

const HTML_TEMPLATES: Array<{ id: string; label: string; html: string; css: string }> = [
  {
    id: 'card',
    label: 'Student Card',
    html: `<div class="card">
  <h2>Master Whiteboard</h2>
  <p>Name: <strong>Rafi Ahmed</strong></p>
  <p>Class: HSC · ICT Batch</p>
  <button>View Result</button>
</div>`,
    css: `body { font-family: sans-serif; background: #f8fafc; display: flex; justify-content: center; padding: 16px; }
.card { background: #ffffff; border: 2px solid #7c1627; border-radius: 12px; padding: 16px 20px; width: 260px; box-shadow: 0 6px 18px rgba(0,0,0,0.08); }
.card h2 { margin: 0 0 8px; color: #7c1627; font-size: 18px; }
.card p { margin: 4px 0; color: #334155; font-size: 13px; }
button { margin-top: 10px; background: #7c1627; color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; font-weight: bold; }`,
  },
  {
    id: 'table',
    label: 'Styled Table',
    html: `<table>
  <thead>
    <tr><th>Roll</th><th>Name</th><th>Marks</th></tr>
  </thead>
  <tbody>
    <tr><td>101</td><td>Nusrat</td><td>94</td></tr>
    <tr><td>102</td><td>Tanvir</td><td>88</td></tr>
    <tr><td>103</td><td>Sadia</td><td>91</td></tr>
  </tbody>
</table>`,
    css: `body { font-family: sans-serif; padding: 12px; background: #fff; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
thead { background: #7c1627; color: #fff; }
tbody tr:nth-child(even) { background: #fcf3f5; }`,
  },
  {
    id: 'nav',
    label: 'Navbar',
    html: `<nav class="bar">
  <span class="brand">ICT Lab</span>
  <div class="links">
    <a href="#">Home</a>
    <a href="#">HTML</a>
    <a href="#">CSS</a>
  </div>
</nav>
<section class="hero">
  <h1>Learn Web Design</h1>
  <p>Edit HTML &amp; CSS to see live changes!</p>
</section>`,
    css: `body { margin: 0; font-family: sans-serif; }
.bar { display: flex; justify-content: space-between; align-items: center; background: #7c1627; color: #fff; padding: 10px 16px; }
.brand { font-weight: 800; }
.links a { color: #ffe4e8; text-decoration: none; margin-left: 12px; font-size: 13px; }
.hero { padding: 28px 16px; text-align: center; background: #fcf3f5; }
.hero h1 { margin: 0 0 6px; color: #14213d; font-size: 20px; }`,
  },
  {
    id: 'form',
    label: 'Form',
    html: `<form>
  <h3>Student Login</h3>
  <label>Student ID</label>
  <input type="text" placeholder="2026-104" />
  <label>Password</label>
  <input type="password" placeholder="••••••" />
  <button type="submit">Sign In</button>
</form>`,
    css: `body { font-family: sans-serif; background: #f1f5f9; padding: 14px; }
form { max-width: 260px; margin: auto; background: #fff; padding: 16px; border-radius: 10px; border: 1px solid #cbd5e1; }
h3 { margin: 0 0 10px; color: #7c1627; }
label { display: block; font-size: 12px; font-weight: bold; margin: 8px 0 4px; }
input { width: 100%; box-sizing: border-box; padding: 7px; border: 1px solid #94a3b8; border-radius: 6px; }
button { width: 100%; margin-top: 12px; background: #7c1627; color: #fff; border: 0; padding: 8px; border-radius: 6px; font-weight: bold; }`,
  },
];

function simulateCode(lang: 'c' | 'python', code: string): string {
  const out: string[] = [];
  const vars: Record<string, number> = {};

  const evalSimpleNum = (expr: string): number | null => {
    const replaced = expr.replace(/\b([a-zA-Z_]\w*)\b/g, (m) =>
      m in vars ? String(vars[m]) : m
    );
    if (!/^[0-9+\-*/().%\s]+$/.test(replaced)) return null;
    const normalized = replaced.replace(
      /(\d+(?:\.\d+)?)\s*%\s*(\d+(?:\.\d+)?)/g,
      (_m, a, b) => {
        const div = Number(b);
        return div !== 0 ? String(Number(a) % div) : 'NaN';
      }
    );
    if (normalized.includes('NaN')) return null;
    try {
      const val = evaluateMath(normalized, { deg: true });
      return typeof val === 'number' && Number.isFinite(val) ? val : null;
    } catch {
      return null;
    }
  };

  if (lang === 'python') {
    const lines = code.split('\n');
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx].trim();
      if (!line || line.startsWith('#')) continue;

      const assign = /^([a-zA-Z_]\w*)\s*=\s*(.+)$/.exec(line);
      if (assign && !line.startsWith('print')) {
        const v = evalSimpleNum(assign[2]);
        if (v !== null) vars[assign[1]] = v;
        continue;
      }

      const forLoop = /^for\s+([a-zA-Z_]\w*)\s+in\s+range\(([^)]+)\)\s*:/.exec(line);
      if (forLoop) {
        const loopVar = forLoop[1];
        const args = forLoop[2].split(',').map((s) => {
          const ev = evalSimpleNum(s.trim());
          return ev !== null ? ev : Number(s.trim());
        });
        const start = args.length >= 2 ? args[0] : 0;
        const end = args.length >= 2 ? args[1] : args[0];
        const step = args.length >= 3 ? args[2] : 1;
        const rawIndent = lines[idx].search(/\S/);
        const bodyLines: string[] = [];
        let j = idx + 1;
        while (j < lines.length) {
          if (!lines[j].trim()) { j++; continue; }
          if (lines[j].search(/\S/) > rawIndent) {
            bodyLines.push(lines[j].trim());
            j++;
          } else break;
        }
        const safeStep = step === 0 ? 1 : step;
        let guard = 0;
        for (
          let k = start;
          (safeStep > 0 ? k < end : k > end) && guard < 25;
          k += safeStep, guard++
        ) {
          vars[loopVar] = k;
          for (const bodyLine of bodyLines) {
            const bAssign = /^([a-zA-Z_]\w*)\s*=\s*(.+)$/.exec(bodyLine);
            if (bAssign && !bodyLine.startsWith('print')) {
              const v = evalSimpleNum(bAssign[2]);
              if (v !== null) vars[bAssign[1]] = v;
              continue;
            }
            const pm = /^print\((.+)\)$/.exec(bodyLine);
            if (pm) {
              const parts = pm[1].split(',').map((p) => {
                const t = p.trim();
                if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
                  return t.slice(1, -1);
                }
                const nv = evalSimpleNum(t);
                return nv !== null ? String(nv) : t;
              });
              out.push(parts.join(' '));
            }
          }
        }
        idx = j - 1;
        continue;
      }

      const pm = /^print\((.+)\)$/.exec(line);
      if (pm) {
        const parts = pm[1].split(',').map((p) => {
          const t = p.trim();
          if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
            return t.slice(1, -1);
          }
          const nv = evalSimpleNum(t);
          return nv !== null ? String(nv) : t;
        });
        out.push(parts.join(' '));
      }
    }
  } else {
    const lines = code.split('\n');
    const runPrintf = (textLine: string) => {
      const pr = /printf\("([^"]*)"(?:\s*,\s*([^)]+))?\)/.exec(textLine);
      if (!pr) return;
      let txt = pr[1].replace(/\\n/g, '');
      if (pr[2]) {
        const args = pr[2].split(',').map((a) => evalSimpleNum(a.trim()) ?? a.trim());
        let ai = 0;
        txt = txt.replace(/%[df]/g, () => String(args[ai++] ?? ''));
      }
      out.push(txt);
    };

    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx].trim();
      const intDecl = /^(?:int|float|double)\s+(.+);$/.exec(line);
      if (intDecl) {
        intDecl[1].split(',').forEach((part) => {
          const m = /^([a-zA-Z_]\w*)\s*=\s*(.+)$/.exec(part.trim());
          if (m) {
            const v = evalSimpleNum(m[2]);
            if (v !== null) vars[m[1]] = v;
          }
        });
        continue;
      }
      const forMatch =
        /^for\s*\(\s*(?:int\s+)?([a-zA-Z_]\w*)\s*=\s*([^;]+)\s*;\s*\1\s*(<=|<|>=|>)\s*([^;]+)\s*;\s*([^)]+)\)/.exec(
          line
        );
      if (forMatch) {
        const vName = forMatch[1];
        const start = evalSimpleNum(forMatch[2].trim()) ?? 0;
        const op = forMatch[3];
        const end = evalSimpleNum(forMatch[4].trim()) ?? 0;
        const incRaw = forMatch[5].trim();
        const step = incRaw.includes('--') || incRaw.includes('-=') ? -1 : 1;

        const bodyLines: string[] = [];
        let j = idx + 1;
        if (line.includes('{')) {
          let depth = 1;
          while (j < lines.length && depth > 0) {
            const bl = lines[j].trim();
            if (bl.includes('{')) depth++;
            if (bl.includes('}')) {
              depth--;
              if (depth === 0) { j++; break; }
            }
            if (bl) bodyLines.push(bl);
            j++;
          }
        } else if (j < lines.length) {
          bodyLines.push(lines[j].trim());
          j++;
        }

        const cond = (k: number) =>
          op === '<=' ? k <= end : op === '<' ? k < end : op === '>=' ? k >= end : k > end;

        let guard = 0;
        for (let k = start; cond(k) && guard < 25; k += step, guard++) {
          vars[vName] = k;
          for (const bl of bodyLines) runPrintf(bl);
        }
        idx = j - 1;
        continue;
      }
      runPrintf(line);
    }
  }

  return out.length
    ? out.join('\n')
    : 'Preview supports variables, simple arithmetic, print/printf, and basic for loops.';
}

export const IctCodeLab: React.FC<IctCodeLabProps> = ({
  onInsertStamp,
  onInsertText,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<'logic' | 'binary' | 'code' | 'html'>('logic');
  const [sizeMode, setSizeMode] = useState<'compact' | 'wide' | 'full'>('compact');
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [copiedOut, setCopiedOut] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startW: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Code state
  const [lang, setLang] = useState<'c' | 'python'>('c');
  const [code, setCode] = useState(SAMPLE_C);
  const [output, setOutput] = useState('');

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sizeMode === 'full') return;
    if ((e.target as HTMLElement).closest('button')) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
    };
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const rect = panelRef.current?.getBoundingClientRect();
    const w = rect?.width || 500;
    const h = rect?.height || 400;
    const nextX = Math.max(8, Math.min(window.innerWidth - Math.min(w, window.innerWidth - 16) - 8, d.origX + (e.clientX - d.startX)));
    const nextY = Math.max(8, Math.min(window.innerHeight - Math.min(h, 120) - 8, d.origY + (e.clientY - d.startY)));
    setPos({ x: Math.round(nextX), y: Math.round(nextY) });
  };

  const handleHeaderPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sizeMode === 'full') return;
    e.stopPropagation();
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = { startX: e.clientX, startW: rect.width };
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = resizeRef.current;
    if (!r) return;
    const nextW = Math.max(400, Math.min(window.innerWidth - 24, r.startW + (e.clientX - r.startX)));
    setCustomWidth(Math.round(nextW));
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (resizeRef.current) {
      resizeRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const cycleSizeMode = () => {
    setCustomWidth(null);
    setSizeMode((prev) => {
      const next = prev === 'compact' ? 'wide' : prev === 'wide' ? 'full' : 'compact';
      if (next === 'full') setPos(null);
      return next;
    });
  };

  const copyOutputText = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopiedOut(true);
      window.setTimeout(() => setCopiedOut(false), 1500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = output;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedOut(true);
      window.setTimeout(() => setCopiedOut(false), 1500);
    }
  };

  // HTML / CSS Live Lab state
  const [htmlCode, setHtmlCode] = useState(HTML_TEMPLATES[0].html);
  const [cssCode, setCssCode] = useState(HTML_TEMPLATES[0].css);

  // Digital Logic & Sequential Simulator state
  const [compId, setCompId] = useState<LogicComponentId>('AND');
  const [viewMode, setViewMode] = useState<CircuitViewMode>('both');
  const [query, setQuery] = useState('');
  const [customExpr, setCustomExpr] = useState("A.B + C'");
  const [inputs, setInputs] = useState<Record<string, boolean>>({
    A: false,
    B: false,
    Cin: true,
    D0: true,
    D1: false,
    D2: false,
    D3: false,
    I0: true,
    I1: false,
    I: true,
    S: true,
    R: false,
    J: true,
    K: true,
    D: true,
    T: true,
    C: false,
  });
  const [qState, setQState] = useState(false);
  const [clkHigh, setClkHigh] = useState(false);
  const [clkAuto, setClkAuto] = useState(true);
  const [clkHz, setClkHz] = useState<0.5 | 1 | 2>(1);
  const [wave, setWave] = useState<number[]>([0, 1, 0, 1, 0, 1, 0, 1]);
  const cycleIdxRef = React.useRef(0);

  // Number Base / 2's Complement / Binary Arithmetic
  const [numInput, setNumInput] = useState('42');
  const [numBase, setNumBase] = useState<2 | 8 | 10 | 16>(10);
  const [tcInput, setTcInput] = useState('-13');
  const [tcBits, setTcBits] = useState<4 | 8 | 16>(8);
  const [binA, setBinA] = useState('1011');
  const [binB, setBinB] = useState('0110');
  const [binOp, setBinOp] = useState<'add' | 'sub'>('add');

  const parsedVal = parseInt(numInput.trim() || '0', numBase);
  const validNum = Number.isFinite(parsedVal) && parsedVal >= 0;

  const isFlipFlop = ['SR_FF', 'JK_FF', 'D_FF', 'T_FF'].includes(compId);

  const pulseClock = () => {
    setClkHigh(true);
    setWave((w) => [...w.slice(-11), 1]);
    if (isFlipFlop) {
      const res = evalLogicOutputs(compId, inputs, qState, customExpr);
      if (res.nextQ !== undefined) setQState(res.nextQ);
    }
    window.setTimeout(() => {
      setClkHigh(false);
    }, Math.max(120, Math.round(450 / clkHz)));
  };

  const activeSpec = LOGIC_COMPONENTS.find((c) => c.id === compId);
  const isBasicGate = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'].includes(compId);
  const inputKeys =
    compId === 'CUSTOM'
      ? evaluateBooleanExpr(customExpr, inputs).vars
      : (activeSpec?.inputs || ['A', 'B']).filter((k) => k !== 'CLK');

  const inputsRef = useRef(inputs);
  inputsRef.current = inputs;
  const customExprRef = useRef(customExpr);
  customExprRef.current = customExpr;
  const inputKeysRef = useRef(inputKeys);
  inputKeysRef.current = inputKeys;

  useEffect(() => {
    if (!clkAuto || subTab !== 'logic') return;
    const isFF = ['SR_FF', 'JK_FF', 'D_FF', 'T_FF'].includes(compId);
    const id = window.setInterval(() => {
      setClkHigh((prev) => {
        const next = !prev;
        setWave((w) => [...w.slice(-11), next ? 1 : 0]);
        if (next) {
          if (isFF) {
            setQState((curQ) => {
              const r = evalLogicOutputs(compId, inputsRef.current, curQ, customExprRef.current);
              return r.nextQ !== undefined ? r.nextQ : curQ;
            });
          } else if (compId === 'ENCODER_4_2') {
            cycleIdxRef.current = (cycleIdxRef.current + 1) % 4;
            const idx = cycleIdxRef.current;
            setInputs((prevIn) => ({
              ...prevIn,
              D0: idx === 0,
              D1: idx === 1,
              D2: idx === 2,
              D3: idx === 3,
            }));
          } else {
            const keys = inputKeysRef.current.slice(0, 3);
            if (keys.length > 0) {
              const total = 1 << keys.length;
              cycleIdxRef.current = (cycleIdxRef.current + 1) % total;
              const mask = cycleIdxRef.current;
              setInputs((prevIn) => {
                const updated = { ...prevIn };
                keys.forEach((k, idx) => {
                  updated[k] = Boolean((mask >> (keys.length - 1 - idx)) & 1);
                });
                return updated;
              });
            }
          }
        }
        return next;
      });
    }, Math.round(650 / clkHz));
    return () => window.clearInterval(id);
  }, [clkAuto, clkHz, compId, subTab]);

  const handleSmartQuery = (val: string) => {
    setQuery(val);
    const trimmed = val.trim();
    if (!trimmed) return;
    const matched = matchComponentByQuery(trimmed);
    if (matched) {
      setCompId(matched);
      cycleIdxRef.current = 0;
    } else if (/[A-Da-d]/.test(trimmed) && /[.+*'!~^()&|]/.test(trimmed)) {
      setCustomExpr(trimmed.toUpperCase());
      setCompId('CUSTOM');
      cycleIdxRef.current = 0;
    }
  };

  const logicEval = evalLogicOutputs(compId, inputs, qState, customExpr);
  const truth = buildTruthTable(compId, customExpr);
  const circuitSvg = buildCircuitSvg(compId, inputs, logicEval.outputs, customExpr, viewMode);
  const circuitW = isBasicGate && viewMode === 'both' ? 620 : 420;
  const tableSvg = buildTruthTableSvg(
    compId === 'CUSTOM' ? `Y = ${customExpr}` : activeSpec?.name || compId,
    truth.headers,
    truth.rows
  );

  const tcRes = computeTwosComplement(Number(tcInput || 0), tcBits);
  const binRes = computeBinaryArithmetic(binA, binB, binOp);

  const stampCodeCard = () => {
    const lines = code.split('\n').slice(0, 18);
    const w = 440;
    const h = Math.max(120, 48 + lines.length * 19);
    const escapedLines = lines
      .map(
        (l, i) =>
          `<text x="36" y="${54 + i * 19}" font-size="12" font-family="IBM Plex Mono,monospace" fill="#e2e8f0">${l
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')}</text>
           <text x="16" y="${54 + i * 19}" font-size="10" font-family="IBM Plex Mono,monospace" fill="#64748b">${i + 1}</text>`
      )
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect width="${w}" height="${h}" rx="10" fill="#0f172a" stroke="#7c1627" stroke-width="2"/>
      <rect width="${w}" height="30" rx="8" fill="#1e293b"/>
      <text x="16" y="20" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#f1a7b3">${lang.toUpperCase()} CODE</text>
      ${escapedLines}
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), w, h, `${lang.toUpperCase()} Code`);
  };

  const stampWebCodeCard = () => {
    const combined = `<!-- HTML -->\n${htmlCode}\n\n/* CSS */\n${cssCode}`;
    const lines = combined.split('\n').slice(0, 22);
    const w = 480;
    const h = Math.max(140, 48 + lines.length * 18);
    const escapedLines = lines
      .map(
        (l, i) =>
          `<text x="36" y="${52 + i * 18}" font-size="11.5" font-family="IBM Plex Mono,monospace" fill="#e2e8f0">${l
            .slice(0, 58)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')}</text>
           <text x="14" y="${52 + i * 18}" font-size="9.5" font-family="IBM Plex Mono,monospace" fill="#64748b">${i + 1}</text>`
      )
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect width="${w}" height="${h}" rx="10" fill="#0f172a" stroke="#7c1627" stroke-width="2"/>
      <rect width="${w}" height="28" rx="8" fill="#1e293b"/>
      <text x="16" y="19" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#f1a7b3">HTML / CSS</text>
      ${escapedLines}
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), w, h, 'HTML / CSS Code');
  };

  const stampBinarySteps = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="190" viewBox="0 0 380 190">
      <rect x="2" y="2" width="376" height="186" rx="12" fill="#ffffff" stroke="#7c1627" stroke-width="2"/>
      <text x="20" y="30" font-size="14" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#7c1627">Binary ${binOp === 'add' ? 'Addition' : 'Subtraction'} (${binRes.decA} ${binOp === 'add' ? '+' : '−'} ${binRes.decB} = ${binRes.decRes})</text>
      ${binOp === 'add' ? `<text x="340" y="64" text-anchor="end" font-size="14" font-family="IBM Plex Mono,monospace" fill="#d97706">carry: ${binRes.carryRow}</text>` : ''}
      <text x="340" y="96" text-anchor="end" font-size="22" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#0f172a">${binRes.cleanA}</text>
      <text x="115" y="128" font-size="20" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">${binOp === 'add' ? '+' : '−'}</text>
      <text x="340" y="128" text-anchor="end" font-size="22" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#0f172a">${binRes.cleanB}</text>
      <line x1="100" y1="138" x2="350" y2="138" stroke="#14213d" stroke-width="2.5"/>
      <text x="340" y="166" text-anchor="end" font-size="24" font-family="IBM Plex Mono,monospace" font-weight="800" fill="#15803d">${binRes.resultBin}</text>
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), 380, 190, 'Binary Calculation');
  };

  const resolvedWidth =
    sizeMode === 'full'
      ? undefined
      : customWidth
      ? `${customWidth}px`
      : sizeMode === 'wide'
      ? 'min(880px, calc(100vw - 24px))'
      : '500px';

  return (
    <div
      ref={panelRef}
      style={
        sizeMode === 'full'
          ? { inset: '16px' }
          : pos
          ? { left: `${pos.x}px`, top: `${pos.y}px`, width: resolvedWidth }
          : { right: '16px', top: '64px', width: resolvedWidth }
      }
      className={`no-print fixed z-[60] flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900 ${
        sizeMode === 'full' ? 'max-h-[calc(100vh-32px)]' : 'max-h-[88vh] max-w-[calc(100vw-24px)]'
      }`}
    >
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onPointerCancel={handleHeaderPointerUp}
        className={`mb-3 flex items-center justify-between gap-2 rounded-lg border border-transparent px-1 py-0.5 ${
          sizeMode === 'full' ? '' : 'cursor-grab touch-none select-none active:cursor-grabbing hover:bg-slate-50 dark:hover:bg-slate-800/60'
        }`}
        title={sizeMode === 'full' ? 'ICT Lab (Full Screen)' : 'Drag header to move ICT Lab anywhere'}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {sizeMode !== 'full' && (
            <GripVertical className="h-4 w-4 shrink-0 text-slate-400" />
          )}
          <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
            ICT Lab (Logic · Adders · Flip-Flops · 2&apos;s Comp · C/Py)
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {pos && sizeMode !== 'full' && (
            <button
              type="button"
              onClick={() => setPos(null)}
              className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Snap back to top-right"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={cycleSizeMode}
            className="flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            title={
              sizeMode === 'compact'
                ? 'Expand to Wide view'
                : sizeMode === 'wide'
                ? 'Expand to Full Screen'
                : 'Return to Compact floating view'
            }
          >
            {sizeMode === 'full' ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Compact</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>{sizeMode === 'compact' ? 'Wide' : 'Full'}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Close ICT Lab"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 text-[11px] dark:bg-slate-800">
        {(
          [
            ['logic', 'Logic'],
            ['binary', "2's Comp"],
            ['code', 'C / Py'],
            ['html', 'HTML/CSS'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`rounded-md py-1.5 font-semibold transition ${
              subTab === id
                ? 'bg-[#7c1627] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pr-1">
        {subTab === 'logic' && (
          <div className="space-y-2.5 text-xs">
            {/* Smart Type Box */}
            <input
              type="text"
              value={query}
              onChange={(e) => handleSmartQuery(e.target.value)}
              placeholder="Type gate/IC or expression: Full Adder, JK, MUX, A.B + C'…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
            />

            {/* Quick Category Selector */}
            <div className="flex flex-wrap gap-1">
              {LOGIC_COMPONENTS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCompId(c.id);
                    setQuery('');
                  }}
                  className={`rounded border px-2 py-1 font-mono text-[10px] font-semibold transition ${
                    compId === c.id
                      ? 'border-[#7c1627] bg-[#7c1627] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {c.id.replace(/_/g, ' ')}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCompId('CUSTOM')}
                className={`rounded border px-2 py-1 font-mono text-[10px] font-semibold ${
                  compId === 'CUSTOM'
                    ? 'border-[#7c1627] bg-[#7c1627] text-white'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                EXPR
              </button>
            </div>

            {compId === 'CUSTOM' && (
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Boolean Expression (use A, B, C, D, +, ., ^, &apos;, !)
                <input
                  type="text"
                  value={customExpr}
                  onChange={(e) => setCustomExpr(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            )}

            {/* View Switcher for Basic Gates (Symbol + Real Electrical Circuit) */}
            {isBasicGate && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 dark:border-slate-700 dark:bg-slate-800/70">
                <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  Diagram View:
                </span>
                <div className="flex gap-1">
                  {(
                    [
                      ['both', 'Both'],
                      ['circuit', 'Circuit (Switch/LED)'],
                      ['gate', 'IEEE Gate'],
                    ] as const
                  ).map(([vm, label]) => (
                    <button
                      key={vm}
                      type="button"
                      onClick={() => setViewMode(vm)}
                      className={`rounded px-2 py-0.5 text-[10px] font-bold transition ${
                        viewMode === vm
                          ? 'bg-[#7c1627] text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live Circuit / Block SVG Preview */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
              <img
                src={svgToDataUrl(circuitSvg)}
                alt="Logic Diagram"
                className={`mx-auto block w-auto max-w-full ${
                  sizeMode === 'full' ? 'max-h-[46vh]' : sizeMode === 'wide' ? 'max-h-[360px]' : 'h-auto w-full'
                }`}
              />
            </div>

            {/* Interactive Input Switches & Real-Time Clock */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="flex flex-wrap items-center gap-1.5">
                {inputKeys.map((k) => {
                  const on = !!inputs[k];
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setInputs((prev) => ({ ...prev, [k]: !prev[k] }))}
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold text-white transition ${
                        on ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-slate-500 hover:bg-slate-600'
                      }`}
                    >
                      {k}={on ? 1 : 0}
                    </button>
                  );
                })}
              </div>

              {/* Clock controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={pulseClock}
                  className={`flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-bold text-white ${
                    clkHigh ? 'bg-amber-500' : 'bg-amber-700 hover:bg-amber-600'
                  }`}
                  title="Single Clock Edge ↑"
                >
                  <Activity className="h-3 w-3" />
                  CLK
                </button>
                <button
                  type="button"
                  onClick={() => setClkAuto((a) => !a)}
                  className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold ${
                    clkAuto
                      ? 'bg-[#c92a2a] text-white'
                      : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {clkAuto ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {clkAuto ? 'Pause Auto' : 'Auto Run'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cycleIdxRef.current = 0;
                    setQState(false);
                    setInputs((prev) => {
                      const next = { ...prev };
                      inputKeys.forEach((k) => { next[k] = false; });
                      return next;
                    });
                  }}
                  className="flex items-center justify-center rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"
                  title="Reset inputs to 0"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
                <select
                  value={clkHz}
                  onChange={(e) => setClkHz(Number(e.target.value) as 0.5 | 1 | 2)}
                  className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] dark:border-slate-600 dark:bg-slate-900"
                >
                  <option value={0.5}>0.5Hz</option>
                  <option value={1}>1Hz</option>
                  <option value={2}>2Hz</option>
                </select>
              </div>
            </div>

            {/* Live Clock Waveform Bar */}
            {isFlipFlop && (
              <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 dark:border-amber-900/60 dark:bg-amber-950/30">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300">CLK Wave:</span>
                  <svg width="168" height="22" viewBox="0 0 168 22">
                    <path
                      d={wave
                        .map((v, i) => {
                          const x = i * 14;
                          const y = v ? 4 : 18;
                          if (i === 0) return `M ${x} ${y} L ${x + 14} ${y}`;
                          const prevY = wave[i - 1] ? 4 : 18;
                          return `${prevY !== y ? `L ${x} ${y}` : ''} L ${x + 14} ${y}`;
                        })
                        .join(' ')}
                      fill="none"
                      stroke="#d97706"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                  Q={logicEval.outputs.Q === '?' ? '?' : logicEval.outputs.Q ? 1 : 0}
                </span>
              </div>
            )}

            {/* Stamp Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onInsertStamp(
                    svgToDataUrl(circuitSvg),
                    circuitW,
                    212,
                    activeSpec?.name || customExpr
                  )
                }
                className="flex items-center justify-center gap-1 rounded-lg bg-[#7c1627] py-1.5 font-semibold text-white hover:bg-[#61111e]"
              >
                <Stamp className="h-3.5 w-3.5" />
                Stamp Circuit / Block
              </button>
              <button
                type="button"
                onClick={() =>
                  onInsertStamp(
                    svgToDataUrl(tableSvg),
                    360,
                    Math.max(160, 58 + (truth.rows.length + 1) * 26),
                    `${activeSpec?.name || compId} Truth Table`
                  )
                }
                className="flex items-center justify-center gap-1 rounded-lg border border-[#7c1627]/40 bg-[#fcf3f5] py-1.5 font-semibold text-[#7c1627] hover:bg-[#f8e4e8] dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
              >
                <Stamp className="h-3.5 w-3.5" />
                Stamp Truth Table
              </button>
            </div>

            {/* Dynamic Truth Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-center font-mono text-[11px]">
                <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <tr>
                    {truth.headers.map((hd) => (
                      <th key={hd} className="px-2 py-1.5 font-bold">
                        {hd}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {truth.rows.map((row, ri) => {
                    // Highlight row matching current inputs when combinational
                    const matchesCurrent =
                      !isFlipFlop &&
                      compId !== 'ENCODER_4_2' &&
                      truth.headers.every((hd, ci) => {
                        if (!(hd in inputs)) return true;
                        return (inputs[hd] ? '1' : '0') === row[ci];
                      });
                    return (
                      <tr
                        key={ri}
                        className={`border-t border-slate-100 dark:border-slate-800 ${
                          matchesCurrent ? 'bg-emerald-50 font-bold dark:bg-emerald-950/40' : ''
                        }`}
                      >
                        {row.map((cell, ci) => (
                          <td
                            key={ci}
                            className={`px-2 py-1 ${
                              cell === '1'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : cell === '?'
                                ? 'text-red-600'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {subTab === 'binary' && (
          <div className="space-y-3.5 text-xs">
            {/* Number Base Converter */}
            <section className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="mb-2 font-semibold text-slate-800 dark:text-slate-100">
                Number Base Converter
              </div>
              <div className="mb-2 flex gap-2">
                <select
                  value={numBase}
                  onChange={(e) => setNumBase(Number(e.target.value) as 2 | 8 | 10 | 16)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value={10}>DEC</option>
                  <option value={2}>BIN</option>
                  <option value={8}>OCT</option>
                  <option value={16}>HEX</option>
                </select>
                <input
                  type="text"
                  value={numInput}
                  onChange={(e) => setNumInput(e.target.value)}
                  className="flex-1 rounded-md border border-slate-200 px-2.5 py-1.5 font-mono outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                <div className="rounded bg-slate-50 px-2 py-1.5 dark:bg-slate-800">
                  BIN: <span className="font-bold text-[#7c1627] dark:text-[#f1a7b3]">{validNum ? parsedVal.toString(2) : '—'}</span>
                </div>
                <div className="rounded bg-slate-50 px-2 py-1.5 dark:bg-slate-800">
                  OCT: <span className="font-bold text-[#7c1627] dark:text-[#f1a7b3]">{validNum ? parsedVal.toString(8) : '—'}</span>
                </div>
                <div className="rounded bg-slate-50 px-2 py-1.5 dark:bg-slate-800">
                  DEC: <span className="font-bold text-[#7c1627] dark:text-[#f1a7b3]">{validNum ? parsedVal.toString(10) : '—'}</span>
                </div>
                <div className="rounded bg-slate-50 px-2 py-1.5 dark:bg-slate-800">
                  HEX: <span className="font-bold text-[#7c1627] dark:text-[#f1a7b3]">{validNum ? parsedVal.toString(16).toUpperCase() : '—'}</span>
                </div>
              </div>
            </section>

            {/* 1's & 2's Complement */}
            <section className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  1&apos;s &amp; 2&apos;s Complement (Signed)
                </span>
                <select
                  value={tcBits}
                  onChange={(e) => setTcBits(Number(e.target.value) as 4 | 8 | 16)}
                  className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value={4}>4-bit</option>
                  <option value={8}>8-bit</option>
                  <option value={16}>16-bit</option>
                </select>
              </div>
              <input
                type="number"
                value={tcInput}
                onChange={(e) => setTcInput(e.target.value)}
                placeholder="e.g. -13"
                className="mb-2 w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-sm outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
              />
              {tcRes.outOfRange && (
                <p className="mb-1.5 text-[10px] text-amber-600">
                  Clamped to {tcBits}-bit signed range.
                </p>
              )}
              <div className="space-y-1 font-mono text-[11px]">
                <div className="flex justify-between rounded bg-slate-50 px-2 py-1 dark:bg-slate-800">
                  <span className="text-slate-500">Magnitude |{tcRes.clamped}|</span>
                  <span>{tcRes.absBin}</span>
                </div>
                <div className="flex justify-between rounded bg-slate-50 px-2 py-1 dark:bg-slate-800">
                  <span className="text-slate-500">1&apos;s Complement (Flip)</span>
                  <span className="text-blue-700 dark:text-blue-300">{tcRes.ones}</span>
                </div>
                <div className="flex justify-between rounded border border-emerald-200 bg-emerald-50 px-2 py-1.5 font-bold dark:border-emerald-900 dark:bg-emerald-950/40">
                  <span className="text-emerald-800 dark:text-emerald-300">2&apos;s Complement (+1)</span>
                  <span className="text-emerald-700 dark:text-emerald-300">{tcRes.twos}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onInsertText(
                    `${tcBits}-bit 2's Complement of ${tcRes.clamped}:\nBinary: ${tcRes.absBin}\n1's Comp: ${tcRes.ones}\n2's Comp: ${tcRes.twos} (0x${tcRes.hex})\n`
                  )
                }
                className="mt-2 w-full rounded-md border border-slate-200 py-1.5 text-[11px] font-medium hover:border-[#7c1627] dark:border-slate-700"
              >
                Insert Steps into Note
              </button>
            </section>

            {/* Binary Addition & Subtraction */}
            <section className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Binary Addition / Subtraction
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setBinOp('add')}
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                      binOp === 'add' ? 'bg-[#7c1627] text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    + Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setBinOp('sub')}
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                      binOp === 'sub' ? 'bg-[#7c1627] text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    − Sub
                  </button>
                </div>
              </div>
              <div className="mb-2 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={binA}
                  onChange={(e) => setBinA(e.target.value.replace(/[^01]/g, ''))}
                  placeholder="Binary A"
                  className="rounded border border-slate-200 px-2.5 py-1.5 font-mono outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={binB}
                  onChange={(e) => setBinB(e.target.value.replace(/[^01]/g, ''))}
                  placeholder="Binary B"
                  className="rounded border border-slate-200 px-2.5 py-1.5 font-mono outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-right font-mono text-sm leading-6 dark:bg-slate-950">
                {binOp === 'add' && (
                  <div className="text-[11px] text-amber-600">carry: {binRes.carryRow}</div>
                )}
                <div>{binRes.cleanA} ({binRes.decA})</div>
                <div className="border-b border-slate-300 pb-0.5 dark:border-slate-700">
                  {binOp === 'add' ? '+' : '−'} {binRes.cleanB} ({binRes.decB})
                </div>
                <div className="pt-0.5 text-base font-bold text-emerald-700 dark:text-emerald-400">
                  {binRes.resultBin} ({binRes.decRes})
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={stampBinarySteps}
                  className="flex-1 rounded-md bg-[#7c1627] py-1.5 text-[11px] font-semibold text-white hover:bg-[#61111e]"
                >
                  Stamp Work on Board
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBinA('10110');
                    setBinB('1101');
                  }}
                  className="rounded-md border border-slate-200 px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700"
                  title="Sample"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </section>
          </div>
        )}

        {subTab === 'code' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLang('c');
                    setCode(SAMPLE_C);
                    setOutput('');
                  }}
                  className={`rounded border px-3 py-1 font-mono font-semibold ${
                    lang === 'c'
                      ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLang('python');
                    setCode(SAMPLE_PY);
                    setOutput('');
                  }}
                  className={`rounded border px-3 py-1 font-mono font-semibold ${
                    lang === 'python'
                      ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Python
                </button>
              </div>
              <button
                type="button"
                onClick={() => setOutput(simulateCode(lang, code))}
                className="flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Play className="h-3 w-3" />
                Run Preview
              </button>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={sizeMode === 'full' ? 16 : sizeMode === 'wide' ? 13 : 10}
              spellCheck={false}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-[#c92a2a]"
            />

            {output && (
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-center justify-between border-b border-slate-200 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-500 dark:border-slate-700 dark:text-slate-300">
                  <span>Console Output</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={copyOutputText}
                      className="flex items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold normal-case text-slate-700 hover:border-[#7c1627] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {copiedOut ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      {copiedOut ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutput('')}
                      className="flex items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold normal-case text-red-600 hover:border-red-400 dark:border-slate-600 dark:bg-slate-900 dark:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  </div>
                </div>
                <pre className={`overflow-auto p-2.5 font-mono text-xs text-slate-800 dark:text-emerald-300 ${sizeMode === 'full' ? 'max-h-56' : 'max-h-32'}`}>
                  {output}
                </pre>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onInsertText(code + '\n')}
                className="flex-1 rounded-md border border-slate-200 py-2 text-xs font-medium hover:border-[#7c1627] dark:border-slate-700"
              >
                Insert into Note
              </button>
              <button
                type="button"
                onClick={stampCodeCard}
                className="flex-1 rounded-md bg-[#7c1627] py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
              >
                Stamp Code Card
              </button>
            </div>
          </div>
        )}

        {subTab === 'html' && (
          <div className="space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
                <Code2 className="h-3 w-3 text-[#7c1627]" />
                Templates:
              </span>
              {HTML_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setHtmlCode(tpl.html);
                    setCssCode(tpl.css);
                  }}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="block">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                  <span className="block text-[10px] font-bold uppercase text-[#7c1627] dark:text-[#f1a7b3]">
                    HTML (Auto-Close)
                  </span>
                  {(() => {
                    const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
                    const stack: string[] = [];
                    const re = /<\/?([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^>]*)?(\/?)>/g;
                    let m: RegExpExecArray | null;
                    while ((m = re.exec(htmlCode)) !== null) {
                      const raw = m[0];
                      const tag = m[1].toLowerCase();
                      if (voidTags.has(tag) || m[2] === '/') continue;
                      if (raw.startsWith('</')) {
                        const idx = stack.lastIndexOf(tag);
                        if (idx >= 0) stack.splice(idx, 1);
                      } else {
                        stack.push(tag);
                      }
                    }
                    const nextClose = stack[stack.length - 1];
                    if (!nextClose) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => setHtmlCode((prev) => `${prev}</${nextClose}>`)}
                        className="rounded bg-[#fcf3f5] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#7c1627] ring-1 ring-[#7c1627]/30 hover:bg-[#f6dbe0] dark:bg-[#3a1a20] dark:text-[#f1a7b3]"
                        title={`Insert closing </${nextClose}> tag`}
                      >
                        + &lt;/{nextClose}&gt;
                      </button>
                    );
                  })()}
                </div>
                <textarea
                  value={htmlCode}
                  onChange={(e) => {
                    const el = e.target;
                    const val = el.value;
                    const pos = el.selectionStart ?? val.length;
                    const prev = htmlCode;
                    const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
                    if (val.length === prev.length + 1 && val[pos - 1] === '>') {
                      const before = val.slice(0, pos);
                      const openMatch = /<([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^<>]*)?>$/.exec(before);
                      if (openMatch && !before.endsWith('/>') && !before.endsWith('-->')) {
                        const tag = openMatch[1].toLowerCase();
                        if (!voidTags.has(tag)) {
                          const closeStr = `</${tag}>`;
                          const after = val.slice(pos);
                          if (!after.toLowerCase().startsWith(closeStr)) {
                            setHtmlCode(before + closeStr + after);
                            requestAnimationFrame(() => {
                              el.selectionStart = pos;
                              el.selectionEnd = pos;
                            });
                            return;
                          }
                        }
                      }
                    }
                    setHtmlCode(val);
                  }}
                  rows={8}
                  spellCheck={false}
                  placeholder="Type <div> — auto-adds </div>!"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[11px] leading-4 text-amber-200 outline-none focus:border-[#c92a2a]"
                />
              </div>
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase text-sky-700 dark:text-sky-300">
                  CSS
                </span>
                <textarea
                  value={cssCode}
                  onChange={(e) => setCssCode(e.target.value)}
                  rows={8}
                  spellCheck={false}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[11px] leading-4 text-sky-200 outline-none focus:border-[#c92a2a]"
                />
              </label>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-bold uppercase text-slate-500">
                Live Output Preview
              </div>
              <iframe
                title="HTML CSS Live Preview"
                sandbox=""
                srcDoc={`<!doctype html><html><head><meta charset="utf-8"><style>${cssCode}</style></head><body>${htmlCode}</body></html>`}
                className={`w-full rounded-xl border border-slate-300 bg-white dark:border-slate-700 ${
                  sizeMode === 'full' ? 'h-[42vh]' : sizeMode === 'wide' ? 'h-72' : 'h-48'
                }`}
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  onInsertText(`<!-- HTML -->\n${htmlCode}\n\n/* CSS */\n${cssCode}\n`)
                }
                className="flex-1 rounded-md border border-slate-200 py-2 text-xs font-medium hover:border-[#7c1627] dark:border-slate-700"
              >
                Insert into Note
              </button>
              <button
                type="button"
                onClick={stampWebCodeCard}
                className="flex-1 rounded-md bg-[#7c1627] py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
              >
                Stamp Code Card
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom-right horizontal resize grip */}
      {sizeMode !== 'full' && (
        <div
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          onPointerCancel={handleResizePointerUp}
          title="Drag to resize ICT Lab width"
          className="absolute bottom-1 right-1 flex h-5 w-5 cursor-ew-resize touch-none items-end justify-end rounded-br-xl p-0.5 text-slate-400 hover:text-[#7c1627]"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
};
