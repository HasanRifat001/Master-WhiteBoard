// fx-991EX ClassWiz — Core Math Engine (TypeScript, powered by mathjs)
import { create, all } from 'mathjs';

const math = create(all);
math.config({ number: 'number', precision: 14 });

export type AngleMode = 'DEG' | 'RAD' | 'GRAD';

let _angleMode: AngleMode = 'DEG';
export const setAngleMode = (m: AngleMode): void => {
  _angleMode = m;
};
export const getAngleMode = (): AngleMode => _angleMode;

function toRad(v: number): number {
  if (_angleMode === 'RAD') return v;
  if (_angleMode === 'GRAD') return (v * Math.PI) / 200;
  return (v * Math.PI) / 180;
}

function fromRad(v: number): number {
  if (_angleMode === 'RAD') return v;
  if (_angleMode === 'GRAD') return (v * 200) / Math.PI;
  return (v * 180) / Math.PI;
}

// Answer memory
let _ans = 0;
let _preAns = 0;
export const setAns = (v: number): void => {
  _preAns = _ans;
  _ans = v;
};
export const getAns = (): number => _ans;
export const getPreAns = (): number => _preAns;

// Variable memory
const _vars: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, M: 0, x: 0, y: 0 };
export const setVar = (n: string, v: number): void => {
  _vars[n] = v;
};
export const getVar = (n: string): number => _vars[n] ?? 0;

// M memory
export const mPlus = (v: number): void => {
  _vars.M += v;
};
export const mMinus = (v: number): void => {
  _vars.M -= v;
};
export const mRecall = (): number => _vars.M;
export const mClear = (): void => {
  _vars.M = 0;
};

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

// Math scope (functions available in expressions)
const SCOPE: Record<string, unknown> = {
  // Trig — angle-mode aware
  sin: (v: number) => Math.sin(toRad(v)),
  cos: (v: number) => Math.cos(toRad(v)),
  tan: (v: number) => {
    const r = toRad(v);
    if (Math.abs(Math.cos(r)) < 1e-13) throw new Error('Math Error');
    return Math.tan(r);
  },
  asin: (v: number) => {
    if (v < -1 || v > 1) throw new Error('Domain Error');
    return fromRad(Math.asin(v));
  },
  acos: (v: number) => {
    if (v < -1 || v > 1) throw new Error('Domain Error');
    return fromRad(Math.acos(v));
  },
  atan: (v: number) => fromRad(Math.atan(v)),
  atan2: (y: number, x: number) => fromRad(Math.atan2(y, x)),
  // Hyperbolic
  sinh: (v: number) => Math.sinh(v),
  cosh: (v: number) => Math.cosh(v),
  tanh: (v: number) => Math.tanh(v),
  asinh: (v: number) => Math.asinh(v),
  acosh: (v: number) => {
    if (v < 1) throw new Error('Domain Error');
    return Math.acosh(v);
  },
  atanh: (v: number) => {
    if (Math.abs(v) >= 1) throw new Error('Domain Error');
    return Math.atanh(v);
  },
  // Logarithms
  log: (v: number) => {
    if (v <= 0) throw new Error('Domain Error');
    return Math.log(v);
  },
  log10: (v: number) => {
    if (v <= 0) throw new Error('Domain Error');
    return Math.log10(v);
  },
  log2: (v: number) => {
    if (v <= 0) throw new Error('Domain Error');
    return Math.log2(v);
  },
  logb: (v: number, b: number) => {
    if (v <= 0 || b <= 0 || b === 1) throw new Error('Domain Error');
    return Math.log(v) / Math.log(b);
  },
  // Roots & powers
  sqrt: (v: number) => {
    if (v < 0) throw new Error('Domain Error');
    return Math.sqrt(v);
  },
  cbrt: (v: number) => Math.cbrt(v),
  abs: (v: number) => Math.abs(v),
  exp: (v: number) => Math.exp(v),
  // Combinatorics
  factorial: (v: number) => {
    const n = Math.round(v);
    if (n < 0 || n > 170) throw new Error('Math Error');
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  },
  nPr: (n: number, r: number) => {
    const ni = Math.round(n);
    const ri = Math.round(r);
    if (ri > ni || ri < 0 || ni < 0) throw new Error('Math Error');
    let res = 1;
    for (let i = ni; i > ni - ri; i--) res *= i;
    return res;
  },
  nCr: (n: number, r: number) => {
    const ni = Math.round(n);
    const ri = Math.round(r);
    if (ri > ni || ri < 0 || ni < 0) throw new Error('Math Error');
    const k = Math.min(ri, ni - ri);
    let num = 1;
    let den = 1;
    for (let i = 0; i < k; i++) {
      num *= ni - i;
      den *= i + 1;
    }
    return Math.round(num / den);
  },
  // Number theory
  gcd: gcdInt,
  lcm: (a: number, b: number) => {
    const g = gcdInt(a, b);
    return g === 0 ? 0 : Math.abs(Math.round(a) * Math.round(b)) / g;
  },
  mod: (a: number, b: number) => ((a % b) + b) % b,
  // Polar / Rectangular
  Pol: (x: number, y: number) => Math.sqrt(x * x + y * y),
  Rec: (r: number, t: number) => r * Math.cos(toRad(t)),
  // Misc
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
  max: (...a: number[]) => Math.max(...a),
  min: (...a: number[]) => Math.min(...a),
  // Constants
  pi: Math.PI,
  e: Math.E,
  Inf: Infinity,
};

function preprocess(expr: string, extraVars?: Record<string, number>): string {
  let e = expr.trim();
  e = e.replace(/×/g, '*');
  e = e.replace(/÷/g, '/');
  e = e.replace(/−/g, '-');
  e = e.replace(/π/g, 'pi');
  e = e.replace(/√\(/g, 'sqrt(');
  e = e.replace(/∛\(/g, 'cbrt(');
  e = e.replace(/\bAns\b/g, `(${_ans})`);
  e = e.replace(/\bPreAns\b/g, `(${_preAns})`);

  if (extraVars) {
    for (const [k, v] of Object.entries(extraVars)) {
      const re = new RegExp(`\\b${k}\\b`, 'g');
      e = e.replace(re, `(${v})`);
    }
  }

  // nPr / nCr / Factorial (must run BEFORE implicit multiplication so 5C2 doesn't become 5*C2)
  e = e.replace(/(\d+(?:\.\d+)?)P(\d+(?:\.\d+)?)/g, 'nPr($1,$2)');
  e = e.replace(/(\d+(?:\.\d+)?)C(\d+(?:\.\d+)?)/g, 'nCr($1,$2)');
  e = e.replace(/(\d+)!/g, 'factorial($1)');

  // Implicit multiplication
  e = e.replace(/(\d)(pi|e\b)/g, '$1*$2');
  e = e.replace(/(\d)([a-zA-Z(])/g, '$1*$2');
  e = e.replace(/\)(\d)/g, ')*$1');
  e = e.replace(/\)\(/g, ')*(');
  e = e.replace(/°/g, '');
  // log base 10 vs ln
  e = e.replace(/\blog\(/g, 'log10(');
  e = e.replace(/\bln\(/g, 'log(');
  e = e.replace(/log_(\w+)\(/g, 'logb(');
  e = e.replace(/\bmod\b/g, '%');
  e = e.replace(/\blim\s*\(/g, '(');

  // Auto-close missing trailing parentheses so sin(30 = works like a real Casio fx-991EX
  const openCount = (e.match(/\(/g) || []).length;
  const closeCount = (e.match(/\)/g) || []).length;
  if (openCount > closeCount) {
    e += ')'.repeat(openCount - closeCount);
  }
  return e;
}

export function evaluate(expr: string, extraVars?: Record<string, number>): number {
  try {
    const processed = preprocess(expr, extraVars);
    const scope = extraVars ? { ...SCOPE, ...extraVars } : { ...SCOPE, ..._vars };
    const result = math.evaluate(processed, scope);
    if (typeof result === 'number') {
      if (Number.isNaN(result)) throw new Error('Math Error');
      return result;
    }
    if (result && typeof (result as { toNumber?: () => number }).toNumber === 'function') {
      return (result as { toNumber: () => number }).toNumber();
    }
    if (result !== undefined) {
      const n = Number(result);
      if (!Number.isNaN(n)) return n;
    }
    throw new Error('Syntax Error');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error';
    if (msg.includes('Math Error') || msg.includes('Domain Error')) throw err;
    if (msg.includes('Unexpected') || msg.includes('syntax') || msg.includes('parse')) {
      throw new Error('Syntax Error');
    }
    const symMatch = /Undefined symbol (\w+)/.exec(msg);
    if (symMatch) throw new Error(`Unknown: ${symMatch[1]}`);
    throw new Error(msg);
  }
}

export function safeEvalNumeric(expr: string): number {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  const val = math.evaluate(cleaned, SCOPE);
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  throw new Error('ERR');
}

export function formatResult(val: number): string {
  if (!Number.isFinite(val)) return val > 0 ? '∞' : '-∞';
  if (Number.isNaN(val)) return 'Math Error';
  const abs = Math.abs(val);
  if (abs !== 0 && (abs >= 1e10 || abs < 1e-9)) {
    return val
      .toExponential(9)
      .replace(/\.?0+e/, 'e')
      .replace('e+', '×10^')
      .replace('e-', '×10^-')
      .replace('e', '×10^');
  }
  if (Number.isInteger(val) && abs < 1e12) return String(val);
  return parseFloat(val.toPrecision(10)).toString();
}

export interface FractionValue {
  n: number;
  d: number;
}

export function toFraction(val: number): FractionValue | null {
  if (!Number.isFinite(val) || Number.isInteger(val)) return null;
  for (let d = 2; d <= 999; d++) {
    const n = Math.round(val * d);
    if (Math.abs(n / d - val) < 1e-10) {
      const g = gcdInt(Math.abs(n), d);
      const nd = n / g;
      const dd = d / g;
      if (dd === 1 || Math.abs(nd) > 9999 || dd > 9999) return null;
      return { n: nd, d: dd };
    }
  }
  return null;
}

export function toDMS(degVal: number): string {
  const sign = degVal < 0 ? '-' : '';
  const abs = Math.abs(degVal);
  const d = Math.floor(abs);
  const mFull = (abs - d) * 60;
  const m = Math.floor(mFull);
  const s = ((mFull - m) * 60).toFixed(1);
  return `${sign}${d}° ${m}' ${s}"`;
}

export function toEng(val: number): string {
  if (val === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(val)) / 3) * 3;
  const mant = val / Math.pow(10, exp);
  return `${+mant.toPrecision(6)}×10^${exp}`;
}

// 15-point adaptive Gauss-Kronrod numerical integration
export function integrate(fn: (x: number) => number, a: number, b: number, tol = 1e-8): number {
  const nodes15 = [
    0, 0.2077849550078985, 0.4058451513773972, 0.5860872354676911,
    0.7415311855993945, 0.8648644233597691, 0.9491079123427585, 0.9914553711208126,
  ];
  const wK15 = [
    0.2094821410847278, 0.2044329400752989, 0.1903505780647854, 0.1690047266392679,
    0.1406532597155259, 0.1047900103222502, 0.0630920926299786, 0.0229353220105292,
  ];
  const gk15 = (lo: number, hi: number): number => {
    const m = (lo + hi) / 2;
    const h = (hi - lo) / 2;
    let s = wK15[0] * fn(m);
    for (let i = 1; i < 8; i++) {
      s += wK15[i] * (fn(m + h * nodes15[i]) + fn(m - h * nodes15[i]));
    }
    return h * s;
  };
  const adapt = (lo: number, hi: number, depth = 0): number => {
    const whole = gk15(lo, hi);
    if (depth > 18) return whole;
    const m = (lo + hi) / 2;
    const left = gk15(lo, m);
    const right = gk15(m, hi);
    if (Math.abs(left + right - whole) < tol) return left + right;
    return adapt(lo, m, depth + 1) + adapt(m, hi, depth + 1);
  };
  return adapt(a, b);
}

// 5-point central-difference numerical derivative
export function derivative(fn: (x: number) => number, x: number): number {
  const h = Math.max(Math.abs(x) * 1e-5, 1e-7);
  return (-fn(x + 2 * h) + 8 * fn(x + h) - 8 * fn(x - h) + fn(x - 2 * h)) / (12 * h);
}

// Summation
export function summation(fn: (i: number) => number, start: number, end: number): number {
  let sum = 0;
  for (let i = start; i <= end; i++) sum += fn(i);
  return sum;
}

export function polToRec(r: number, theta: number): { x: number; y: number } {
  const rad = toRad(theta);
  return { x: r * Math.cos(rad), y: r * Math.sin(rad) };
}

export function recToPol(x: number, y: number): { r: number; theta: number } {
  return { r: Math.sqrt(x * x + y * y), theta: fromRad(Math.atan2(y, x)) };
}

export const ranNum = (): number => Math.floor(Math.random() * 1000) / 1000;
export const ranInt = (a: number, b: number): number => Math.floor(Math.random() * (b - a + 1)) + a;

export function factorize(n: number): number[] {
  let v = Math.abs(Math.round(n));
  if (v < 2) return [v];
  const f: number[] = [];
  let d = 2;
  while (d * d <= v) {
    while (v % d === 0) {
      f.push(d);
      v /= d;
    }
    d++;
  }
  if (v > 1) f.push(v);
  return f;
}
