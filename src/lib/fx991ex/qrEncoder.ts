/**
 * Casio fx-991EX ClassWiz QR Encoder & Decoder
 * Inspired by https://github.com/Page-David/fx991ex-QR
 * Encodes expressions, setup, and results into the fx-991EX hex-token format
 * so QR codes can be inspected, decoded offline, or shared cleanly.
 */

import { AngleMode } from './calculator';

const TOKEN_ENCODE_MAP: Array<[string, string]> = [
  ['sqrt(', '741A'],
  ['abs(', '681A'],
  ['Ans', '4A'],
  ['π', '22'],
  ['pi', '22'],
  ['×10^', '2D'],
  ['+', 'A6'],
  ['−', 'A7'],
  ['-', 'A7'],
  ['×', 'A8'],
  ['*', 'A8'],
  ['÷', 'A9'],
  ['/', 'A9'],
  ['(', '60'],
  [')', 'D0'],
  ['%', 'D7'],
  ['!', 'D8'],
  ['^', 'C91A'],
  ['e', '21'],
  ['A', '42'],
  ['B', '43'],
  ['C', '44'],
  ['D', '45'],
  ['E', '46'],
  ['F', '47'],
  ['M', '40'],
  ['x', '48'],
  ['y', '49'],
  ['.', '2E'],
];

const TOKEN_DECODE_MAP: Record<string, string> = {
  '21': 'e',
  '22': 'π',
  '2D': '×10^',
  '2E': '.',
  '30': '0',
  '31': '1',
  '32': '2',
  '33': '3',
  '34': '4',
  '35': '5',
  '36': '6',
  '37': '7',
  '38': '8',
  '39': '9',
  '40': 'M',
  '42': 'A',
  '43': 'B',
  '44': 'C',
  '45': 'D',
  '46': 'E',
  '47': 'F',
  '48': 'x',
  '49': 'y',
  '4A': 'Ans',
  '60': '(',
  '68': 'abs',
  '74': '√',
  'A6': '+',
  'A7': '−',
  'A8': '×',
  'A9': '÷',
  'C0': '(-)',
  'C8': 'frac(',
  'C9': '^',
  'D0': ')',
  'D7': '%',
  'D8': '!',
  '1A': '[',
  '1B': ']',
  '1D': ':',
  '1E': '',
};

export function encodeExprToFx991Hex(expr: string): string {
  let out = '';
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ') {
      i++;
      continue;
    }
    if (ch >= '0' && ch <= '9') {
      out += `3${ch}`;
      i++;
      continue;
    }
    let matched = false;
    for (const [pat, hex] of TOKEN_ENCODE_MAP) {
      if (expr.startsWith(pat, i)) {
        out += hex;
        i += pat.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      // Fallback: ASCII hex for function names (sin, cos, log, etc.)
      out += ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0');
      i++;
    }
  }
  return out || '30';
}

export function encodeResultToFx991(result: string): string {
  const clean = result.trim().replace(/[^0-9.\-eE+]/g, '');
  if (!clean) return '00000000000000000000';
  const num = Number(clean);
  if (!Number.isFinite(num)) return '00000000000000000000';
  const digits = Math.abs(num).toFixed(12).replace('.', '').slice(0, 15).padEnd(15, '0');
  const sign = num < 0 ? '1' : '0';
  return `${sign}${digits}0000`;
}

export interface Fx991QrPacket {
  query: string;
  url: string;
  setupHex: string;
  resultHex: string;
  exprHex: string;
}

export function buildFx991QrPacket(
  expr: string,
  result: string,
  angleMode: AngleMode,
  mode: string
): Fx991QrPacket {
  const angleCode = angleMode === 'DEG' ? '01' : angleMode === 'RAD' ? '02' : '03';
  const modeCode =
    mode === 'TABLE'
      ? '0A'
      : mode === 'EQN'
      ? '0C'
      : mode === 'STAT'
      ? '05'
      : mode === 'MATRIX'
      ? '04'
      : mode === 'VECTOR'
      ? '06'
      : mode === 'CMPLX'
      ? '02'
      : mode === 'BASEN'
      ? '03'
      : '01';
  const setupHex = `4014${angleCode}${modeCode}1010101E1010B0000C41`;
  const resultHex = encodeResultToFx991(result);
  const exprHex = encodeExprToFx991Hex(expr || result || '0');
  const query = `I-255A+U-00030008EF6F+M-C10000AA00+S-${setupHex}+R-${resultHex}+E-${exprHex}`;
  const url = `http://wes.casio.com/math/index.php?q=${query}`;
  return { query, url, setupHex, resultHex, exprHex };
}

export interface DecodedFx991Qr {
  model?: string;
  setupHex?: string;
  resultHex?: string;
  exprHex?: string;
  decodedExpr: string;
  angleHint?: string;
}

export function decodeFx991Qr(raw: string): DecodedFx991Qr {
  const qPart = raw.includes('?q=') ? raw.split('?q=')[1] : raw;
  const segments = qPart.trim().split(/[\s+]+/);
  let model: string | undefined;
  let setupHex: string | undefined;
  let resultHex: string | undefined;
  let exprHex: string | undefined;

  for (const seg of segments) {
    if (seg.startsWith('I-')) model = seg.slice(2);
    else if (seg.startsWith('S-')) setupHex = seg.slice(2);
    else if (seg.startsWith('R-')) resultHex = seg.slice(2);
    else if (seg.startsWith('E-')) exprHex = seg.slice(2).toUpperCase();
  }

  let decodedExpr = '';
  if (exprHex) {
    let i = 0;
    while (i + 1 < exprHex.length) {
      const pair = exprHex.slice(i, i + 2);
      if (pair in TOKEN_DECODE_MAP) {
        decodedExpr += TOKEN_DECODE_MAP[pair];
      } else {
        const code = parseInt(pair, 16);
        if (code >= 32 && code <= 126) decodedExpr += String.fromCharCode(code);
        else decodedExpr += `[${pair}]`;
      }
      i += 2;
    }
  }

  let angleHint: string | undefined;
  if (setupHex && setupHex.length >= 6) {
    const a = setupHex.slice(4, 6);
    if (a === '01') angleHint = 'DEG';
    else if (a === '02') angleHint = 'RAD';
    else if (a === '03') angleHint = 'GRAD';
  }

  return {
    model,
    setupHex,
    resultHex,
    exprHex,
    decodedExpr: decodedExpr || (exprHex ? exprHex : 'Paste a wes.casio.com/?q=… string with E-…'),
    angleHint,
  };
}

/**
 * Formats raw expression tokens into readable Natural Textbook Display preview.
 */
export function formatNaturalDisplay(expr: string): string {
  return expr
    .replace(/\*/g, '×')
    .replace(/sqrt\(/g, '√(')
    .replace(/cbrt\(/g, '∛(')
    .replace(/pi/gi, 'π')
    .replace(/\^2(?![0-9])/g, '²')
    .replace(/\^3(?![0-9])/g, '³')
    .replace(/\^\(-1\)/g, '⁻¹');
}
