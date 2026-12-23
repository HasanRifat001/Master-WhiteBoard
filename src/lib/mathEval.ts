/**
 * Safe recursive-descent scientific math expression parser.
 * Supports trig (DEG/RAD), inverse trig, hyperbolic, log/ln, exp, sqrt/cbrt,
 * factorial, nPr/nCr, %, constants (pi, e), Ans, and plotting variable x.
 */
export function evaluateMath(
  raw: string,
  opts: { deg?: boolean; ans?: number; x?: number } = {}
): number {
  const deg = opts.deg ?? true;
  const ans = opts.ans ?? 0;
  const xVal = opts.x ?? 0;

  let s = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/\s+/g, '')
    .toLowerCase();

  if (!s) throw new Error('Empty');

  // Auto-close missing trailing parentheses
  const openCount = (s.match(/\(/g) || []).length;
  const closeCount = (s.match(/\)/g) || []).length;
  if (openCount > closeCount) {
    s += ')'.repeat(openCount - closeCount);
  }

  const toRad = (v: number) => (deg ? (v * Math.PI) / 180 : v);
  const toDeg = (v: number) => (deg ? (v * 180) / Math.PI : v);
  const bad = (): never => {
    throw new Error('Syntax');
  };

  const factorial = (v: number): number => {
    if (v < 0 || v !== Math.floor(v) || v > 170) bad();
    let r = 1;
    for (let k = 2; k <= v; k++) r *= k;
    return r;
  };

  const F: Record<string, (v: number) => number> = {
    sin: (v) => Math.sin(toRad(v)),
    cos: (v) => Math.cos(toRad(v)),
    tan: (v) => Math.tan(toRad(v)),
    cot: (v) => 1 / Math.tan(toRad(v)),
    sec: (v) => 1 / Math.cos(toRad(v)),
    csc: (v) => 1 / Math.sin(toRad(v)),
    cosec: (v) => 1 / Math.sin(toRad(v)),
    asin: (v) => toDeg(Math.asin(v)),
    acos: (v) => toDeg(Math.acos(v)),
    atan: (v) => toDeg(Math.atan(v)),
    sinh: Math.sinh,
    cosh: Math.cosh,
    tanh: Math.tanh,
    log: Math.log10,
    ln: Math.log,
    sqrt: Math.sqrt,
    cbrt: Math.cbrt,
    abs: Math.abs,
    exp: Math.exp,
  };

  let i = 0;

  const expectClose = () => {
    if (s[i] !== ')') bad();
    i++;
  };

  function atom(): number {
    if (s[i] === '(') {
      i++;
      const v = expr();
      expectClose();
      return v;
    }
    const numMatch = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
    if (numMatch) {
      i += numMatch[0].length;
      return parseFloat(numMatch[0]);
    }
    const idMatch = /^[a-z]+/.exec(s.slice(i));
    if (!idMatch) return bad();
    const name = idMatch[0];
    i += name.length;
    if (name === 'pi') return Math.PI;
    if (name === 'e') return Math.E;
    if (name === 'ans') return ans;
    if (name === 'x') return xVal;
    if (F[name] && s[i] === '(') {
      i++;
      const v = expr();
      expectClose();
      return F[name](v);
    }
    return bad();
  }

  function unary(): number {
    if (s[i] === '-') {
      i++;
      return -unary();
    }
    if (s[i] === '+') {
      i++;
      return unary();
    }
    return power();
  }

  function power(): number {
    let v = atom();
    for (;;) {
      if (s[i] === '!') {
        i++;
        v = factorial(v);
      } else if (s[i] === '%') {
        i++;
        v /= 100;
      } else {
        break;
      }
    }
    if (s.startsWith('npr', i) || s.startsWith('ncr', i)) {
      const isComb = s[i + 1] === 'c';
      i += 3;
      const r = atom();
      const p = factorial(v) / factorial(v - r);
      v = Math.round(isComb ? p / factorial(r) : p);
    }
    if (s[i] === '^') {
      i++;
      return Math.pow(v, unary());
    }
    return v;
  }

  function term(): number {
    let v = unary();
    while (
      i < s.length &&
      (s[i] === '*' || s[i] === '/' || s[i] === '(' || /[a-z]/.test(s[i]))
    ) {
      let op = s[i];
      if (op === '*' || op === '/') i++;
      else op = '*';
      const r = unary();
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }

  function expr(): number {
    let v = term();
    while (s[i] === '+' || s[i] === '-') {
      const op = s[i++];
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }

  const result = expr();
  if (i < s.length) bad();
  return Math.abs(result) < 1e-12 ? 0 : result;
}
