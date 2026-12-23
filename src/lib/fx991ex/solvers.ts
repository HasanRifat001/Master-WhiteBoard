// fx-991EX ClassWiz — Combined Typed Solvers
// Complex, Base-N, Matrix (up to 4x4), Vector (3D), Equations & Inequalities,
// Statistics & Probability Distributions (with fixed chi2CDF), and safe Spreadsheet engine.

import { safeEvalNumeric } from './calculator';

// ── Complex Numbers ──────────────────────────────────────────────────────────
export interface ComplexNum {
  re: number;
  im: number;
}

export function parseComplex(str: string): ComplexNum | null {
  const s = str.trim().replace(/\s/g, '');
  if (s === 'i') return { re: 0, im: 1 };
  if (s === '-i') return { re: 0, im: -1 };
  const match = /^([+-]?\d*\.?\d+)?([+-]\d*\.?\d*)?i$/.exec(s);
  if (match) {
    const re = match[1] ? parseFloat(match[1]) : 0;
    const imStr = match[2];
    let im = 1;
    if (imStr === undefined) {
      return { re: 0, im: parseFloat(match[1] || '1') };
    } else if (imStr === '+' || imStr === '') {
      im = 1;
    } else if (imStr === '-') {
      im = -1;
    } else {
      im = parseFloat(imStr);
    }
    return { re, im };
  }
  const n = parseFloat(s);
  if (!Number.isNaN(n)) return { re: n, im: 0 };
  return null;
}

function fmtN(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  if (Number.isInteger(v)) return String(v);
  return parseFloat(v.toPrecision(10)).toString();
}

export function formatComplex(c: ComplexNum, polar = false): string {
  if (polar) {
    const r = Math.sqrt(c.re * c.re + c.im * c.im);
    const theta = (Math.atan2(c.im, c.re) * 180) / Math.PI;
    return `${fmtN(r)}∠${fmtN(theta)}°`;
  }
  const re = fmtN(c.re);
  const imAbs = Math.abs(c.im);
  const im = fmtN(imAbs);
  if (imAbs < 1e-12) return re;
  if (Math.abs(c.re) < 1e-12) return `${c.im < 0 ? '-' : ''}${im}i`;
  return `${re}${c.im < 0 ? '-' : '+'}${im}i`;
}

export const cAdd = (a: ComplexNum, b: ComplexNum): ComplexNum => ({ re: a.re + b.re, im: a.im + b.im });
export const cSub = (a: ComplexNum, b: ComplexNum): ComplexNum => ({ re: a.re - b.re, im: a.im - b.im });
export const cMul = (a: ComplexNum, b: ComplexNum): ComplexNum => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
export const cDiv = (a: ComplexNum, b: ComplexNum): ComplexNum => {
  const d = b.re * b.re + b.im * b.im;
  if (d === 0) throw new Error('Division by zero');
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
export const cAbs = (c: ComplexNum): number => Math.sqrt(c.re * c.re + c.im * c.im);
export const cArg = (c: ComplexNum): number => (Math.atan2(c.im, c.re) * 180) / Math.PI;
export const cConj = (c: ComplexNum): ComplexNum => ({ re: c.re, im: -c.im });
export const cPow = (c: ComplexNum, n: number): ComplexNum => {
  const r = Math.pow(cAbs(c), n);
  const theta = Math.atan2(c.im, c.re) * n;
  return { re: r * Math.cos(theta), im: r * Math.sin(theta) };
};
export const cSqrt = (c: ComplexNum): ComplexNum => {
  const r = Math.sqrt(cAbs(c));
  const theta = Math.atan2(c.im, c.re) / 2;
  return { re: r * Math.cos(theta), im: r * Math.sin(theta) };
};

// ── Base-N Conversion & Logic ────────────────────────────────────────────────
export const toBin = (n: number): string => (n >>> 0).toString(2);
export const toOct = (n: number): string => (n >>> 0).toString(8);
export const toDec = (n: number): string => (n >>> 0).toString(10);
export const toHex = (n: number): string => (n >>> 0).toString(16).toUpperCase();
export function fromBase(str: string, base: number): number {
  const clean = str.replace(/\s/g, '');
  if (!clean) throw new Error('Input Error');
  const validators: Record<number, RegExp> = {
    2: /^[01]+$/,
    8: /^[0-7]+$/,
    10: /^-?\d+$/,
    16: /^[0-9a-fA-F]+$/,
  };
  if (validators[base] && !validators[base].test(clean)) throw new Error('Input Error');
  const v = parseInt(clean, base);
  if (Number.isNaN(v)) throw new Error('Input Error');
  return v;
}
export const logicAnd = (a: number, b: number): number => (a & b) >>> 0;
export const logicOr = (a: number, b: number): number => (a | b) >>> 0;
export const logicXor = (a: number, b: number): number => (a ^ b) >>> 0;
export const logicXnor = (a: number, b: number): number => ~(a ^ b) >>> 0;
export const logicNot = (a: number): number => ~a >>> 0;
export function convertAllBases(n: number) {
  const u = n >>> 0;
  return { dec: toDec(u), bin: toBin(u), oct: toOct(u), hex: toHex(u) };
}

// ── Matrix Operations (up to 4×4) ────────────────────────────────────────────
export type Matrix = number[][];

function det2(m: Matrix): number {
  return m[0][0] * m[1][1] - m[0][1] * m[1][0];
}
function det3(m: Matrix): number {
  return (
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  );
}
function det4(m: Matrix): number {
  let d = 0;
  for (let c = 0; c < 4; c++) {
    const sub = m.filter((_, r) => r !== 0).map((row) => row.filter((_, cc) => cc !== c));
    d += (c % 2 === 0 ? 1 : -1) * m[0][c] * det3(sub);
  }
  return d;
}

export function matDet(m: Matrix): number {
  const n = m.length;
  if (n === 1) return m[0][0];
  if (n === 2) return det2(m);
  if (n === 3) return det3(m);
  if (n === 4) return det4(m);
  throw new Error('Size Error');
}

export const matAdd = (a: Matrix, b: Matrix): Matrix =>
  a.map((row, i) => row.map((v, j) => v + b[i][j]));
export const matSub = (a: Matrix, b: Matrix): Matrix =>
  a.map((row, i) => row.map((v, j) => v - b[i][j]));
export function matMul(a: Matrix, b: Matrix): Matrix {
  const rows = a.length;
  const cols = b[0].length;
  const inner = b.length;
  if (a[0].length !== inner) throw new Error('Dimension Error');
  return Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => {
      let s = 0;
      for (let k = 0; k < inner; k++) s += a[i][k] * b[k][j];
      return s;
    })
  );
}
export const matTranspose = (m: Matrix): Matrix => m[0].map((_, j) => m.map((row) => row[j]));
export function matInverse(m: Matrix): Matrix {
  const n = m.length;
  const aug = m.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[maxRow][col])) maxRow = r;
    }
    [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];
    const pivot = aug[col][col];
    if (Math.abs(pivot) < 1e-12) throw new Error('Singular Matrix');
    aug[col] = aug[col].map((v) => v / pivot);
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = aug[r][col];
      aug[r] = aug[r].map((v, k) => v - f * aug[col][k]);
    }
  }
  return aug.map((row) => row.slice(n));
}
export function matPow(m: Matrix, p: number): Matrix {
  if (p === 0) return m.map((_, i) => m[0].map((_, j) => (i === j ? 1 : 0)));
  let res = m;
  for (let i = 1; i < p; i++) res = matMul(res, m);
  return res;
}
export function matRef(m: Matrix): Matrix {
  const a = m.map((row) => [...row]);
  const rows = a.length;
  const cols = a[0].length;
  let lead = 0;
  for (let r = 0; r < rows; r++) {
    if (lead >= cols) break;
    let i = r;
    while (i < rows && Math.abs(a[i][lead]) < 1e-12) i++;
    if (i === rows) {
      lead++;
      r--;
      continue;
    }
    [a[r], a[i]] = [a[i], a[r]];
    const lv = a[r][lead];
    a[r] = a[r].map((v) => v / lv);
    for (let j = r + 1; j < rows; j++) {
      const f = a[j][lead];
      a[j] = a[j].map((v, k) => v - f * a[r][k]);
    }
    lead++;
  }
  return a.map((row) => row.map((v) => (Math.abs(v) < 1e-10 ? 0 : v)));
}
export function matRref(m: Matrix): Matrix {
  const a = matRef(m);
  for (let r = a.length - 1; r >= 0; r--) {
    const lead = a[r].findIndex((v) => Math.abs(v) > 1e-12);
    if (lead < 0) continue;
    for (let i = 0; i < r; i++) {
      const f = a[i][lead];
      a[i] = a[i].map((v, k) => v - f * a[r][k]);
    }
  }
  return a.map((row) => row.map((v) => (Math.abs(v) < 1e-10 ? 0 : v)));
}
export const fmtMatrix = (m: Matrix): string =>
  m.map((row) => `[${row.map((v) => fmtN(v)).join('  ')}]`).join('\n');

// ── 3D Vector Operations ─────────────────────────────────────────────────────
export type Vec3 = [number, number, number];
export const vAdd = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const vSub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vDot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vCross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const vMag = (a: Vec3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export function vUnit(a: Vec3): Vec3 {
  const m = vMag(a);
  if (m < 1e-12) throw new Error('Zero vector');
  return [a[0] / m, a[1] / m, a[2] / m];
}
export function vAngle(a: Vec3, b: Vec3): number {
  const m = vMag(a) * vMag(b);
  if (m < 1e-12) throw new Error('Zero vector');
  return (Math.acos(Math.max(-1, Math.min(1, vDot(a, b) / m))) * 180) / Math.PI;
}
export const fmtVec = (v: Vec3): string => `[${v.map((x) => fmtN(x)).join(', ')}]`;

// ── Polynomial, Linear System & Inequality Solvers ──────────────────────────
export function solveQuadratic(a: number, b: number, c: number): ComplexNum[] {
  if (a === 0) return b !== 0 ? [{ re: -c / b, im: 0 }] : [];
  const D = b * b - 4 * a * c;
  if (D >= 0) {
    return [
      { re: (-b + Math.sqrt(D)) / (2 * a), im: 0 },
      { re: (-b - Math.sqrt(D)) / (2 * a), im: 0 },
    ];
  }
  return [
    { re: -b / (2 * a), im: Math.sqrt(-D) / (2 * a) },
    { re: -b / (2 * a), im: -Math.sqrt(-D) / (2 * a) },
  ];
}

export function solveCubic(a: number, b: number, c: number, d: number): ComplexNum[] {
  if (a === 0) return solveQuadratic(b, c, d);
  const nb = b / a;
  const nc = c / a;
  const nd = d / a;
  const p = nc - (nb * nb) / 3;
  const q = (2 * nb * nb * nb) / 27 - (nb * nc) / 3 + nd;
  const D = (q * q) / 4 + (p * p * p) / 27;
  const shift = -nb / 3;
  if (D > 1e-12) {
    const sq = Math.sqrt(D);
    const u = Math.cbrt(-q / 2 + sq);
    const v = Math.cbrt(-q / 2 - sq);
    return [
      { re: u + v + shift, im: 0 },
      { re: -(u + v) / 2 + shift, im: ((u - v) * Math.sqrt(3)) / 2 },
      { re: -(u + v) / 2 + shift, im: -((u - v) * Math.sqrt(3)) / 2 },
    ];
  }
  if (Math.abs(D) <= 1e-12) {
    const u = Math.cbrt(-q / 2);
    return [
      { re: 2 * u + shift, im: 0 },
      { re: -u + shift, im: 0 },
      { re: -u + shift, im: 0 },
    ];
  }
  const r = Math.sqrt((-p * p * p) / 27);
  const theta = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
  const mag = 2 * Math.cbrt(r);
  return [0, 1, 2].map((k) => ({ re: mag * Math.cos((theta + 2 * Math.PI * k) / 3) + shift, im: 0 }));
}

export function solveQuartic(a: number, b: number, c: number, d: number, e: number): ComplexNum[] {
  if (a === 0) return solveCubic(b, c, d, e);
  const nb = b / a;
  const nc = c / a;
  const nd = d / a;
  const ne = e / a;
  const f = (x: number) => x ** 4 + nb * x ** 3 + nc * x ** 2 + nd * x + ne;
  const df = (x: number) => 4 * x ** 3 + 3 * nb * x ** 2 + 2 * nc * x + nd;
  const roots: ComplexNum[] = [];
  const starts = [-10, -5, -2, -0.5, 0, 0.5, 2, 5, 10];
  for (const s of starts) {
    let x = s;
    for (let i = 0; i < 120; i++) {
      const dfv = df(x);
      if (Math.abs(dfv) < 1e-14) break;
      const dx = -f(x) / dfv;
      x += dx;
      if (Math.abs(dx) < 1e-12) break;
    }
    if (Math.abs(f(x)) < 1e-7 && !roots.some((r) => Math.abs(r.re - x) < 1e-5)) {
      roots.push({ re: parseFloat(x.toPrecision(10)), im: 0 });
    }
  }
  return roots.sort((x, y) => x.re - y.re);
}

export function solveLinear(coeffs: Matrix, rhs: number[]): number[] {
  const n = rhs.length;
  const aug = coeffs.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[maxRow][col])) maxRow = r;
    }
    [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];
    const p = aug[col][col];
    if (Math.abs(p) < 1e-12) throw new Error('No unique solution');
    aug[col] = aug[col].map((v) => v / p);
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = aug[r][col];
      aug[r] = aug[r].map((v, k) => v - f * aug[col][k]);
    }
  }
  return aug.map((row) => parseFloat(row[n].toPrecision(10)));
}

export function solveInequalityQuad(a: number, b: number, c: number, op: '>' | '>=' | '<' | '<='): string {
  if (a === 0) {
    if (b === 0) return 'Degenerate inequality';
    const r = -c / b;
    const isGt = op.startsWith('>');
    const eq = op.includes('=');
    const flipped = b < 0 ? !isGt : isGt;
    return flipped
      ? `${eq ? '[' : '('}${fmtN(r)}, +∞)`
      : `(-∞, ${fmtN(r)}${eq ? ']' : ')'}`;
  }
  const roots = solveQuadratic(a, b, c)
    .filter((r) => Math.abs(r.im) < 1e-10)
    .map((r) => r.re)
    .sort((x, y) => x - y);
  const eq = op.includes('=');
  if (roots.length === 0) {
    const positiveAlways = a > 0;
    if (op.startsWith('>')) return positiveAlways ? 'All real numbers (-∞, +∞)' : 'No real solution';
    return positiveAlways ? 'No real solution' : 'All real numbers (-∞, +∞)';
  }
  if (roots.length === 1 || Math.abs(roots[0] - roots[1]) < 1e-10) {
    const r0 = fmtN(roots[0]);
    if (a > 0) {
      if (op === '>=') return 'All real numbers (-∞, +∞)';
      if (op === '>') return `x ≠ ${r0}`;
      if (op === '<=') return `x = ${r0}`;
      return 'No real solution';
    }
    if (op === '<=') return 'All real numbers (-∞, +∞)';
    if (op === '<') return `x ≠ ${r0}`;
    if (op === '>=') return `x = ${r0}`;
    return 'No real solution';
  }
  const [r1, r2] = roots;
  const openL = eq ? '[' : '(';
  const closeR = eq ? ']' : ')';
  const outside = `(-∞, ${fmtN(r1)}${closeR} ∪ ${openL}${fmtN(r2)}, +∞)`;
  const inside = `${openL}${fmtN(r1)}, ${fmtN(r2)}${closeR}`;
  const isGt = op.startsWith('>');
  if (a > 0) return isGt ? outside : inside;
  return isGt ? inside : outside;
}

// ── Statistics & Distributions ───────────────────────────────────────────────
export interface Stat1Result {
  n: number;
  sum: number;
  sumSq: number;
  mean: number;
  min: number;
  max: number;
  median: number;
  popStd: number;
  sampleStd: number;
  Q1: number;
  Q3: number;
}

export function stat1Var(data: number[]): Stat1Result | null {
  const n = data.length;
  if (n === 0) return null;
  const sum = data.reduce((s, v) => s + v, 0);
  const sumSq = data.reduce((s, v) => s + v * v, 0);
  const mean = sum / n;
  const variance = data.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
  const sVariance = n > 1 ? data.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0;
  const sorted = [...data].sort((a, b) => a - b);
  return {
    n,
    sum,
    sumSq,
    mean,
    min: sorted[0],
    max: sorted[n - 1],
    median: n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)],
    popStd: Math.sqrt(variance),
    sampleStd: Math.sqrt(sVariance),
    Q1: sorted[Math.floor(n / 4)],
    Q3: sorted[Math.floor((3 * n) / 4)],
  };
}

export function stat2Var(xData: number[], yData: number[]) {
  const n = xData.length;
  const sx = stat1Var(xData);
  const sy = stat1Var(yData);
  if (!sx || !sy || n < 2) return null;
  const sumXY = xData.reduce((s, v, i) => s + v * yData[i], 0);
  const Sxy = sumXY - n * sx.mean * sy.mean;
  const Sxx = xData.reduce((s, v) => s + (v - sx.mean) ** 2, 0);
  const Syy = yData.reduce((s, v) => s + (v - sy.mean) ** 2, 0);
  const b = Sxx !== 0 ? Sxy / Sxx : 0;
  const a = sy.mean - b * sx.mean;
  const r = Sxx !== 0 && Syy !== 0 ? Sxy / Math.sqrt(Sxx * Syy) : 0;
  return { n, meanX: sx.mean, meanY: sy.mean, a, b, r, r2: r * r };
}

function lgamma(x: number): number {
  const g = [
    0.99999999999999709182, 57.156235665862923517, -59.597960355475491248,
    14.136097974741747174, -0.49191381609762019978, 3.399464998481188e-5,
    4.651620073793672e-5, -9.83426568497973e-5, 1.580887032249125e-4,
    -2.1026444172410611e-4, 2.1743961811521264e-4, -1.6431810653676389e-4,
    8.441822398385275e-5, -2.6190838401581408e-5, 3.6899182659531625e-6,
  ];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  let xx = x - 1;
  let a = g[0];
  const t = xx + 14.5;
  for (let i = 1; i < 15; i++) a += g[i] / (xx + i);
  return 0.5 * Math.log(2 * Math.PI) + (xx + 0.5) * Math.log(t) - t + Math.log(a);
}

function betaCF(x: number, a: number, b: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < 1e-30) d = 1e-30;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 100; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  return h;
}

function betaI(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lbeta = lgamma(a) + lgamma(b) - lgamma(a + b);
  if (x < (a + 1) / (a + b + 2)) {
    return (Math.exp(a * Math.log(x) + b * Math.log(1 - x) - lbeta) * betaCF(x, a, b)) / a;
  }
  return 1 - (Math.exp(b * Math.log(1 - x) + a * Math.log(x) - lbeta) * betaCF(1 - x, b, a)) / b;
}

// Lower regularized incomplete gamma P(a, x) for accurate chi2CDF
function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= 200; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-12) {
        return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
      }
    }
    return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
  }
  // Continued fraction for Q(a, x), return 1 - Q
  let b = x + 1 - a;
  let c = 1 / 1e-30;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 200; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
}

export function normCDF(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly =
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const cdf = 1 - (1 / Math.sqrt(2 * Math.PI)) * Math.exp((-z * z) / 2) * poly;
  return z >= 0 ? cdf : 1 - cdf;
}

export function normPDF(x: number, mu = 0, sigma = 1): number {
  return Math.exp(-0.5 * ((x - mu) / sigma) ** 2) / (sigma * Math.sqrt(2 * Math.PI));
}

export function normInvCDF(p: number, mu = 0, sigma = 1): number {
  if (p <= 0 || p >= 1) throw new Error('Domain Error');
  const a = [2.50662823884, -18.61500062529, 41.39119773534, -25.44106049637];
  const b = [-8.4735109309, 23.08336743743, -21.06224101826, 3.13082909833];
  const c = [
    0.3374754822726147, 0.9761690190917186, 0.1607979714918209,
    0.0276438810333863, 0.0038405729373609, 0.0003951896511349,
    0.0000321767881768, 0.0000002888167364, 0.0000003960315187,
  ];
  let z: number;
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    z =
      -((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5] > 0
        ? -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
          (((c[6] * q + c[7]) * q + c[8]) * q + 1)
        : 0;
  } else if (p <= 1 - 0.02425) {
    const q = p - 0.5;
    const r = q * q;
    z =
      ((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * q) /
      ((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    z =
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      (((c[6] * q + c[7]) * q + c[8]) * q + 1);
  }
  return mu + sigma * z;
}

export function tCDF(t: number, df: number): number {
  const x = df / (df + t * t);
  const p = betaI(x, df / 2, 0.5);
  return t >= 0 ? 1 - p / 2 : p / 2;
}

export function chi2CDF(x: number, df: number): number {
  if (x <= 0 || df <= 0) return 0;
  return gammaP(df / 2, x / 2);
}

export function binomialPMF(k: number, n: number, p: number): number {
  if (k < 0 || k > n || p < 0 || p > 1) return 0;
  if (p === 0) return k === 0 ? 1 : 0;
  if (p === 1) return k === n ? 1 : 0;
  const logC = lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);
  return Math.exp(logC + k * Math.log(p) + (n - k) * Math.log(1 - p));
}
export function binomialCDF(k: number, n: number, p: number): number {
  let s = 0;
  for (let i = 0; i <= Math.floor(k); i++) s += binomialPMF(i, n, p);
  return s;
}
export function poissonPMF(k: number, lambda: number): number {
  if (k < 0 || lambda <= 0) return 0;
  return Math.exp(k * Math.log(lambda) - lambda - lgamma(k + 1));
}
export function poissonCDF(k: number, lambda: number): number {
  let s = 0;
  for (let i = 0; i <= Math.floor(k); i++) s += poissonPMF(i, lambda);
  return s;
}
export const geometricPMF = (k: number, p: number): number => (k >= 1 ? Math.pow(1 - p, k - 1) * p : 0);
export const geometricCDF = (k: number, p: number): number => (k >= 1 ? 1 - Math.pow(1 - p, k) : 0);

// ── Spreadsheet Engine (5 × 45, zero eval!) ──────────────────────────────────
export const SHEET_COLS = 5;
export const SHEET_ROWS = 45;

export function emptySheetGrid(): string[][] {
  return Array.from({ length: SHEET_ROWS }, () => Array(SHEET_COLS).fill(''));
}

function cellRef(ref: string, grid: string[][]): number {
  const m = /^([A-E])(\d+)$/i.exec(ref);
  if (!m) return NaN;
  const col = m[1].toUpperCase().charCodeAt(0) - 65;
  const row = parseInt(m[2], 10) - 1;
  if (row < 0 || row >= SHEET_ROWS || col < 0 || col >= SHEET_COLS) return NaN;
  return parseFloat(grid[row][col]) || 0;
}

function rangeVals(ref: string, grid: string[][]): number[] | null {
  const m = /^([A-E])(\d+):([A-E])(\d+)$/i.exec(ref);
  if (!m) return null;
  const c1 = m[1].toUpperCase().charCodeAt(0) - 65;
  const r1 = parseInt(m[2], 10) - 1;
  const c2 = m[3].toUpperCase().charCodeAt(0) - 65;
  const r2 = parseInt(m[4], 10) - 1;
  const vals: number[] = [];
  for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
    for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
      if (r >= 0 && r < SHEET_ROWS && c >= 0 && c < SHEET_COLS) {
        vals.push(parseFloat(grid[r][c]) || 0);
      }
    }
  }
  return vals;
}

export function evaluateSheetCell(expr: string, grid: string[][]): string | number {
  if (!expr || !expr.trim()) return '';
  const trimmed = expr.trim();
  if (!trimmed.startsWith('=')) {
    const n = parseFloat(trimmed);
    return Number.isNaN(n) ? trimmed : n;
  }
  const body = trimmed.slice(1).trim();
  try {
    const fnMatch = /^(SUM|MEAN|AVG|MAX|MIN|COUNT|PRODUCT)\(([^)]+)\)$/i.exec(body);
    if (fnMatch) {
      const fn = fnMatch[1].toUpperCase();
      const arg = fnMatch[2].trim();
      const vals = rangeVals(arg, grid) || [cellRef(arg, grid)];
      if (vals.length === 0) return 0;
      if (fn === 'SUM') return vals.reduce((s, v) => s + v, 0);
      if (fn === 'MEAN' || fn === 'AVG') return vals.reduce((s, v) => s + v, 0) / vals.length;
      if (fn === 'MAX') return Math.max(...vals);
      if (fn === 'MIN') return Math.min(...vals);
      if (fn === 'COUNT') return vals.length;
      if (fn === 'PRODUCT') return vals.reduce((s, v) => s * v, 1);
    }
    const substituted = body.replace(/([A-E]\d+)/gi, (ref) => `(${cellRef(ref, grid)})`);
    return parseFloat(safeEvalNumeric(substituted).toPrecision(10));
  } catch {
    return 'ERR';
  }
}
