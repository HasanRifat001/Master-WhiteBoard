import React, { useCallback, useEffect, useRef, useState } from 'react';
import { buildScannableQr } from '../lib/shareUrl';
import { Check, Copy, CornerDownLeft, GripHorizontal, QrCode, X } from 'lucide-react';
import { Translations } from '../i18n';
import {
  AngleMode,
  derivative,
  evaluate,
  factorize,
  formatResult,
  FractionValue,
  getAns,
  getPreAns,
  integrate,
  mMinus,
  mPlus,
  mRecall,
  ranInt,
  ranNum,
  setAngleMode as engineSetAngleMode,
  setAns,
  setVar,
  summation,
  toDMS,
  toEng,
  toFraction,
} from '../lib/fx991ex/calculator';
import { CalcAppMode, CalcKeyDef, KEY_ROWS } from './fx991ex/keyLayout';
import { ConstantsOverlay, EngineerConverterOverlay, MenuScreen } from './fx991ex/ExtraPanels';
import {
  BaseNModeScreen,
  ComplexModeScreen,
  DistributionModeScreen,
  EquationModeScreen,
  InequalityModeScreen,
  MatrixModeScreen,
  RatioModeScreen,
  SpreadsheetModeScreen,
  StatModeScreen,
  TableModeScreen,
  VectorModeScreen,
} from './fx991ex/ModeScreens';
import {
  buildFx991QrPacket,
  decodeFx991Qr,
  formatNaturalDisplay,
} from '../lib/fx991ex/qrEncoder';

interface CalculatorPanelProps {
  open: boolean;
  onClose: () => void;
  onInsertResult?: (text: string) => void;
  onPlotExpr?: (expr: string) => void;
  t: Translations;
}

const CALC_HISTORY_KEY = 'mw_fx991ex_history_v1';

function loadCalcHistory(): Array<{ expr: string; result: string }> {
  try {
    const raw = localStorage.getItem(CALC_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((h) => h && typeof h.expr === 'string' && typeof h.result === 'string')
        .slice(0, 30);
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'M', 'x', 'y'];

type DialogType =
  | null
  | 'CONST'
  | 'CONV'
  | 'STO'
  | 'RCL'
  | 'SETUP'
  | 'HISTORY'
  | 'INTEGRAL'
  | 'DERIV'
  | 'SIGMA'
  | 'SOLVE'
  | 'CALC'
  | 'QR';

function keyStyle(color: CalcKeyDef['color']): string {
  switch (color) {
    case 'shift':
      return 'bg-amber-400 text-slate-950 border-amber-500 hover:bg-amber-300 font-extrabold';
    case 'alpha':
      return 'bg-rose-600 text-white border-rose-700 hover:bg-rose-500 font-extrabold';
    case 'nav':
      return 'bg-slate-600 text-white border-slate-500 hover:bg-slate-500';
    case 'blue':
      return 'bg-sky-700 text-white border-sky-600 hover:bg-sky-600 font-bold';
    case 'red':
      return 'bg-[#9b1b30] text-white border-[#7c1627] hover:bg-[#b82039] font-bold';
    case 'orange':
      return 'bg-amber-600 text-white border-amber-500 hover:bg-amber-500 font-bold';
    case 'equals':
      return 'bg-[#7c1627] text-white border-[#a8263b] hover:bg-[#961e32] font-extrabold text-sm';
    case 'white':
      return 'bg-slate-100 text-slate-950 border-slate-300 hover:bg-white font-bold text-xs';
    case 'dark':
      return 'bg-slate-700 text-white border-slate-600 hover:bg-slate-600 font-bold text-xs';
    default:
      return 'bg-[#2a313a] text-slate-100 border-slate-600/80 hover:bg-[#38414d] font-semibold';
  }
}

export const CalculatorPanel: React.FC<CalculatorPanelProps> = ({
  open,
  onClose,
  onInsertResult,
  onPlotExpr,
  t,
}) => {
  const [mode, setMode] = useState<CalcAppMode>('CALC');
  const [showMenu, setShowMenu] = useState(false);
  const [dialog, setDialog] = useState<DialogType>(null);

  const [input, setInput] = useState('');
  const [result, setResult] = useState('');
  const [numVal, setNumVal] = useState<number | null>(null);
  const [fracVal, setFracVal] = useState<FractionValue | null>(null);
  const [fmtMode, setFmtMode] = useState<'dec' | 'frac' | 'eng' | 'dms'>('dec');
  const [error, setError] = useState('');
  const [justEvaled, setJustEvaled] = useState(false);

  const [isShift, setIsShift] = useState(false);
  const [isAlpha, setIsAlpha] = useState(false);
  const [isHyp, setIsHyp] = useState(false);
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [dispFormat, setDispFormat] = useState<string>('NORM');
  const [vars, setVars] = useState<Record<string, number>>(() =>
    Object.fromEntries(VARS.map((v) => [v, 0]))
  );
  const [hasM, setHasM] = useState(false);
  const [history, setHistory] = useState<Array<{ expr: string; result: string }>>(loadCalcHistory);
  const [histCursor, setHistCursor] = useState(-1);
  const [copiedRes, setCopiedRes] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrDecodeInput, setQrDecodeInput] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CALC_HISTORY_KEY, JSON.stringify(history.slice(0, 30)));
    } catch {
      // ignore quota errors
    }
  }, [history]);

  // Calculus / Solver dialog inputs
  const [dlgExpr, setDlgExpr] = useState('x^2');
  const [dlgA, setDlgA] = useState('0');
  const [dlgB, setDlgB] = useState('2');
  const [dlgRes, setDlgRes] = useState('');

  // Dragging
  const [pos, setPos] = useState({ x: -1, y: -1 });
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    engineSetAngleMode(angleMode);
  }, [angleMode]);

  const formatWithSetup = useCallback(
    (v: number): string => {
      if (!Number.isFinite(v)) return v > 0 ? '∞' : '-∞';
      if (Number.isNaN(v)) return 'Math Error';
      if (dispFormat.startsWith('FIX')) {
        const d = parseInt(dispFormat.split(' ')[1] || '2', 10);
        return v.toFixed(d);
      }
      if (dispFormat.startsWith('SCI')) {
        const d = parseInt(dispFormat.split(' ')[1] || '3', 10);
        return v.toExponential(d);
      }
      return formatResult(v);
    },
    [dispFormat]
  );

  const runEval = useCallback(
    (exprToEval?: string) => {
      const target = (exprToEval ?? input).trim();
      if (!target) return;
      try {
        const val = evaluate(target, vars);
        setAns(val);
        setNumVal(val);
        setFracVal(toFraction(val));
        setFmtMode('dec');
        const out = formatWithSetup(val);
        setResult(out);
        setError('');
        setJustEvaled(true);
        setHistory((h) => [{ expr: target, result: out }, ...h].slice(0, 30));
        setHistCursor(-1);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Syntax Error');
        setResult('');
        setNumVal(null);
        setFracVal(null);
        setJustEvaled(false);
      }
    },
    [input, vars, formatWithSetup]
  );

  const append = useCallback(
    (token: string) => {
      setError('');
      setInput((prev) => {
        if (justEvaled && /^[\d.(]/.test(token)) return token;
        if (justEvaled && /^[+\-×÷^]/.test(token)) return `Ans${token}`;
        return prev + token;
      });
      if (justEvaled) setResult('');
      setJustEvaled(false);
    },
    [justEvaled]
  );

  const handleAction = useCallback(
    (key: CalcKeyDef) => {
      let act = key.action;
      if (isShift && key.shiftAction) {
        act = key.shiftAction;
        setIsShift(false);
      } else if (isAlpha && key.alphaAction) {
        act = key.alphaAction;
        setIsAlpha(false);
      } else if (act !== 'SHIFT' && act !== 'ALPHA' && act !== 'HYP') {
        setIsShift(false);
        setIsAlpha(false);
      }

      if (act === 'SHIFT') {
        setIsShift((v) => !v);
        setIsAlpha(false);
        return;
      }
      if (act === 'ALPHA') {
        setIsAlpha((v) => !v);
        setIsShift(false);
        return;
      }
      if (act === 'HYP') {
        setIsHyp((v) => !v);
        return;
      }
      if (act === 'MENU') {
        setShowMenu((v) => !v);
        setDialog(null);
        return;
      }
      if (act === 'SETUP') {
        setDialog('SETUP');
        return;
      }
      if (act === 'CONST') {
        setDialog('CONST');
        return;
      }
      if (act === 'CONVPLUS') {
        setDialog('CONV');
        return;
      }
      if (act === 'HISTORY') {
        setDialog('HISTORY');
        return;
      }
      if (act === 'STO') {
        setDialog('STO');
        return;
      }
      if (act === 'RCL') {
        setDialog('RCL');
        return;
      }
      if (act === 'INTEGRAL') {
        setDlgExpr(input || 'x^2');
        setDlgA('0');
        setDlgB('2');
        setDlgRes('');
        setDialog('INTEGRAL');
        return;
      }
      if (act === 'DERIV') {
        setDlgExpr(input || 'x^2');
        setDlgA('3');
        setDlgRes('');
        setDialog('DERIV');
        return;
      }
      if (act === 'SIGMA') {
        setDlgExpr(input || 'x');
        setDlgA('1');
        setDlgB('10');
        setDlgRes('');
        setDialog('SIGMA');
        return;
      }
      if (act === 'SOLVE') {
        setDlgExpr(input || 'x^2 - 5*x + 6');
        setDlgA('1');
        setDlgRes('');
        setDialog('SOLVE');
        return;
      }
      if (act === 'CALC') {
        setDlgExpr(input || '2*x + 3');
        setDlgA(String(vars.x || 5));
        setDlgRes('');
        setDialog('CALC');
        return;
      }

      // Direct mode jumps
      if (act.startsWith('MODE_')) {
        setMode(act.replace('MODE_', '') as CalcAppMode);
        setShowMenu(false);
        return;
      }

      if (act === 'CLR') {
        setInput('');
        setResult('');
        setError('');
        setNumVal(null);
        setFracVal(null);
        setFmtMode('dec');
        setJustEvaled(false);
        return;
      }
      if (act === 'CLRALL') {
        setInput('');
        setResult('');
        setError('');
        setNumVal(null);
        setFracVal(null);
        setHistory([]);
        setHasM(false);
        setVars(Object.fromEntries(VARS.map((v) => [v, 0])));
        setJustEvaled(false);
        return;
      }
      if (act === 'DEL') {
        setInput((p) => p.slice(0, -1));
        setError('');
        return;
      }
      if (act === '=') {
        runEval();
        return;
      }
      if (act === 'SD') {
        if (numVal === null) return;
        setFmtMode((m) => (m === 'frac' ? 'dec' : 'frac'));
        return;
      }
      if (act === 'ENG') {
        if (numVal === null) return;
        setFmtMode((m) => (m === 'eng' ? 'dec' : 'eng'));
        return;
      }
      if (act === 'DMS') {
        if (numVal === null) return;
        setFmtMode((m) => (m === 'dms' ? 'dec' : 'dms'));
        return;
      }
      if (act === 'MPLUS') {
        try {
          const v = numVal ?? evaluate(input, vars);
          mPlus(v);
          setVars((prev) => ({ ...prev, M: mRecall() }));
          setHasM(true);
          setResult(`M = ${formatWithSetup(mRecall())}`);
        } catch {
          setError('Syntax Error');
        }
        return;
      }
      if (act === 'MMINUS') {
        try {
          const v = numVal ?? evaluate(input, vars);
          mMinus(v);
          setVars((prev) => ({ ...prev, M: mRecall() }));
          setHasM(true);
          setResult(`M = ${formatWithSetup(mRecall())}`);
        } catch {
          setError('Syntax Error');
        }
        return;
      }
      if (act === 'FACTOR') {
        try {
          const n = numVal ?? evaluate(input, vars);
          const f = factorize(n);
          const counts = new Map<number, number>();
          f.forEach((p) => counts.set(p, (counts.get(p) || 0) + 1));
          const formatted = Array.from(counts.entries())
            .map(([p, c]) => (c > 1 ? `${p}^${c}` : `${p}`))
            .join(' × ');
          setResult(formatted);
          setError('');
        } catch {
          setError('Math Error');
        }
        return;
      }
      if (act === 'RAN') {
        append(String(ranNum()));
        return;
      }
      if (act === 'RANINT') {
        append(String(ranInt(1, 100)));
        return;
      }
      if (act === 'LEFT' || act === 'RIGHT' || act === 'UP' || act === 'DOWN') {
        if (act === 'UP' && history.length > 0) {
          const nextIdx = Math.min(history.length - 1, histCursor + 1);
          setHistCursor(nextIdx);
          setInput(history[nextIdx].expr);
          setResult(history[nextIdx].result);
        } else if (act === 'DOWN' && history.length > 0) {
          const nextIdx = Math.max(-1, histCursor - 1);
          setHistCursor(nextIdx);
          if (nextIdx === -1) {
            setInput('');
            setResult('');
          } else {
            setInput(history[nextIdx].expr);
            setResult(history[nextIdx].result);
          }
        }
        return;
      }

      if (act.startsWith('ALPHA_')) {
        append(act.replace('ALPHA_', ''));
        return;
      }

      const tokenMap: Record<string, string> = {
        SIN: isHyp ? 'sinh(' : 'sin(',
        COS: isHyp ? 'cosh(' : 'cos(',
        TAN: isHyp ? 'tanh(' : 'tan(',
        ASIN: isHyp ? 'asinh(' : 'asin(',
        ACOS: isHyp ? 'acosh(' : 'acos(',
        ATAN: isHyp ? 'atanh(' : 'atan(',
        SQRT: 'sqrt(',
        CBRT: 'cbrt(',
        SQ: '^2',
        CUBE: '^3',
        POW: '^',
        RECIP: '^(-1)',
        FACT: '!',
        LOG: 'log(',
        LN: 'ln(',
        LOGAX: 'logb(',
        '10X': '10^(',
        EXP: 'exp(',
        EXP10: '×10^',
        PI: 'π',
        EULER: 'e',
        NEG: '-',
        ABS: 'abs(',
        MOD: ' mod ',
        FRAC: '/',
        NCR: 'C',
        NPR: 'P',
        GCD: 'gcd(',
        LCM: 'lcm(',
        POL: 'Pol(',
        REC: 'Rec(',
        ANS: 'Ans',
        PREANS: 'PreAns',
      };

      if (tokenMap[act]) {
        append(tokenMap[act]);
        if (isHyp && ['SIN', 'COS', 'TAN', 'ASIN', 'ACOS', 'ATAN'].includes(act)) setIsHyp(false);
        return;
      }
      append(act);
    },
    [
      isShift,
      isAlpha,
      isHyp,
      input,
      vars,
      numVal,
      justEvaled,
      history,
      histCursor,
      append,
      runEval,
      formatWithSetup,
    ]
  );

  // Physical PC keyboard support when calculator is open in CALC mode
  useEffect(() => {
    if (!open || mode !== 'CALC' || showMenu || dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (/^[0-9.()+\-*/^]$/.test(e.key)) {
        e.preventDefault();
        append(e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key === '-' ? '−' : e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        runEval();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setInput((p) => p.slice(0, -1));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setInput('');
        setResult('');
        setError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, mode, showMenu, dialog, append, runEval]);

  const displayResult = error
    ? error
    : numVal !== null && fmtMode === 'frac' && fracVal
      ? `${fracVal.n} / ${fracVal.d}`
      : numVal !== null && fmtMode === 'eng'
        ? toEng(numVal)
        : numVal !== null && fmtMode === 'dms'
          ? toDMS(numVal)
          : result;

  const qrPacket = buildFx991QrPacket(input, displayResult || '0', angleMode, mode);

  useEffect(() => {
    if (!open || dialog !== 'QR') return;
    let cancelled = false;
    buildScannableQr(qrPacket.url, 240)
      .then((u) => {
        if (!cancelled) setQrDataUrl(u);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, dialog, qrPacket.url]);

  if (!open) return null;

  const copyText = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedRes(true);
      window.setTimeout(() => setCopiedRes(false), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  const runCalculusDialog = () => {
    try {
      if (dialog === 'INTEGRAL') {
        const a = parseFloat(dlgA);
        const b = parseFloat(dlgB);
        const v = integrate((x) => evaluate(dlgExpr, { ...vars, x }), a, b);
        setDlgRes(formatWithSetup(v));
      } else if (dialog === 'DERIV') {
        const x0 = parseFloat(dlgA);
        const v = derivative((x) => evaluate(dlgExpr, { ...vars, x }), x0);
        setDlgRes(formatWithSetup(v));
      } else if (dialog === 'SIGMA') {
        const a = Math.round(parseFloat(dlgA));
        const b = Math.round(parseFloat(dlgB));
        if (b - a > 10000) throw new Error('Max 10,000 terms');
        const v = summation((i) => evaluate(dlgExpr, { ...vars, x: i, k: i, n: i }), a, b);
        setDlgRes(formatWithSetup(v));
      } else if (dialog === 'CALC') {
        const x0 = parseFloat(dlgA);
        const v = evaluate(dlgExpr, { ...vars, x: x0 });
        setDlgRes(formatWithSetup(v));
      } else if (dialog === 'SOLVE') {
        // Newton-Raphson solver for f(x) = 0
        let x = parseFloat(dlgA) || 0;
        const f = (t: number) => evaluate(dlgExpr, { ...vars, x: t });
        for (let i = 0; i < 80; i++) {
          const fx = f(x);
          const dfx = derivative(f, x);
          if (Math.abs(dfx) < 1e-12) break;
          const next = x - fx / dfx;
          if (Math.abs(next - x) < 1e-10) {
            x = next;
            break;
          }
          x = next;
        }
        setDlgRes(`x ≈ ${formatWithSetup(x)}`);
      }
    } catch (e) {
      setDlgRes(e instanceof Error ? e.message : 'Math Error');
    }
  };

  const posClass = pos.x < 0 ? 'right-4 bottom-16' : '';
  const panelStyle: React.CSSProperties =
    pos.x < 0 ? {} : { left: pos.x, top: pos.y };

  return (
    <div
      ref={panelRef}
      style={panelStyle}
      className={`no-print fixed z-[70] w-[392px] max-w-[calc(100vw-16px)] select-none rounded-2xl border border-slate-600/90 bg-gradient-to-b from-[#232a32] to-[#171c22] p-3 text-slate-100 shadow-2xl ${posClass}`}
    >
      {/* Draggable ClassWiz Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          const rect = e.currentTarget.parentElement!.getBoundingClientRect();
          dragRef.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPos({
            x: Math.max(4, Math.min(window.innerWidth - 180, e.clientX - dragRef.current.dx)),
            y: Math.max(4, Math.min(window.innerHeight - 120, e.clientY - dragRef.current.dy)),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        className="mb-2 flex cursor-grab items-center justify-between active:cursor-grabbing"
      >
        <div className="flex items-center gap-1.5">
          <GripHorizontal className="h-4 w-4 text-slate-500" />
          <span className="text-xs font-extrabold tracking-widest text-white">fx-991EX</span>
          <span className="rounded bg-[#7c1627] px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-white">
            CLASSWIZ
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setDialog((d) => (d === 'HISTORY' ? null : 'HISTORY'))}
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition ${
              dialog === 'HISTORY'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
            }`}
            title="Toggle Calculation History (Saved)"
          >
            Hist{history.length > 0 ? ` (${history.length})` : ''}
          </button>
          {onPlotExpr && /[xX]/.test(input) && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onPlotExpr(input.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-'))}
              className="rounded-md bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-indigo-500"
              title="Open this expression in Multi-Graph Plotter"
            >
              Plot
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setDialog('QR')}
            className="flex items-center gap-1 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-500/35"
            title="fx-991EX ClassWiz QR Code & Decoder"
          >
            <QrCode className="h-3 w-3" /> QR
          </button>
          {(displayResult || input) && !error && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => copyText(displayResult || input)}
              className="rounded-md bg-slate-700 p-1 text-slate-200 hover:bg-slate-600"
              title="Copy result"
            >
              {copiedRes ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            </button>
          )}
          {onInsertResult && (displayResult || input) && !error && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onInsertResult(input && displayResult ? `${formatNaturalDisplay(input)} = ${displayResult}` : displayResult || input)}
              className="flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-600"
              title="Insert onto board"
            >
              <CornerDownLeft className="h-3 w-3" /> Insert
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-red-600 hover:text-white"
            aria-label="Close calculator"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Authentic High-Contrast LCD Display */}
      <div className="mb-2.5 rounded-xl border-[3px] border-slate-700 bg-[#b8c6a8] p-2 shadow-inner">
        {/* Status strip */}
        <div className="mb-1 flex items-center justify-between border-b border-[#182418]/20 pb-0.5 font-mono text-[9px] font-bold text-[#142014]">
          <div className="flex items-center gap-1.5">
            <span className={`rounded px-1 ${isShift ? 'bg-[#142014] text-amber-300' : 'opacity-25'}`}>S</span>
            <span className={`rounded px-1 ${isAlpha ? 'bg-[#142014] text-rose-300' : 'opacity-25'}`}>A</span>
            <span className={`rounded px-1 ${isHyp ? 'bg-[#142014] text-sky-300' : 'opacity-25'}`}>HYP</span>
            {hasM && <span className="rounded bg-[#142014]/15 px-1">M</span>}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowMenu((v) => !v)}
              className="rounded bg-[#142014]/15 px-1 hover:bg-[#142014]/25"
            >
              {mode}
            </button>
            <button
              type="button"
              onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : m === 'RAD' ? 'GRAD' : 'DEG'))}
              className="rounded bg-[#142014]/15 px-1 hover:bg-[#142014]/25"
            >
              {angleMode}
            </button>
            {dispFormat !== 'NORM' && <span className="rounded bg-[#142014]/15 px-1">{dispFormat}</span>}
          </div>
        </div>

        {/* Dynamic Screen Body */}
        <div className="min-h-[92px] max-h-[145px] overflow-y-auto">
          {showMenu ? (
            <MenuScreen
              currentMode={mode}
              onSelect={(m) => {
                setMode(m);
                setShowMenu(false);
              }}
            />
          ) : mode === 'CALC' ? (
            <div className="flex min-h-[92px] flex-col justify-between font-mono text-[#142014]">
              <div className="break-all text-left text-xs leading-snug">
                {input ? formatNaturalDisplay(input) : <span className="opacity-45">0</span>}
              </div>
              {displayResult && (
                <div
                  className={`mt-2 break-all text-right font-bold leading-tight ${
                    error ? 'text-xs text-[#7c1627]' : displayResult.length > 16 ? 'text-sm' : 'text-xl'
                  }`}
                >
                  {displayResult}
                </div>
              )}
              {!result && !error && history.length > 0 && (
                <div className="mt-1 space-y-0.5 border-t border-[#182418]/15 pt-1 text-[8px] opacity-70">
                  {history.slice(0, 2).map((h, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setInput(h.expr);
                        setResult(h.result);
                      }}
                      className="flex w-full justify-between text-left hover:opacity-100"
                    >
                      <span className="truncate">{h.expr}</span>
                      <span className="ml-2 font-bold">{h.result}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : mode === 'CMPLX' ? (
            <ComplexModeScreen onSendResult={onInsertResult} />
          ) : mode === 'BASEN' ? (
            <BaseNModeScreen onSendResult={onInsertResult} />
          ) : mode === 'MATRIX' ? (
            <MatrixModeScreen onSendResult={onInsertResult} />
          ) : mode === 'VECTOR' ? (
            <VectorModeScreen onSendResult={onInsertResult} />
          ) : mode === 'STAT' ? (
            <StatModeScreen onSendResult={onInsertResult} />
          ) : mode === 'DIST' ? (
            <DistributionModeScreen onSendResult={onInsertResult} />
          ) : mode === 'SHEET' ? (
            <SpreadsheetModeScreen />
          ) : mode === 'TABLE' ? (
            <TableModeScreen onSendResult={onInsertResult} />
          ) : mode === 'EQN' ? (
            <EquationModeScreen onSendResult={onInsertResult} />
          ) : mode === 'INEQ' ? (
            <InequalityModeScreen onSendResult={onInsertResult} />
          ) : (
            <RatioModeScreen onSendResult={onInsertResult} />
          )}
        </div>
      </div>

      {/* Quick Mode Strip */}
      <div className="mb-1 flex items-center justify-between gap-1 text-[9px]">
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              setMode('CALC');
            }}
            className={`rounded px-1.5 py-0.5 font-semibold ${mode === 'CALC' && !showMenu ? 'bg-[#7c1627] text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            CALC
          </button>
          <button
            type="button"
            onClick={() => setShowMenu((v) => !v)}
            className={`rounded px-1.5 py-0.5 font-semibold ${showMenu ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            12 Modes
          </button>
          <button
            type="button"
            onClick={() => setDialog('CONST')}
            className="rounded bg-slate-800 px-1.5 py-0.5 font-semibold text-amber-300 hover:bg-slate-700"
          >
            CONST (47)
          </button>
          <button
            type="button"
            onClick={() => setDialog('CONV')}
            className="rounded bg-slate-800 px-1.5 py-0.5 font-semibold text-sky-300 hover:bg-slate-700"
          >
            CONV+
          </button>
          <button
            type="button"
            onClick={() => setDialog('QR')}
            className="rounded bg-slate-800 px-1.5 py-0.5 font-semibold text-emerald-300 hover:bg-slate-700"
          >
            QR Codec
          </button>
        </div>
        <span className="font-mono text-[8px] text-slate-400">
          Ans={formatResult(getAns()).slice(0, 7)}
        </span>
      </div>

      {/* One-Click Advanced Mode Shortcuts */}
      <div className="mb-1.5 flex flex-wrap gap-1 text-[8.5px]">
        {(
          [
            ['EQN', 'EQN'],
            ['MATRIX', 'MAT'],
            ['VECTOR', 'VEC'],
            ['BASEN', 'BASE-N'],
            ['CMPLX', 'CMPLX'],
            ['TABLE', 'TABLE'],
            ['STAT', 'STAT'],
          ] as Array<[CalcAppMode, string]>
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setShowMenu(false);
              setDialog(null);
              setMode(m);
            }}
            className={`rounded px-1.5 py-0.5 font-bold transition ${
              mode === m && !showMenu
                ? 'bg-sky-600 text-white'
                : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setDlgExpr(input || 'x^2');
            setDlgA('0');
            setDlgB('2');
            setDlgRes('');
            setDialog('INTEGRAL');
          }}
          className="rounded bg-amber-600/30 px-1.5 py-0.5 font-bold text-amber-200 hover:bg-amber-600/50"
          title="Definite Integral"
        >
          ∫dx
        </button>
        <button
          type="button"
          onClick={() => {
            setDlgExpr(input || 'x^2 - 5*x + 6');
            setDlgA('1');
            setDlgRes('');
            setDialog('SOLVE');
          }}
          className="rounded bg-rose-600/30 px-1.5 py-0.5 font-bold text-rose-200 hover:bg-rose-600/50"
          title="Solve f(x) = 0"
        >
          SOLVE
        </button>
        <button
          type="button"
          onClick={() => {
            setDlgExpr(input || 'x^2');
            setDlgA('3');
            setDlgRes('');
            setDialog('DERIV');
          }}
          className="rounded bg-emerald-600/30 px-1.5 py-0.5 font-bold text-emerald-200 hover:bg-emerald-600/50"
          title="Derivative d/dx"
        >
          d/dx
        </button>
      </div>

      {/* Full 60-Key ClassWiz Keyboard */}
      <div className="space-y-1">
        {KEY_ROWS.map((row, rIdx) => (
          <div
            key={rIdx}
            className={`grid gap-1 ${
              rIdx === 0 ? 'grid-cols-8' : rIdx <= 4 ? 'grid-cols-6' : 'grid-cols-5'
            }`}
          >
            {row.map((k) => (
              <div key={k.id} className="flex flex-col">
                {(k.shiftLabel || k.alphaLabel) && (
                  <div className="mb-[1px] flex justify-between px-0.5 text-[7px] font-bold leading-none">
                    <span className="truncate text-amber-300/90">{k.shiftLabel || ''}</span>
                    <span className="truncate text-rose-400/90">{k.alphaLabel || ''}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleAction(k)}
                  className={`flex h-7 w-full items-center justify-center rounded-md border text-[10px] shadow-sm transition active:translate-y-[1px] ${keyStyle(k.color)}`}
                >
                  {k.label}
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Overlays: 47 Constants, CONV+, STO/RCL, SETUP, History, Calculus */}
      {dialog === 'CONST' && (
        <ConstantsOverlay
          onClose={() => setDialog(null)}
          onInsert={(c) => {
            append(String(c.value));
            setDialog(null);
            setMode('CALC');
            setShowMenu(false);
          }}
        />
      )}

      {dialog === 'CONV' && (
        <EngineerConverterOverlay
          onClose={() => setDialog(null)}
          onInsertValue={(val) => {
            append(val);
            setDialog(null);
            setMode('CALC');
            setShowMenu(false);
          }}
        />
      )}

      {dialog === 'STO' && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between rounded-xl border border-slate-600 bg-[#1a1f24] p-3">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300">STO → Store Memory</span>
              <button type="button" onClick={() => setDialog(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mb-2 text-[10px] text-slate-400">
              Current Value: <b className="text-white">{numVal ?? getAns()}</b>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {VARS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    const val = numVal ?? getAns();
                    setVar(v, val);
                    setVars((prev) => ({ ...prev, [v]: val }));
                    if (v === 'M') setHasM(true);
                    setResult(`→ ${v} = ${formatWithSetup(val)}`);
                    setDialog(null);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-center hover:border-amber-400"
                >
                  <div className="text-sm font-bold text-white">{v}</div>
                  <div className="truncate font-mono text-[9px] text-slate-400">{String(vars[v]).slice(0, 8)}</div>
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={() => setDialog(null)} className="rounded-lg bg-slate-800 py-1.5 text-xs text-slate-300 hover:bg-slate-700">
            Cancel
          </button>
        </div>
      )}

      {dialog === 'RCL' && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between rounded-xl border border-slate-600 bg-[#1a1f24] p-3">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-rose-400">RCL — Recall Variable</span>
              <button type="button" onClick={() => setDialog(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {VARS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    append(String(vars[v]));
                    setDialog(null);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-center hover:border-rose-400"
                >
                  <div className="text-sm font-bold text-white">{v}</div>
                  <div className="truncate font-mono text-[9px] text-emerald-300">{String(vars[v]).slice(0, 8)}</div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                append(String(getPreAns()));
                setDialog(null);
              }}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 py-1 text-[10px] text-slate-300 hover:bg-slate-800"
            >
              Recall PreAns = {formatResult(getPreAns())}
            </button>
          </div>
          <button type="button" onClick={() => setDialog(null)} className="rounded-lg bg-slate-800 py-1.5 text-xs text-slate-300 hover:bg-slate-700">
            Cancel
          </button>
        </div>
      )}

      {dialog === 'SETUP' && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between rounded-xl border border-slate-600 bg-[#1a1f24] p-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-300">SETUP — Angle & Display</span>
              <button type="button" onClick={() => setDialog(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <div className="mb-1 text-[10px] font-semibold text-slate-400">Angle Unit</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['DEG', 'RAD', 'GRAD'] as AngleMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAngleMode(m)}
                    className={`rounded-lg py-1.5 text-xs font-bold ${
                      angleMode === m ? 'bg-[#7c1627] text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-[10px] font-semibold text-slate-400">Number Format</div>
              <div className="grid grid-cols-3 gap-1.5">
                {['NORM', 'FIX 2', 'FIX 4', 'SCI 2', 'SCI 4', 'SCI 6'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDispFormat(f)}
                    className={`rounded-lg py-1.5 text-xs font-bold ${
                      dispFormat === f ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button type="button" onClick={() => setDialog(null)} className="rounded-lg bg-[#7c1627] py-1.5 text-xs font-semibold text-white">
            Done
          </button>
        </div>
      )}

      {dialog === 'HISTORY' && (
        <div className="absolute inset-0 z-20 flex flex-col rounded-xl border border-slate-600 bg-[#1a1f24] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">Calculation History</span>
            <button type="button" onClick={() => setDialog(null)} className="text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-1 overflow-y-auto">
            {history.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No history yet</div>
            ) : (
              history.map((h, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setInput(h.expr);
                    setResult(h.result);
                    setDialog(null);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-left font-mono text-[11px] hover:border-slate-600"
                >
                  <span className="truncate text-slate-300">{h.expr}</span>
                  <span className="ml-2 font-bold text-emerald-300">{h.result}</span>
                </button>
              ))
            )}
          </div>
          {history.length > 0 && (
            <button type="button" onClick={() => setHistory([])} className="mt-2 rounded-lg bg-slate-800 py-1 text-[10px] text-rose-300 hover:bg-slate-700">
              Clear History
            </button>
          )}
        </div>
      )}

      {(dialog === 'INTEGRAL' || dialog === 'DERIV' || dialog === 'SIGMA' || dialog === 'SOLVE' || dialog === 'CALC') && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between rounded-xl border border-slate-600 bg-[#1a1f24] p-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300">
                {dialog === 'INTEGRAL'
                  ? '∫ f(x) dx (Gauss-Kronrod)'
                  : dialog === 'DERIV'
                    ? 'd/dx f(x) at x₀'
                    : dialog === 'SIGMA'
                      ? 'Σ Summation'
                      : dialog === 'SOLVE'
                        ? 'SOLVE f(x) = 0 (Newton)'
                        : 'CALC Evaluate f(x)'}
              </span>
              <button type="button" onClick={() => setDialog(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-slate-400">Expression f(x)</label>
              <input
                value={dlgExpr}
                onChange={(e) => setDlgExpr(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-amber-400"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] text-slate-400">
                  {dialog === 'INTEGRAL' || dialog === 'SIGMA' ? 'Lower (a)' : dialog === 'SOLVE' ? 'Initial guess' : 'x value'}
                </label>
                <input
                  value={dlgA}
                  onChange={(e) => setDlgA(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white outline-none"
                />
              </div>
              {(dialog === 'INTEGRAL' || dialog === 'SIGMA') && (
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">Upper (b)</label>
                  <input
                    value={dlgB}
                    onChange={(e) => setDlgB(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white outline-none"
                  />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={runCalculusDialog}
              className="w-full rounded-lg bg-[#7c1627] py-1.5 text-xs font-bold text-white hover:bg-[#961e32]"
            >
              Compute
            </button>
            {dlgRes && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-2 text-right font-mono text-lg font-bold text-emerald-300">
                {dlgRes}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            {dlgRes && onInsertResult && (
              <button
                type="button"
                onClick={() => {
                  onInsertResult(`${dialog}(${dlgExpr}) = ${dlgRes}`);
                  setDialog(null);
                }}
                className="flex-1 rounded-lg bg-emerald-700 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
              >
                Insert to Board
              </button>
            )}
            <button
              type="button"
              onClick={() => setDialog(null)}
              className="flex-1 rounded-lg bg-slate-800 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
      {dialog === 'QR' && (() => {
        const decoded = decodeFx991Qr(qrDecodeInput);
        return (
          <div className="absolute inset-0 z-20 flex flex-col gap-2 overflow-y-auto rounded-xl border border-slate-600 bg-[#1a1f24] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-amber-300">
                <QrCode className="h-4 w-4" /> fx-991EX QR Code &amp; Decoder
              </span>
              <button type="button" onClick={() => setDialog(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 p-2.5">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="fx-991EX QR" className="h-24 w-24 shrink-0 rounded bg-white p-1" />
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded bg-slate-800 text-[10px] text-slate-400">
                  QR…
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1 text-[10px]">
                <div className="font-bold text-white">
                  {formatNaturalDisplay(input || '0')} = {displayResult || '0'}
                </div>
                <div className="truncate font-mono text-amber-200/90" title={qrPacket.exprHex}>
                  E-{qrPacket.exprHex}
                </div>
                <div className="truncate font-mono text-sky-300/90" title={qrPacket.resultHex}>
                  R-{qrPacket.resultHex}
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => copyText(qrPacket.url)}
                    className="rounded bg-slate-700 px-2 py-0.5 font-bold text-white hover:bg-slate-600"
                  >
                    {copiedRes ? 'Copied!' : 'Copy QR URL'}
                  </button>
                  {onInsertResult && (
                    <button
                      type="button"
                      onClick={() => {
                        onInsertResult(`${formatNaturalDisplay(input || '0')} = ${displayResult || '0'}\n[QR E-${qrPacket.exprHex}]`);
                        setDialog(null);
                      }}
                      className="rounded bg-emerald-700 px-2 py-0.5 font-bold text-white hover:bg-emerald-600"
                    >
                      Insert
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-700 bg-slate-900 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                Decode Casio fx-991EX QR String (Offline)
              </div>
              <textarea
                value={qrDecodeInput}
                onChange={(e) => setQrDecodeInput(e.target.value)}
                rows={2}
                placeholder="Paste wes.casio.com/math/index.php?q=I-255A+…+E-32A633"
                className="w-full rounded border border-slate-700 bg-slate-950 p-1.5 font-mono text-[10px] text-white outline-none focus:border-sky-400"
              />
              {qrDecodeInput.trim() && (
                <div className="space-y-0.5 rounded bg-slate-950 p-2 font-mono text-[10px] text-emerald-300">
                  <div>
                    <span className="text-slate-400">Expr: </span>
                    <span className="font-bold text-white">{decoded.decodedExpr}</span>
                  </div>
                  {decoded.angleHint && (
                    <div>
                      <span className="text-slate-400">Angle: </span>
                      {decoded.angleHint}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (decoded.decodedExpr && !decoded.decodedExpr.startsWith('Paste')) {
                        setInput(decoded.decodedExpr);
                        setDialog(null);
                        setMode('CALC');
                      }
                    }}
                    className="mt-1 rounded bg-[#7c1627] px-2 py-0.5 font-sans text-[10px] font-bold text-white hover:bg-[#961e32]"
                  >
                    Load into Calculator
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDialog(null)}
              className="mt-auto rounded-lg bg-slate-800 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        );
      })()}
    </div>
  );
};
