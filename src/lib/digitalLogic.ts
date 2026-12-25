/**
 * Digital logic expression parser, combinational/sequential circuit metadata,
 * SVG circuit/block/truth-table generators, and 2's complement / binary math helpers.
 */

export type LogicComponentId =
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'NAND'
  | 'NOR'
  | 'XOR'
  | 'XNOR'
  | 'HALF_ADDER'
  | 'FULL_ADDER'
  | 'ENCODER_4_2'
  | 'DECODER_2_4'
  | 'MUX_2_1'
  | 'DEMUX_1_2'
  | 'SR_FF'
  | 'JK_FF'
  | 'D_FF'
  | 'T_FF'
  | 'CUSTOM';

export interface LogicComponentSpec {
  id: LogicComponentId;
  name: string;
  category: 'Basic' | 'Arithmetic' | 'Combinational' | 'Sequential';
  inputs: string[];
  outputs: string[];
  formula: string;
  keywords: string[];
}

export const LOGIC_COMPONENTS: LogicComponentSpec[] = [
  { id: 'AND', name: 'AND Gate', category: 'Basic', inputs: ['A', 'B'], outputs: ['Y'], formula: 'Y = A · B', keywords: ['and', 'a.b', 'ab'] },
  { id: 'OR', name: 'OR Gate', category: 'Basic', inputs: ['A', 'B'], outputs: ['Y'], formula: 'Y = A + B', keywords: ['or', 'a+b'] },
  { id: 'NOT', name: 'NOT Gate', category: 'Basic', inputs: ['A'], outputs: ['Y'], formula: "Y = A'", keywords: ['not', 'inv', 'inverter', "a'"] },
  { id: 'NAND', name: 'NAND Gate', category: 'Basic', inputs: ['A', 'B'], outputs: ['Y'], formula: "Y = (A · B)'", keywords: ['nand'] },
  { id: 'NOR', name: 'NOR Gate', category: 'Basic', inputs: ['A', 'B'], outputs: ['Y'], formula: "Y = (A + B)'", keywords: ['nor'] },
  { id: 'XOR', name: 'XOR Gate', category: 'Basic', inputs: ['A', 'B'], outputs: ['Y'], formula: 'Y = A ⊕ B', keywords: ['xor', 'exor', 'a^b'] },
  { id: 'XNOR', name: 'XNOR Gate', category: 'Basic', inputs: ['A', 'B'], outputs: ['Y'], formula: "Y = (A ⊕ B)'", keywords: ['xnor', 'exnor'] },
  { id: 'HALF_ADDER', name: 'Half Adder', category: 'Arithmetic', inputs: ['A', 'B'], outputs: ['S', 'C'], formula: 'S = A ⊕ B,  C = A · B', keywords: ['half adder', 'ha', 'adder'] },
  { id: 'FULL_ADDER', name: 'Full Adder', category: 'Arithmetic', inputs: ['A', 'B', 'Cin'], outputs: ['S', 'Cout'], formula: 'S = A⊕B⊕Cin,  Cout = AB + Cin(A⊕B)', keywords: ['full adder', 'fa'] },
  { id: 'ENCODER_4_2', name: '4:2 Encoder', category: 'Combinational', inputs: ['D0', 'D1', 'D2', 'D3'], outputs: ['Y1', 'Y0'], formula: 'Y1 = D2+D3,  Y0 = D1+D3', keywords: ['encoder', '4:2', '4 to 2'] },
  { id: 'DECODER_2_4', name: '2:4 Decoder', category: 'Combinational', inputs: ['A', 'B'], outputs: ['Y0', 'Y1', 'Y2', 'Y3'], formula: 'Yi = minterm(A, B)', keywords: ['decoder', '2:4', '2 to 4'] },
  { id: 'MUX_2_1', name: '2:1 MUX', category: 'Combinational', inputs: ['I0', 'I1', 'S'], outputs: ['Y'], formula: "Y = S'·I0 + S·I1", keywords: ['mux', 'multiplexer', '2:1'] },
  { id: 'DEMUX_1_2', name: '1:2 DEMUX', category: 'Combinational', inputs: ['I', 'S'], outputs: ['Y0', 'Y1'], formula: "Y0 = S'·I,  Y1 = S·I", keywords: ['demux', 'demultiplexer', '1:2'] },
  { id: 'SR_FF', name: 'SR Flip-Flop', category: 'Sequential', inputs: ['S', 'R', 'CLK'], outputs: ['Q', "Q'"], formula: "Q+ = S + R'·Q (S=R=1 invalid)", keywords: ['sr', 'sr ff', 'sr flipflop', 'flip flop', 'flip-flop', 'latch'] },
  { id: 'JK_FF', name: 'JK Flip-Flop', category: 'Sequential', inputs: ['J', 'K', 'CLK'], outputs: ['Q', "Q'"], formula: "Q+ = J·Q' + K'·Q", keywords: ['jk', 'jk ff', 'jk flipflop'] },
  { id: 'D_FF', name: 'D Flip-Flop', category: 'Sequential', inputs: ['D', 'CLK'], outputs: ['Q', "Q'"], formula: 'Q+ = D (on ↑CLK)', keywords: ['d ff', 'd flipflop', 'd flip-flop', 'delay'] },
  { id: 'T_FF', name: 'T Flip-Flop', category: 'Sequential', inputs: ['T', 'CLK'], outputs: ['Q', "Q'"], formula: 'Q+ = T ⊕ Q (on ↑CLK)', keywords: ['t ff', 't flipflop', 't flip-flop', 'toggle'] },
];

export function matchComponentByQuery(raw: string): LogicComponentId | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;
  for (const c of LOGIC_COMPONENTS) {
    if (c.id.toLowerCase() === q || c.name.toLowerCase() === q || c.keywords.includes(q)) {
      return c.id;
    }
  }
  for (const c of LOGIC_COMPONENTS) {
    if (c.keywords.some((k) => k.length > 2 && q.includes(k))) {
      return c.id;
    }
  }
  return null;
}

/**
 * Safe boolean expression evaluator supporting A, B, C, D,
 * AND (., *, &, &&), OR (+, |, ||), XOR (^), NOT (!, ~, trailing '), and parentheses.
 * Zero eval() / new Function().
 */
export function evaluateBooleanExpr(
  rawExpr: string,
  env: Record<string, boolean>
): { value: boolean; vars: string[] } {
  const expr = rawExpr
    .replace(/·/g, '.')
    .replace(/⊕/g, '^')
    .replace(/′|’/g, "'")
    .replace(/\bAND\b/gi, '&')
    .replace(/\bOR\b/gi, '|')
    .replace(/\bXOR\b/gi, '^')
    .replace(/\bNOT\b/gi, '!')
    .replace(/\s+/g, '')
    .toUpperCase();

  const varSet = new Set<string>();
  for (const ch of expr) {
    if (ch >= 'A' && ch <= 'D') varSet.add(ch);
  }
  const vars = Array.from(varSet).sort();
  if (!expr) return { value: false, vars: ['A', 'B'] };

  // Insert implicit AND between adjacent atoms (e.g., AB -> A&B, A'B -> A'&B, )A -> )&A)
  let norm = '';
  for (let i = 0; i < expr.length; i++) {
    const cur = expr[i];
    const next = expr[i + 1];
    norm += cur;
    if (!next) continue;
    const curEndsAtom = (cur >= 'A' && cur <= 'D') || cur === ')' || cur === "'" || cur === '0' || cur === '1';
    const nextStartsAtom = (next >= 'A' && next <= 'D') || next === '(' || next === '!' || next === '~' || next === '0' || next === '1';
    if (curEndsAtom && nextStartsAtom) {
      norm += '&';
    }
  }

  let pos = 0;
  const peek = () => norm[pos];
  const consume = () => norm[pos++];

  const parseOr = (): boolean => {
    let left = parseXor();
    while (peek() === '+' || peek() === '|') {
      consume();
      if (peek() === '|') consume();
      const right = parseXor();
      left = left || right;
    }
    return left;
  };

  const parseXor = (): boolean => {
    let left = parseAnd();
    while (peek() === '^') {
      consume();
      const right = parseAnd();
      left = left !== right;
    }
    return left;
  };

  const parseAnd = (): boolean => {
    let left = parseUnary();
    while (peek() === '.' || peek() === '*' || peek() === '&') {
      consume();
      if (peek() === '&') consume();
      const right = parseUnary();
      left = left && right;
    }
    return left;
  };

  const parseUnary = (): boolean => {
    if (peek() === '!' || peek() === '~') {
      consume();
      return !parseUnary();
    }
    return parsePostfix();
  };

  const parsePostfix = (): boolean => {
    let val = parsePrimary();
    while (peek() === "'") {
      consume();
      val = !val;
    }
    return val;
  };

  const parsePrimary = (): boolean => {
    const ch = peek();
    if (ch === '(') {
      consume();
      const v = parseOr();
      if (peek() === ')') consume();
      return v;
    }
    if (ch === '0' || ch === '1') {
      consume();
      return ch === '1';
    }
    if (ch && ch >= 'A' && ch <= 'D') {
      consume();
      return !!env[ch];
    }
    return false;
  };

  try {
    const val = parseOr();
    return { value: val, vars: vars.length ? vars : ['A', 'B'] };
  } catch {
    return { value: false, vars: vars.length ? vars : ['A', 'B'] };
  }
}

export function evalLogicOutputs(
  comp: LogicComponentId,
  inputs: Record<string, boolean>,
  qState: boolean,
  customExpr = 'A.B'
): { outputs: Record<string, boolean | string>; nextQ?: boolean; invalid?: boolean } {
  const A = !!inputs.A;
  const B = !!inputs.B;
  const Cin = !!inputs.Cin;
  switch (comp) {
    case 'AND': return { outputs: { Y: A && B } };
    case 'OR': return { outputs: { Y: A || B } };
    case 'NOT': return { outputs: { Y: !A } };
    case 'NAND': return { outputs: { Y: !(A && B) } };
    case 'NOR': return { outputs: { Y: !(A || B) } };
    case 'XOR': return { outputs: { Y: A !== B } };
    case 'XNOR': return { outputs: { Y: A === B } };
    case 'HALF_ADDER': return { outputs: { S: A !== B, C: A && B } };
    case 'FULL_ADDER': {
      const x = A !== B;
      return { outputs: { S: x !== Cin, Cout: (A && B) || (Cin && x) } };
    }
    case 'ENCODER_4_2': {
      const d1 = !!inputs.D1;
      const d2 = !!inputs.D2;
      const d3 = !!inputs.D3;
      return { outputs: { Y1: d2 || d3, Y0: d1 || d3 } };
    }
    case 'DECODER_2_4': {
      return {
        outputs: {
          Y0: !A && !B,
          Y1: !A && B,
          Y2: A && !B,
          Y3: A && B,
        },
      };
    }
    case 'MUX_2_1': {
      const s = !!inputs.S;
      return { outputs: { Y: s ? !!inputs.I1 : !!inputs.I0 } };
    }
    case 'DEMUX_1_2': {
      const s = !!inputs.S;
      const i = !!inputs.I;
      return { outputs: { Y0: !s && i, Y1: s && i } };
    }
    case 'SR_FF': {
      const s = !!inputs.S;
      const r = !!inputs.R;
      if (s && r) return { outputs: { Q: '?', "Q'": '?' }, invalid: true };
      const nq = s ? true : r ? false : qState;
      return { outputs: { Q: nq, "Q'": !nq }, nextQ: nq };
    }
    case 'JK_FF': {
      const j = !!inputs.J;
      const k = !!inputs.K;
      const nq = j && k ? !qState : j ? true : k ? false : qState;
      return { outputs: { Q: nq, "Q'": !nq }, nextQ: nq };
    }
    case 'D_FF': {
      const nq = !!inputs.D;
      return { outputs: { Q: nq, "Q'": !nq }, nextQ: nq };
    }
    case 'T_FF': {
      const nq = inputs.T ? !qState : qState;
      return { outputs: { Q: nq, "Q'": !nq }, nextQ: nq };
    }
    case 'CUSTOM': {
      const res = evaluateBooleanExpr(customExpr, inputs);
      return { outputs: { Y: res.value } };
    }
  }
}

export function buildTruthTable(
  comp: LogicComponentId,
  customExpr = 'A.B'
): { headers: string[]; rows: string[][]; activeIndex?: number } {
  if (comp === 'SR_FF') {
    return {
      headers: ['S', 'R', 'CLK', 'Q(next)', 'State'],
      rows: [
        ['0', '0', '↑', 'Q', 'Hold'],
        ['0', '1', '↑', '0', 'Reset'],
        ['1', '0', '↑', '1', 'Set'],
        ['1', '1', '↑', '?', 'Invalid'],
      ],
    };
  }
  if (comp === 'JK_FF') {
    return {
      headers: ['J', 'K', 'CLK', 'Q(next)', 'State'],
      rows: [
        ['0', '0', '↑', 'Q', 'Hold'],
        ['0', '1', '↑', '0', 'Reset'],
        ['1', '0', '↑', '1', 'Set'],
        ['1', '1', '↑', "Q'", 'Toggle'],
      ],
    };
  }
  if (comp === 'D_FF') {
    return {
      headers: ['D', 'CLK', 'Q(next)', "Q'"],
      rows: [
        ['0', '↑', '0', '1'],
        ['1', '↑', '1', '0'],
      ],
    };
  }
  if (comp === 'T_FF') {
    return {
      headers: ['T', 'CLK', 'Q(next)', 'State'],
      rows: [
        ['0', '↑', 'Q', 'Hold'],
        ['1', '↑', "Q'", 'Toggle'],
      ],
    };
  }
  if (comp === 'ENCODER_4_2') {
    return {
      headers: ['D0', 'D1', 'D2', 'D3', 'Y1', 'Y0'],
      rows: [
        ['1', '0', '0', '0', '0', '0'],
        ['0', '1', '0', '0', '0', '1'],
        ['0', '0', '1', '0', '1', '0'],
        ['0', '0', '0', '1', '1', '1'],
      ],
    };
  }

  let inputNames: string[] = ['A', 'B'];
  let outputNames: string[] = ['Y'];
  if (comp === 'NOT') inputNames = ['A'];
  else if (comp === 'HALF_ADDER') outputNames = ['S', 'C'];
  else if (comp === 'FULL_ADDER') { inputNames = ['A', 'B', 'Cin']; outputNames = ['S', 'Cout']; }
  else if (comp === 'DECODER_2_4') outputNames = ['Y0', 'Y1', 'Y2', 'Y3'];
  else if (comp === 'MUX_2_1') inputNames = ['S', 'I0', 'I1'];
  else if (comp === 'DEMUX_1_2') { inputNames = ['S', 'I']; outputNames = ['Y0', 'Y1']; }
  else if (comp === 'CUSTOM') {
    inputNames = evaluateBooleanExpr(customExpr, {}).vars.slice(0, 3);
  }

  const total = 1 << inputNames.length;
  const rows: string[][] = [];
  for (let mask = 0; mask < total; mask++) {
    const env: Record<string, boolean> = {};
    const row: string[] = [];
    inputNames.forEach((name, idx) => {
      const bit = Boolean((mask >> (inputNames.length - 1 - idx)) & 1);
      env[name] = bit;
      row.push(bit ? '1' : '0');
    });
    const res = evalLogicOutputs(comp, env, false, customExpr);
    outputNames.forEach((on) => {
      row.push(res.outputs[on] ? '1' : '0');
    });
    rows.push(row);
  }
  return { headers: [...inputNames, ...outputNames], rows };
}

function wireColor(on: boolean | string | undefined): string {
  if (on === '?') return '#dc2626';
  return on ? '#16a34a' : '#64748b';
}

export type CircuitViewMode = 'both' | 'gate' | 'circuit';

function buildElectricalGateCircuit(
  comp: LogicComponentId,
  a: boolean,
  b: boolean,
  y: boolean,
  xOff: number,
  wBox: number
): string {
  const cx = xOff + wBox / 2;
  const hot = '#16a34a';
  const cold = '#64748b';
  const power = '#dc2626';
  const lampOn = y;
  const swColor = (on: boolean) => (on ? hot : '#94a3b8');

  // Helper to draw a toggle switch horizontally from x1 to x2 at yPos
  const hSwitch = (x1: number, x2: number, yPos: number, closed: boolean, name: string) => {
    const mid = (x1 + x2) / 2;
    const contactL = mid - 16;
    const contactR = mid + 16;
    const leadColorL = power;
    const leadColorR = closed ? hot : cold;
    const bladeEndY = closed ? yPos : yPos - 14;
    const bladeEndX = closed ? contactR : contactR - 4;
    return `
      <line x1="${x1}" y1="${yPos}" x2="${contactL}" y2="${yPos}" stroke="${leadColorL}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="${contactR}" y1="${yPos}" x2="${x2}" y2="${yPos}" stroke="${leadColorR}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="${contactL}" y1="${yPos}" x2="${bladeEndX}" y2="${bladeEndY}" stroke="${swColor(closed)}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="${contactL}" cy="${yPos}" r="3.2" fill="#fff" stroke="${closed ? hot : '#475569'}" stroke-width="2"/>
      <circle cx="${contactR}" cy="${yPos}" r="3.2" fill="#fff" stroke="${closed ? hot : '#475569'}" stroke-width="2"/>
      <text x="${mid}" y="${yPos - 17}" text-anchor="middle" font-size="9.5" font-family="IBM Plex Mono,monospace" font-weight="700" fill="${closed ? '#15803d' : '#475569'}">${name}=${closed ? 1 : 0}</text>
    `;
  };

  // Battery on left edge of box
  const batX = xOff + 26;
  const topY = 62;
  const botY = 166;
  const midY = (topY + botY) / 2;
  const lampX = xOff + wBox - 34;

  const batterySvg = `
    <line x1="${batX}" y1="${topY}" x2="${batX}" y2="${midY - 11}" stroke="${power}" stroke-width="2.6"/>
    <line x1="${batX - 11}" y1="${midY - 11}" x2="${batX + 11}" y2="${midY - 11}" stroke="#0f172a" stroke-width="2.6"/>
    <line x1="${batX - 6}" y1="${midY - 4}" x2="${batX + 6}" y2="${midY - 4}" stroke="#0f172a" stroke-width="2"/>
    <line x1="${batX - 11}" y1="${midY + 4}" x2="${batX + 11}" y2="${midY + 4}" stroke="#0f172a" stroke-width="2.6"/>
    <line x1="${batX - 6}" y1="${midY + 11}" x2="${batX + 6}" y2="${midY + 11}" stroke="#0f172a" stroke-width="2"/>
    <line x1="${batX}" y1="${midY + 11}" x2="${batX}" y2="${botY}" stroke="${cold}" stroke-width="2.6"/>
    <text x="${batX - 13}" y="${midY - 14}" text-anchor="end" font-size="10" font-weight="800" fill="${power}">+</text>
    <text x="${batX - 13}" y="${midY + 19}" text-anchor="end" font-size="11" font-weight="800" fill="#475569">−</text>
    <text x="${batX}" y="${botY + 15}" text-anchor="middle" font-size="9" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#475569">5V</text>
  `;

  // Ground bar across bottom
  const gndSvg = `
    <line x1="${batX}" y1="${botY}" x2="${lampX}" y2="${botY}" stroke="${cold}" stroke-width="2.6"/>
    <line x1="${lampX}" y1="${midY + 18}" x2="${lampX}" y2="${botY}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
  `;

  // LED / Bulb on right side
  const bulbGlow = lampOn
    ? `<circle cx="${lampX}" cy="${midY}" r="24" fill="#fde047" opacity="0.45"/>
       <circle cx="${lampX}" cy="${midY}" r="18" fill="#fef08a" stroke="#ca8a04" stroke-width="2.2"/>
       <line x1="${lampX - 19}" y1="${midY - 19}" x2="${lampX - 24}" y2="${midY - 24}" stroke="#eab308" stroke-width="2" stroke-linecap="round"/>
       <line x1="${lampX + 19}" y1="${midY - 19}" x2="${lampX + 24}" y2="${midY - 24}" stroke="#eab308" stroke-width="2" stroke-linecap="round"/>
       <line x1="${lampX + 23}" y1="${midY}" x2="${lampX + 29}" y2="${midY}" stroke="#eab308" stroke-width="2" stroke-linecap="round"/>`
    : `<circle cx="${lampX}" cy="${midY}" r="17" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>`;
  const bulbSvg = `
    ${bulbGlow}
    <path d="M ${lampX - 6} ${midY + 6} Q ${lampX} ${midY - 10} ${lampX + 6} ${midY + 6}" fill="none" stroke="${lampOn ? '#b45309' : '#64748b'}" stroke-width="2"/>
    <text x="${lampX}" y="${midY + 34}" text-anchor="middle" font-size="9.5" font-family="IBM Plex Mono,monospace" font-weight="800" fill="${lampOn ? '#15803d' : '#475569'}">LED=${y ? 1 : 0}</text>
  `;

  const sStart = batX + 18;
  const sEnd = lampX - 24;
  const sMid = (sStart + sEnd) / 2;

  let network = '';
  let caption = 'Electrical Circuit';

  if (comp === 'AND') {
    caption = 'Series Switches (A & B)';
    network = `
      <line x1="${batX}" y1="${topY}" x2="${sStart}" y2="${topY}" stroke="${power}" stroke-width="2.6"/>
      ${hSwitch(sStart, sMid, topY, a, 'S1(A)')}
      ${hSwitch(sMid, sEnd, topY, b, 'S2(B)')}
      <line x1="${sEnd}" y1="${topY}" x2="${lampX}" y2="${topY}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
      <line x1="${lampX}" y1="${topY}" x2="${lampX}" y2="${midY - 17}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
    `;
  } else if (comp === 'OR') {
    caption = 'Parallel Switches (A || B)';
    const y1 = 62;
    const y2 = 112;
    network = `
      <line x1="${batX}" y1="${y1}" x2="${sStart}" y2="${y1}" stroke="${power}" stroke-width="2.6"/>
      <line x1="${sStart}" y1="${y1}" x2="${sStart}" y2="${y2}" stroke="${power}" stroke-width="2.6"/>
      ${hSwitch(sStart, sEnd, y1, a, 'S1(A)')}
      ${hSwitch(sStart, sEnd, y2, b, 'S2(B)')}
      <line x1="${sEnd}" y1="${y1}" x2="${sEnd}" y2="${y2}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
      <line x1="${sEnd}" y1="${y1}" x2="${lampX}" y2="${y1}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
      <line x1="${lampX}" y1="${y1}" x2="${lampX}" y2="${midY - 17}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
    `;
  } else if (comp === 'NOT') {
    caption = 'Bypass Switch (Closes → Shorts LED)';
    const shuntX = sMid + 16;
    network = `
      <line x1="${batX}" y1="${topY}" x2="${sStart}" y2="${topY}" stroke="${power}" stroke-width="2.6"/>
      <rect x="${sStart + 2}" y="${topY - 8}" width="32" height="16" rx="3" fill="#fff7ed" stroke="#c2410c" stroke-width="1.8"/>
      <text x="${sStart + 18}" y="${topY + 3.5}" text-anchor="middle" font-size="8" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#c2410c">R</text>
      <line x1="${sStart + 34}" y1="${topY}" x2="${lampX}" y2="${topY}" stroke="${lampOn ? hot : power}" stroke-width="2.6"/>
      <line x1="${lampX}" y1="${topY}" x2="${lampX}" y2="${midY - 17}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
      <line x1="${shuntX}" y1="${topY}" x2="${shuntX}" y2="${midY - 16}" stroke="${a ? hot : cold}" stroke-width="2.4"/>
      <line x1="${shuntX}" y1="${midY + 16}" x2="${shuntX}" y2="${botY}" stroke="${a ? hot : cold}" stroke-width="2.4"/>
      <line x1="${shuntX}" y1="${midY - 16}" x2="${a ? shuntX : shuntX + 14}" y2="${midY + 16}" stroke="${swColor(a)}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="${shuntX}" cy="${midY - 16}" r="3" fill="#fff" stroke="#475569" stroke-width="1.8"/>
      <circle cx="${shuntX}" cy="${midY + 16}" r="3" fill="#fff" stroke="#475569" stroke-width="1.8"/>
      <text x="${shuntX - 10}" y="${midY + 3}" text-anchor="end" font-size="9.5" font-family="IBM Plex Mono,monospace" font-weight="700" fill="${a ? '#15803d' : '#475569'}">A=${a ? 1 : 0}</text>
    `;
  } else if (comp === 'NAND') {
    caption = 'Series Bypass (Both ON → LED OFF)';
    const shStart = sStart + 36;
    const shEnd = lampX - 28;
    const shMid = (shStart + shEnd) / 2;
    network = `
      <line x1="${batX}" y1="${topY}" x2="${sStart}" y2="${topY}" stroke="${power}" stroke-width="2.6"/>
      <rect x="${sStart}" y="${topY - 8}" width="26" height="16" rx="3" fill="#fff7ed" stroke="#c2410c" stroke-width="1.8"/>
      <text x="${sStart + 13}" y="${topY + 3.5}" text-anchor="middle" font-size="8" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#c2410c">R</text>
      <line x1="${sStart + 26}" y1="${topY}" x2="${lampX}" y2="${topY}" stroke="${lampOn ? hot : power}" stroke-width="2.6"/>
      <line x1="${lampX}" y1="${topY}" x2="${lampX}" y2="${midY - 17}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
      <line x1="${shStart}" y1="${topY}" x2="${shStart}" y2="${114}" stroke="${power}" stroke-width="2"/>
      ${hSwitch(shStart, shMid, 114, a, 'A')}
      ${hSwitch(shMid, shEnd, 114, b, 'B')}
      <line x1="${shEnd}" y1="114" x2="${shEnd}" y2="${botY}" stroke="${a && b ? hot : cold}" stroke-width="2"/>
    `;
  } else if (comp === 'NOR') {
    caption = 'Parallel Bypass (Any ON → LED OFF)';
    const shStart = sStart + 36;
    const shEnd = lampX - 28;
    network = `
      <line x1="${batX}" y1="${topY}" x2="${sStart}" y2="${topY}" stroke="${power}" stroke-width="2.6"/>
      <rect x="${sStart}" y="${topY - 8}" width="26" height="16" rx="3" fill="#fff7ed" stroke="#c2410c" stroke-width="1.8"/>
      <text x="${sStart + 13}" y="${topY + 3.5}" text-anchor="middle" font-size="8" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#c2410c">R</text>
      <line x1="${sStart + 26}" y1="${topY}" x2="${lampX}" y2="${topY}" stroke="${lampOn ? hot : power}" stroke-width="2.6"/>
      <line x1="${lampX}" y1="${topY}" x2="${lampX}" y2="${midY - 17}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
      <line x1="${shStart}" y1="${topY}" x2="${shStart}" y2="140" stroke="${power}" stroke-width="2"/>
      ${hSwitch(shStart, shEnd, 102, a, 'A')}
      ${hSwitch(shStart, shEnd, 140, b, 'B')}
      <line x1="${shEnd}" y1="102" x2="${shEnd}" y2="${botY}" stroke="${a || b ? hot : cold}" stroke-width="2"/>
    `;
  } else {
    // XOR / XNOR two-way staircase switch
    const isXnor = comp === 'XNOR';
    caption = isXnor ? '2-Way Switch (Same State → ON)' : '2-Way Staircase (Diff State → ON)';
    const yTop = 80;
    const yBot = 128;
    const sw1X = sStart + 14;
    const sw2X = sEnd - 14;
    const sw1TargetY = a ? yTop : yBot;
    const sw2TargetY = (isXnor ? b : !b) ? yTop : yBot;
    network = `
      <line x1="${batX}" y1="${topY}" x2="${batX}" y2="104" stroke="${power}" stroke-width="2.6"/>
      <line x1="${batX}" y1="104" x2="${sw1X}" y2="104" stroke="${power}" stroke-width="2.6"/>
      <line x1="${sw1X + 26}" y1="${yTop}" x2="${sw2X - 26}" y2="${yTop}" stroke="${a ? hot : cold}" stroke-width="2.5"/>
      <line x1="${sw1X + 26}" y1="${yBot}" x2="${sw2X - 26}" y2="${yBot}" stroke="${!a ? hot : cold}" stroke-width="2.5"/>
      <line x1="${sw1X}" y1="104" x2="${sw1X + 26}" y2="${sw1TargetY}" stroke="${hot}" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="${sw2X}" y1="104" x2="${sw2X - 26}" y2="${sw2TargetY}" stroke="${lampOn ? hot : '#475569'}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="${sw1X}" cy="104" r="3" fill="#fff" stroke="#475569" stroke-width="1.8"/>
      <circle cx="${sw2X}" cy="104" r="3" fill="#fff" stroke="#475569" stroke-width="1.8"/>
      <line x1="${sw2X}" y1="104" x2="${lampX - 18}" y2="104" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
      <line x1="${lampX - 18}" y1="104" x2="${lampX - 18}" y2="${midY}" stroke="${lampOn ? hot : cold}" stroke-width="2.6"/>
      <text x="${sw1X + 12}" y="66" text-anchor="middle" font-size="9.5" font-family="IBM Plex Mono,monospace" font-weight="700" fill="${a ? '#15803d' : '#475569'}">S1=${a ? 1 : 0}</text>
      <text x="${sw2X - 12}" y="66" text-anchor="middle" font-size="9.5" font-family="IBM Plex Mono,monospace" font-weight="700" fill="${b ? '#15803d' : '#475569'}">S2=${b ? 1 : 0}</text>
    `;
  }

  return `
    <rect x="${xOff}" y="38" width="${wBox}" height="154" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
    <text x="${cx}" y="186" text-anchor="middle" font-size="9.5" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#475569">${caption}</text>
    ${batterySvg}
    ${gndSvg}
    ${network}
    ${bulbSvg}
  `;
}

export function buildCircuitSvg(
  comp: LogicComponentId,
  inputs: Record<string, boolean>,
  outputs: Record<string, boolean | string>,
  customExpr = '',
  viewMode: CircuitViewMode = 'both'
): string {
  const w = viewMode === 'both' && ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'].includes(comp) ? 620 : 420;
  const h = 212;
  const wire = (x1: number, y1: number, x2: number, y2: number, state: boolean | string | undefined) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${wireColor(state)}" stroke-width="3.5" stroke-linecap="round"/>`;
  const dot = (cx: number, cy: number, state: boolean | string | undefined) =>
    `<circle cx="${cx}" cy="${cy}" r="7" fill="${wireColor(state)}" stroke="#ffffff" stroke-width="2"/>`;
  const escXml = (s: string) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lbl = (x: number, y: number, txt: string, anchor = 'middle', color = '#0f172a', size = 12) =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-family="IBM Plex Mono, monospace" font-weight="700" fill="${color}">${escXml(txt)}</text>`;

  const bg = `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>`;

  // Basic single gates — IEEE Symbol + Real Electrical Switch/Battery/LED Circuit
  if (['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'].includes(comp)) {
    const a = !!inputs.A;
    const b = !!inputs.B;
    const y = !!outputs.Y;
    const isNot = comp === 'NOT';
    const hasBubble = comp === 'NOT' || comp === 'NAND' || comp === 'NOR' || comp === 'XNOR';
    const formula = LOGIC_COMPONENTS.find((c) => c.id === comp)?.formula || '';

    const drawGateSymbol = (gx: number) => {
      const gateBody = (() => {
        if (comp === 'NOT') {
          return `<polygon points="${gx + 82},68 ${gx + 82},152 ${gx + 162},110" fill="#fff" stroke="#7c1627" stroke-width="3.5"/>`;
        }
        if (comp === 'AND' || comp === 'NAND') {
          return `<path d="M ${gx + 82} 68 L ${gx + 128} 68 A 42 42 0 0 1 ${gx + 128} 152 L ${gx + 82} 152 Z" fill="#fff" stroke="#7c1627" stroke-width="3.5"/>`;
        }
        const extraXor = comp === 'XOR' || comp === 'XNOR'
          ? `<path d="M ${gx + 70} 68 Q ${gx + 92} 110 ${gx + 70} 152" fill="none" stroke="#7c1627" stroke-width="3.5"/>`
          : '';
        return `${extraXor}<path d="M ${gx + 80} 68 Q ${gx + 102} 110 ${gx + 80} 152 Q ${gx + 144} 150 ${gx + 174} 110 Q ${gx + 144} 70 ${gx + 80} 68 Z" fill="#fff" stroke="#7c1627" stroke-width="3.5"/>`;
      })();
      const bubbleX = comp === 'NOT' ? gx + 170 : gx + 181;
      const outStart = hasBubble ? bubbleX + 8 : comp === 'AND' ? gx + 170 : gx + 174;
      const bubble = hasBubble ? `<circle cx="${bubbleX}" cy="110" r="7.5" fill="#fff" stroke="#7c1627" stroke-width="3"/>` : '';
      return `
        <rect x="${gx}" y="38" width="268" height="154" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
        ${isNot ? wire(gx + 34, 110, gx + 82, 110, a) : `${wire(gx + 34, 89, gx + 86, 89, a)}${wire(gx + 34, 131, gx + 86, 131, b)}`}
        ${wire(outStart, 110, gx + 230, 110, y)}
        ${gateBody}${bubble}
        ${isNot ? `${dot(gx + 34, 110, a)}${lbl(gx + 18, 114, `A=${a ? 1 : 0}`, 'middle', wireColor(a), 10)}` : `${dot(gx + 34, 89, a)}${dot(gx + 34, 131, b)}${lbl(gx + 17, 93, `A=${a ? 1 : 0}`, 'middle', wireColor(a), 9.5)}${lbl(gx + 17, 135, `B=${b ? 1 : 0}`, 'middle', wireColor(b), 9.5)}`}
        ${dot(gx + 230, 110, y)}${lbl(gx + 250, 114, `Y=${y ? 1 : 0}`, 'middle', wireColor(y), 10)}
        <text x="${gx + 134}" y="186" text-anchor="middle" font-size="9.5" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#475569">IEEE Logic Symbol</text>
      `;
    };

    if (viewMode === 'circuit') {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
        ${bg}
        ${lbl(w / 2, 24, `${comp} GATE ELECTRICAL CIRCUIT — ${formula}`, 'middle', '#7c1627', 12.5)}
        ${buildElectricalGateCircuit(comp, a, b, y, 16, w - 32)}
      </svg>`;
    }

    if (viewMode === 'gate') {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
        ${bg}
        ${lbl(w / 2, 24, `${comp} GATE — ${formula}`, 'middle', '#7c1627', 13)}
        ${drawGateSymbol(76)}
      </svg>`;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      ${bg}
      ${lbl(w / 2, 24, `${comp} GATE — ${formula}   (Symbol + Electrical Circuit)`, 'middle', '#7c1627', 12.5)}
      ${drawGateSymbol(12)}
      ${buildElectricalGateCircuit(comp, a, b, y, 290, 318)}
    </svg>`;
  }

  // Half Adder internal XOR + AND circuit
  if (comp === 'HALF_ADDER') {
    const a = !!inputs.A;
    const b = !!inputs.B;
    const s = !!outputs.S;
    const c = !!outputs.C;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      ${bg}
      ${lbl(210, 24, 'HALF ADDER CIRCUIT (XOR + AND)', 'middle', '#7c1627', 13)}
      ${wire(50, 62, 172, 62, a)}${wire(105, 62, 105, 136, a)}${wire(105, 136, 172, 136, a)}
      ${wire(50, 88, 172, 88, b)}${wire(125, 88, 125, 162, b)}${wire(125, 162, 172, 162, b)}
      ${wire(260, 75, 355, 75, s)}${wire(254, 149, 355, 149, c)}
      <path d="M 164 48 Q 180 75 164 102" fill="none" stroke="#1d4ed8" stroke-width="3"/>
      <path d="M 172 48 Q 188 75 172 102 Q 232 100 260 75 Q 232 50 172 48 Z" fill="#fff" stroke="#1d4ed8" stroke-width="3"/>
      <text x="208" y="79" text-anchor="middle" font-size="11" font-weight="700" fill="#1d4ed8">XOR</text>
      <path d="M 172 124 L 218 124 A 25 25 0 0 1 218 174 L 172 174 Z" fill="#fff" stroke="#7c1627" stroke-width="3"/>
      <text x="205" y="153" text-anchor="middle" font-size="11" font-weight="700" fill="#7c1627">AND</text>
      ${dot(50, 62, a)}${dot(50, 88, b)}${dot(355, 75, s)}${dot(355, 149, c)}
      ${lbl(28, 66, `A=${a ? 1 : 0}`, 'middle', wireColor(a))}${lbl(28, 92, `B=${b ? 1 : 0}`, 'middle', wireColor(b))}
      ${lbl(385, 79, `S=${s ? 1 : 0}`, 'middle', wireColor(s))}${lbl(385, 153, `C=${c ? 1 : 0}`, 'middle', wireColor(c))}
    </svg>`;
  }

  // Full Adder internal circuit (2 XOR + 2 AND + 1 OR)
  if (comp === 'FULL_ADDER') {
    const a = !!inputs.A;
    const b = !!inputs.B;
    const cin = !!inputs.Cin;
    const xor1 = a !== b;
    const and1 = a && b;
    const and2 = xor1 && cin;
    const s = !!outputs.S;
    const cout = !!outputs.Cout;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      ${bg}
      ${lbl(210, 22, 'FULL ADDER CIRCUIT (2 XOR + 2 AND + 1 OR)', 'middle', '#7c1627', 12)}
      ${wire(36, 56, 108, 56, a)}${wire(66, 56, 66, 152, a)}${wire(66, 152, 178, 152, a)}
      ${wire(36, 78, 108, 78, b)}${wire(80, 78, 80, 170, b)}${wire(80, 170, 178, 170, b)}
      ${wire(36, 114, 150, 114, cin)}${wire(150, 114, 150, 72, cin)}${wire(150, 72, 210, 72, cin)}
      ${wire(150, 114, 178, 114, cin)}
      ${wire(156, 67, 170, 67, xor1)}${wire(170, 67, 170, 56, xor1)}${wire(170, 56, 210, 56, xor1)}
      ${wire(170, 67, 170, 100, xor1)}${wire(170, 100, 178, 100, xor1)}
      ${wire(262, 64, 368, 64, s)}
      ${wire(224, 107, 272, 107, and2)}${wire(272, 107, 272, 132, and2)}${wire(272, 132, 294, 132, and2)}
      ${wire(224, 161, 272, 161, and1)}${wire(272, 161, 272, 150, and1)}${wire(272, 150, 294, 150, and1)}
      ${wire(344, 141, 368, 141, cout)}
      <path d="M 102 44 Q 112 67 102 90" fill="none" stroke="#1d4ed8" stroke-width="2.5"/>
      <path d="M 108 44 Q 118 67 108 90 Q 144 88 158 67 Q 144 46 108 44 Z" fill="#fff" stroke="#1d4ed8" stroke-width="2.5"/>
      <path d="M 204 42 Q 214 64 204 86" fill="none" stroke="#1d4ed8" stroke-width="2.5"/>
      <path d="M 210 42 Q 220 64 210 86 Q 248 84 264 64 Q 248 44 210 42 Z" fill="#fff" stroke="#1d4ed8" stroke-width="2.5"/>
      <path d="M 178 92 L 204 92 A 15 15 0 0 1 204 122 L 178 122 Z" fill="#fff" stroke="#7c1627" stroke-width="2.5"/>
      <path d="M 178 144 L 204 144 A 15 15 0 0 1 204 174 L 178 174 Z" fill="#fff" stroke="#7c1627" stroke-width="2.5"/>
      <path d="M 290 122 Q 300 141 290 160 Q 328 158 346 141 Q 328 124 290 122 Z" fill="#fff" stroke="#0f766e" stroke-width="2.5"/>
      <text x="131" y="70" text-anchor="middle" font-size="8" font-weight="700" fill="#1d4ed8">XOR</text>
      <text x="234" y="67" text-anchor="middle" font-size="8" font-weight="700" fill="#1d4ed8">XOR</text>
      <text x="197" y="110" text-anchor="middle" font-size="8" font-weight="700" fill="#7c1627">AND</text>
      <text x="197" y="162" text-anchor="middle" font-size="8" font-weight="700" fill="#7c1627">AND</text>
      <text x="316" y="144" text-anchor="middle" font-size="8" font-weight="700" fill="#0f766e">OR</text>
      ${dot(36, 56, a)}${dot(36, 78, b)}${dot(36, 114, cin)}${dot(368, 64, s)}${dot(368, 141, cout)}
      ${lbl(20, 60, `A=${a ? 1 : 0}`, 'middle', wireColor(a), 9)}${lbl(20, 82, `B=${b ? 1 : 0}`, 'middle', wireColor(b), 9)}${lbl(20, 118, `Ci=${cin ? 1 : 0}`, 'middle', wireColor(cin), 8.5)}
      ${lbl(394, 68, `S=${s ? 1 : 0}`, 'middle', wireColor(s), 10)}${lbl(394, 145, `Co=${cout ? 1 : 0}`, 'middle', wireColor(cout), 9.5)}
    </svg>`;
  }

  // 4:2 Encoder internal circuit (2 OR gates: Y1 = D2 + D3, Y0 = D1 + D3)
  if (comp === 'ENCODER_4_2') {
    const d0 = !!inputs.D0;
    const d1 = !!inputs.D1;
    const d2 = !!inputs.D2;
    const d3 = !!inputs.D3;
    const y1 = !!outputs.Y1;
    const y0 = !!outputs.Y0;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      ${bg}
      ${lbl(210, 22, '4:2 ENCODER CIRCUIT (Y1=D2+D3, Y0=D1+D3)', 'middle', '#7c1627', 12)}
      ${wire(52, 56, 110, 56, d0)}
      ${wire(52, 92, 145, 92, d1)}${wire(145, 92, 145, 142, d1)}${wire(145, 142, 210, 142, d1)}
      ${wire(52, 128, 125, 128, d2)}${wire(125, 128, 125, 72, d2)}${wire(125, 72, 210, 72, d2)}
      ${wire(52, 164, 165, 164, d3)}${wire(165, 164, 165, 94, d3)}${wire(165, 94, 210, 94, d3)}${wire(165, 164, 210, 164, d3)}
      ${wire(280, 83, 355, 83, y1)}${wire(280, 153, 355, 153, y0)}
      <path d="M 204 58 Q 218 83 204 108 Q 258 106 282 83 Q 258 60 204 58 Z" fill="#fff" stroke="#7c1627" stroke-width="3"/>
      <path d="M 204 128 Q 218 153 204 178 Q 258 176 282 153 Q 258 130 204 128 Z" fill="#fff" stroke="#7c1627" stroke-width="3"/>
      ${lbl(238, 87, 'OR', 'middle', '#7c1627', 11)}${lbl(238, 157, 'OR', 'middle', '#7c1627', 11)}
      ${dot(52, 56, d0)}${dot(52, 92, d1)}${dot(52, 128, d2)}${dot(52, 164, d3)}
      ${dot(355, 83, y1)}${dot(355, 153, y0)}
      ${lbl(28, 60, `D0=${d0 ? 1 : 0}`, 'middle', wireColor(d0), 9.5)}${lbl(28, 96, `D1=${d1 ? 1 : 0}`, 'middle', wireColor(d1), 9.5)}
      ${lbl(28, 132, `D2=${d2 ? 1 : 0}`, 'middle', wireColor(d2), 9.5)}${lbl(28, 168, `D3=${d3 ? 1 : 0}`, 'middle', wireColor(d3), 9.5)}
      ${lbl(386, 87, `Y1=${y1 ? 1 : 0}`, 'middle', wireColor(y1), 10)}${lbl(386, 157, `Y0=${y0 ? 1 : 0}`, 'middle', wireColor(y0), 10)}
      ${lbl(112, 69, 'unused', 'start', '#94a3b8', 8.5)}
    </svg>`;
  }

  // 2:4 Decoder internal circuit (2 NOT + 4 AND gates)
  if (comp === 'DECODER_2_4') {
    const a = !!inputs.A;
    const b = !!inputs.B;
    const y0 = !!outputs.Y0;
    const y1 = !!outputs.Y1;
    const y2 = !!outputs.Y2;
    const y3 = !!outputs.Y3;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      ${bg}
      ${lbl(210, 20, "2:4 DECODER CIRCUIT (2 NOT + 4 AND)", 'middle', '#7c1627', 12)}
      ${wire(62, 42, 62, 186, a)}${wire(94, 62, 94, 186, !a)}
      ${wire(126, 42, 126, 186, b)}${wire(158, 62, 158, 186, !b)}
      <polygon points="72,48 72,64 88,56" fill="#fff" stroke="#7c1627" stroke-width="2"/><circle cx="91" cy="56" r="3" fill="#fff" stroke="#7c1627" stroke-width="1.8"/>
      <polygon points="136,48 136,64 152,56" fill="#fff" stroke="#7c1627" stroke-width="2"/><circle cx="155" cy="56" r="3" fill="#fff" stroke="#7c1627" stroke-width="1.8"/>
      ${wire(62, 56, 72, 56, a)}${wire(126, 56, 136, 56, b)}
      ${[['Y0', 76, !a, !b, 94, 158, y0, "A'B'"], ['Y1', 112, !a, b, 94, 126, y1, "A'B"], ['Y2', 148, a, !b, 62, 158, y2, "AB'"], ['Y3', 184, a, b, 62, 126, y3, 'AB']].map(
        ([name, cy, v1, v2, x1, x2, out, expr]) => {
          const yC = cy as number;
          return `${wire(x1 as number, yC - 6, 226, yC - 6, v1 as boolean)}${wire(x2 as number, yC + 6, 226, yC + 6, v2 as boolean)}
          <path d="M 226 ${yC - 13} L 254 ${yC - 13} A 13 13 0 0 1 254 ${yC + 13} L 226 ${yC + 13} Z" fill="#fff" stroke="#7c1627" stroke-width="2.2"/>
          <text x="244" y="${yC + 3}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#7c1627">${expr}</text>
          ${wire(267, yC, 342, yC, out as boolean)}${dot(342, yC, out as boolean)}${lbl(376, yC + 4, `${name}=${out ? 1 : 0}`, 'middle', wireColor(out as boolean), 10)}`;
        }
      ).join('')}
      ${lbl(62, 36, `A=${a ? 1 : 0}`, 'middle', wireColor(a), 9.5)}${lbl(94, 42, "A'", 'middle', wireColor(!a), 8.5)}
      ${lbl(126, 36, `B=${b ? 1 : 0}`, 'middle', wireColor(b), 9.5)}${lbl(158, 42, "B'", 'middle', wireColor(!b), 8.5)}
    </svg>`;
  }

  // 2:1 MUX internal circuit (NOT + 2 AND + 1 OR)
  if (comp === 'MUX_2_1') {
    const i0 = !!inputs.I0;
    const i1 = !!inputs.I1;
    const s = !!inputs.S;
    const a0 = i0 && !s;
    const a1 = i1 && s;
    const y = !!outputs.Y;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      ${bg}
      ${lbl(210, 22, "2:1 MUX CIRCUIT (Y = S'·I0 + S·I1)", 'middle', '#7c1627', 12)}
      ${wire(48, 62, 166, 62, i0)}${wire(48, 128, 166, 128, i1)}
      ${wire(48, 174, 88, 174, s)}${wire(120, 174, 140, 174, !s)}${wire(140, 174, 140, 84, !s)}${wire(140, 84, 166, 84, !s)}
      ${wire(72, 174, 72, 150, s)}${wire(72, 150, 166, 150, s)}
      <polygon points="88,162 88,186 112,174" fill="#fff" stroke="#7c1627" stroke-width="2.5"/><circle cx="116" cy="174" r="4" fill="#fff" stroke="#7c1627" stroke-width="2"/>
      <path d="M 166 50 L 198 50 A 23 23 0 0 1 198 96 L 166 96 Z" fill="#fff" stroke="#7c1627" stroke-width="2.8"/>
      <path d="M 166 116 L 198 116 A 23 23 0 0 1 198 162 L 166 162 Z" fill="#fff" stroke="#7c1627" stroke-width="2.8"/>
      ${lbl(190, 77, 'AND', 'middle', '#7c1627', 9.5)}${lbl(190, 143, 'AND', 'middle', '#7c1627', 9.5)}
      ${wire(221, 73, 252, 73, a0)}${wire(252, 73, 252, 95, a0)}${wire(252, 95, 274, 95, a0)}
      ${wire(221, 139, 252, 139, a1)}${wire(252, 139, 252, 117, a1)}${wire(252, 117, 274, 117, a1)}
      <path d="M 268 82 Q 280 106 268 130 Q 318 128 338 106 Q 318 84 268 82 Z" fill="#fff" stroke="#0f766e" stroke-width="2.8"/>
      ${lbl(298, 110, 'OR', 'middle', '#0f766e', 10)}
      ${wire(338, 106, 366, 106, y)}${dot(366, 106, y)}
      ${dot(48, 62, i0)}${dot(48, 128, i1)}${dot(48, 174, s)}
      ${lbl(26, 66, `I0=${i0 ? 1 : 0}`, 'middle', wireColor(i0), 9.5)}${lbl(26, 132, `I1=${i1 ? 1 : 0}`, 'middle', wireColor(i1), 9.5)}
      ${lbl(26, 178, `S=${s ? 1 : 0}`, 'middle', wireColor(s), 9.5)}${lbl(392, 110, `Y=${y ? 1 : 0}`, 'middle', wireColor(y), 10)}
    </svg>`;
  }

  // 1:2 DEMUX internal circuit (NOT + 2 AND)
  if (comp === 'DEMUX_1_2') {
    const inp = !!inputs.I;
    const s = !!inputs.S;
    const y0 = !!outputs.Y0;
    const y1 = !!outputs.Y1;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      ${bg}
      ${lbl(210, 22, "1:2 DEMUX CIRCUIT (Y0=S'·I, Y1=S·I)", 'middle', '#7c1627', 12)}
      ${wire(52, 68, 200, 68, inp)}${wire(100, 68, 100, 140, inp)}${wire(100, 140, 200, 140, inp)}
      ${wire(52, 162, 132, 162, s)}${wire(132, 162, 200, 162, s)}
      ${wire(76, 162, 76, 94, s)}${wire(76, 94, 120, 94, s)}${wire(154, 94, 200, 94, !s)}
      <polygon points="120,82 120,106 144,94" fill="#fff" stroke="#7c1627" stroke-width="2.5"/><circle cx="149" cy="94" r="4" fill="#fff" stroke="#7c1627" stroke-width="2"/>
      <path d="M 200 56 L 238 56 A 25 25 0 0 1 238 106 L 200 106 Z" fill="#fff" stroke="#7c1627" stroke-width="3"/>
      <path d="M 200 128 L 238 128 A 25 25 0 0 1 238 178 L 200 178 Z" fill="#fff" stroke="#7c1627" stroke-width="3"/>
      ${lbl(226, 85, 'AND', 'middle', '#7c1627', 10)}${lbl(226, 157, 'AND', 'middle', '#7c1627', 10)}
      ${wire(263, 81, 352, 81, y0)}${wire(263, 153, 352, 153, y1)}
      ${dot(52, 68, inp)}${dot(52, 162, s)}${dot(352, 81, y0)}${dot(352, 153, y1)}
      ${lbl(28, 72, `I=${inp ? 1 : 0}`, 'middle', wireColor(inp), 10)}${lbl(28, 166, `S=${s ? 1 : 0}`, 'middle', wireColor(s), 10)}
      ${lbl(384, 85, `Y0=${y0 ? 1 : 0}`, 'middle', wireColor(y0), 10)}${lbl(384, 157, `Y1=${y1 ? 1 : 0}`, 'middle', wireColor(y1), 10)}
    </svg>`;
  }

  // Generic Block / Clocked Flip-Flop Diagram (SR/JK/D/T FF & Custom Expression)
  const spec = LOGIC_COMPONENTS.find((c) => c.id === comp);
  const isFF = Boolean(spec?.id.includes('FF'));
  const inNames = comp === 'CUSTOM' ? evaluateBooleanExpr(customExpr, {}).vars.slice(0, 4) : (spec?.inputs || ['A', 'B']);
  const outNames = comp === 'CUSTOM' ? ['Y'] : (spec?.outputs || ['Y']);
  const title = comp === 'CUSTOM' ? `Y = ${customExpr}` : (spec?.name || comp);

  const inLines = inNames
    .map((n, i) => {
      const yy = 66 + ((i + 0.5) / Math.max(1, inNames.length)) * 102;
      const val = inputs[n];
      const clkTri = n === 'CLK' ? `<polygon points="142,${yy - 8} 156,${yy} 142,${yy + 8}" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>` : '';
      return `${wire(65, yy, 142, yy, n === 'CLK' ? true : val)}${dot(65, yy, n === 'CLK' ? true : val)}${clkTri}${lbl(35, yy + 4, n === 'CLK' ? '↑CLK' : `${n}=${val ? 1 : 0}`, 'middle', n === 'CLK' ? '#d97706' : wireColor(val), 10.5)}`;
    })
    .join('');

  const outLines = outNames
    .map((n, i) => {
      const yy = 66 + ((i + 0.5) / Math.max(1, outNames.length)) * 102;
      const val = outputs[n];
      const disp = val === '?' ? '?' : val ? '1' : '0';
      const invBubble = n === "Q'" ? `<circle cx="283" cy="${yy}" r="5" fill="#fff" stroke="#7c1627" stroke-width="2"/>` : '';
      return `${wire(n === "Q'" ? 288 : 278, yy, 355, yy, val)}${invBubble}${dot(355, yy, val)}${lbl(386, yy + 4, `${n}=${disp}`, 'middle', wireColor(val), 11)}`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    ${bg}
    ${lbl(210, 25, title.slice(0, 34), 'middle', '#7c1627', 13)}
    ${inLines}
    ${outLines}
    <rect x="142" y="54" width="136" height="124" rx="10" fill="#ffffff" stroke="#7c1627" stroke-width="3"/>
    <rect x="142" y="54" width="136" height="28" rx="8" fill="#fcf3f5"/>
    ${lbl(210, 72, spec?.category.toUpperCase() || 'LOGIC', 'middle', '#7c1627', 10)}
    ${lbl(210, 118, comp.replace(/_/g, ' '), 'middle', '#14213d', 14)}
    ${lbl(210, 146, isFF ? '↑ Clock Edge FF' : 'Boolean Logic', 'middle', '#64748b', 10)}
    ${lbl(210, 196, (spec?.formula || customExpr).slice(0, 44), 'middle', '#334155', 10)}
  </svg>`;
}

export function buildTruthTableSvg(
  title: string,
  headers: string[],
  rows: string[][]
): string {
  const colW = Math.max(46, Math.floor(340 / headers.length));
  const w = Math.max(260, headers.length * colW + 24);
  const rowH = 26;
  const h = 58 + (rows.length + 1) * rowH;
  const escHdr = (s: string) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const headCells = headers
    .map(
      (hd, i) =>
        `<text x="${12 + i * colW + colW / 2}" y="58" text-anchor="middle" font-size="11" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">${escHdr(hd)}</text>`
    )
    .join('');
  const bodyRows = rows
    .map((r, ri) => {
      const y = 40 + (ri + 1) * rowH;
      const bg = ri % 2 === 0 ? '#ffffff' : '#f8fafc';
      const cells = r
        .map(
          (val, ci) =>
            `<text x="${12 + ci * colW + colW / 2}" y="${y + 18}" text-anchor="middle" font-size="11" font-family="IBM Plex Mono,monospace" font-weight="${val === '1' ? '700' : '500'}" fill="${val === '1' ? '#15803d' : val === '?' ? '#dc2626' : '#334155'}">${val}</text>`
        )
        .join('');
      return `<rect x="12" y="${y}" width="${w - 24}" height="${rowH}" fill="${bg}" stroke="#e2e8f0"/>${cells}`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
    <text x="${w / 2}" y="26" text-anchor="middle" font-size="13" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#14213d">${title} Truth Table</text>
    <rect x="12" y="40" width="${w - 24}" height="${rowH}" fill="#fcf3f5" stroke="#e2e8f0"/>
    ${headCells}
    ${bodyRows}
  </svg>`;
}

export function computeTwosComplement(decimalVal: number, bits: 4 | 8 | 16) {
  const mask = (1 << bits) - 1;
  const maxSigned = (1 << (bits - 1)) - 1;
  const minSigned = -(1 << (bits - 1));
  const clamped = Number.isFinite(decimalVal)
    ? Math.max(minSigned, Math.min(maxSigned, Math.trunc(decimalVal)))
    : 0;
  const absBin = Math.abs(clamped).toString(2).padStart(bits, '0');
  const ones = absBin.split('').map((b) => (b === '0' ? '1' : '0')).join('');
  const twosVal = clamped < 0 ? ((-clamped) ^ mask) + 1 : clamped;
  const twos = (twosVal & mask).toString(2).padStart(bits, '0');
  return {
    clamped,
    outOfRange: decimalVal < minSigned || decimalVal > maxSigned,
    absBin,
    ones,
    twos,
    hex: (twosVal & mask).toString(16).toUpperCase().padStart(bits / 4, '0'),
  };
}

export function computeBinaryArithmetic(binA: string, binB: string, op: 'add' | 'sub') {
  const cleanA = binA.replace(/[^01]/g, '') || '0';
  const cleanB = binB.replace(/[^01]/g, '') || '0';
  const a = parseInt(cleanA, 2);
  const b = parseInt(cleanB, 2);
  const res = op === 'add' ? a + b : a - b;
  const pad = Math.max(cleanA.length, cleanB.length, Math.abs(res).toString(2).length);
  const carries: string[] = [];
  if (op === 'add') {
    let carry = 0;
    const pA = cleanA.padStart(pad, '0');
    const pB = cleanB.padStart(pad, '0');
    for (let i = pad - 1; i >= 0; i--) {
      const sum = Number(pA[i]) + Number(pB[i]) + carry;
      carry = sum >= 2 ? 1 : 0;
      carries.unshift(String(carry));
    }
  }
  return {
    cleanA: cleanA.padStart(pad, '0'),
    cleanB: cleanB.padStart(pad, '0'),
    carryRow: carries.join(''),
    resultBin: (res < 0 ? '-' : '') + Math.abs(res).toString(2).padStart(pad, '0'),
    decA: a,
    decB: b,
    decRes: res,
  };
}
