import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORY_META, ChemicalElement, ELEMENTS } from '../../data/elements';
import { svgToDataUrl } from '../../lib/inkEngine';

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

function toSup(n: number): string {
  return String(n)
    .split('')
    .map((ch) => SUPERSCRIPT_DIGITS[ch] || ch)
    .join('');
}

interface SubshellTerm {
  n: number;
  l: 's' | 'p' | 'd' | 'f';
  e: number;
}

const AUFBAU_ORDER: Array<{ n: number; l: 's' | 'p' | 'd' | 'f'; cap: number }> = [
  { n: 1, l: 's', cap: 2 },
  { n: 2, l: 's', cap: 2 },
  { n: 2, l: 'p', cap: 6 },
  { n: 3, l: 's', cap: 2 },
  { n: 3, l: 'p', cap: 6 },
  { n: 4, l: 's', cap: 2 },
  { n: 3, l: 'd', cap: 10 },
  { n: 4, l: 'p', cap: 6 },
  { n: 5, l: 's', cap: 2 },
  { n: 4, l: 'd', cap: 10 },
  { n: 5, l: 'p', cap: 6 },
  { n: 6, l: 's', cap: 2 },
  { n: 4, l: 'f', cap: 14 },
  { n: 5, l: 'd', cap: 10 },
  { n: 6, l: 'p', cap: 6 },
  { n: 7, l: 's', cap: 2 },
  { n: 5, l: 'f', cap: 14 },
  { n: 6, l: 'd', cap: 10 },
  { n: 7, l: 'p', cap: 6 },
];

const ORBITAL_BOX_COUNT: Record<'s' | 'p' | 'd' | 'f', number> = {
  s: 1,
  p: 3,
  d: 5,
  f: 7,
};

const L_RANK: Record<'s' | 'p' | 'd' | 'f', number> = { s: 0, p: 1, d: 2, f: 3 };

// Ground-state Aufbau exceptions expressed as exact overrides for valence subshells
const CONFIG_EXCEPTIONS: Record<number, Record<string, number>> = {
  24: { '3d': 5, '4s': 1 }, // Cr
  29: { '3d': 10, '4s': 1 }, // Cu
  41: { '4d': 4, '5s': 1 }, // Nb
  42: { '4d': 5, '5s': 1 }, // Mo
  44: { '4d': 7, '5s': 1 }, // Ru
  45: { '4d': 8, '5s': 1 }, // Rh
  46: { '4d': 10, '5s': 0 }, // Pd
  47: { '4d': 10, '5s': 1 }, // Ag
  57: { '4f': 0, '5d': 1, '6s': 2 }, // La
  58: { '4f': 1, '5d': 1, '6s': 2 }, // Ce
  64: { '4f': 7, '5d': 1, '6s': 2 }, // Gd
  78: { '4f': 14, '5d': 9, '6s': 1 }, // Pt
  79: { '4f': 14, '5d': 10, '6s': 1 }, // Au
  89: { '5f': 0, '6d': 1, '7s': 2 }, // Ac
  90: { '5f': 0, '6d': 2, '7s': 2 }, // Th
  91: { '5f': 2, '6d': 1, '7s': 2 }, // Pa
  92: { '5f': 3, '6d': 1, '7s': 2 }, // U
  93: { '5f': 4, '6d': 1, '7s': 2 }, // Np
  96: { '5f': 7, '6d': 1, '7s': 2 }, // Cm
  103: { '5f': 14, '6d': 0, '7s': 2, '7p': 1 }, // Lr
};

const NOBLE_CORES: Array<{ z: number; sym: string }> = [
  { z: 86, sym: 'Rn' },
  { z: 54, sym: 'Xe' },
  { z: 36, sym: 'Kr' },
  { z: 18, sym: 'Ar' },
  { z: 10, sym: 'Ne' },
  { z: 2, sym: 'He' },
];

interface ElectronConfigResult {
  terms: SubshellTerm[];
  aufbauText: string;
  sortedText: string;
  nobleShorthand: string;
  shells: number[];
  period: number;
  block: 's' | 'p' | 'd' | 'f';
  valence: number;
  isException: boolean;
  tailTerms: SubshellTerm[];
}

function getElectronConfig(z: number): ElectronConfigResult {
  let rem = Math.max(1, Math.min(118, z));
  const map = new Map<string, SubshellTerm>();

  for (const s of AUFBAU_ORDER) {
    if (rem <= 0) break;
    const take = Math.min(rem, s.cap);
    map.set(`${s.n}${s.l}`, { n: s.n, l: s.l, e: take });
    rem -= take;
  }

  const isException = Boolean(CONFIG_EXCEPTIONS[z]);
  if (isException) {
    for (const [k, count] of Object.entries(CONFIG_EXCEPTIONS[z])) {
      const n = Number(k[0]);
      const l = k[1] as 's' | 'p' | 'd' | 'f';
      if (count <= 0) {
        map.delete(k);
      } else {
        map.set(k, { n, l, e: count });
      }
    }
  }

  const aufbauTerms: SubshellTerm[] = [];
  for (const s of AUFBAU_ORDER) {
    const t = map.get(`${s.n}${s.l}`);
    if (t && t.e > 0) aufbauTerms.push(t);
  }

  const sortedTerms = [...aufbauTerms].sort((a, b) => a.n - b.n || L_RANK[a.l] - L_RANK[b.l]);
  const format = (arr: SubshellTerm[]) => arr.map((t) => `${t.n}${t.l}${toSup(t.e)}`).join(' ');

  // Shell counts
  const maxN = Math.max(...sortedTerms.map((t) => t.n));
  const shells = Array.from({ length: maxN }, (_, i) => {
    const n = i + 1;
    return sortedTerms.filter((t) => t.n === n).reduce((acc, t) => acc + t.e, 0);
  });

  // Noble gas core shorthand
  const core = NOBLE_CORES.find((c) => z > c.z);
  let nobleShorthand = format(sortedTerms);
  let tailTerms = sortedTerms;
  if (core) {
    const coreRes = getElectronConfig(core.z);
    const coreMap = new Map(coreRes.terms.map((t) => [`${t.n}${t.l}`, t.e]));
    tailTerms = sortedTerms.filter((t) => (coreMap.get(`${t.n}${t.l}`) || 0) < t.e);
    nobleShorthand = `[${core.sym}] ${format(tailTerms)}`;
  }

  const lastAufbau = aufbauTerms[aufbauTerms.length - 1];
  const block: 's' | 'p' | 'd' | 'f' = lastAufbau ? lastAufbau.l : 's';
  const valence = shells[shells.length - 1] || 0;

  return {
    terms: sortedTerms,
    aufbauText: format(aufbauTerms),
    sortedText: format(sortedTerms),
    nobleShorthand,
    shells,
    period: maxN,
    block,
    valence,
    isException,
    tailTerms: tailTerms.slice(-4),
  };
}

function getOrbitalSpins(boxes: number, electrons: number): Array<{ up: boolean; down: boolean }> {
  const arr = Array.from({ length: boxes }, () => ({ up: false, down: false }));
  let rem = electrons;
  for (let i = 0; i < boxes && rem > 0; i++) {
    arr[i].up = true;
    rem--;
  }
  for (let i = 0; i < boxes && rem > 0; i++) {
    arr[i].down = true;
    rem--;
  }
  return arr;
}

function buildElectronConfigSvg(el: ChemicalElement, cfg: ElectronConfigResult): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const w = 520;
  const h = 225;
  const line1 = cfg.sortedText.length > 42 ? cfg.sortedText.slice(0, 42) : cfg.sortedText;
  const line2 = cfg.sortedText.length > 42 ? cfg.sortedText.slice(42) : '';

  // Render orbital boxes for valence/tail subshells
  let bx = 24;
  const by = 148;
  const boxSvgParts: string[] = [];
  for (const term of cfg.tailTerms.slice(-3)) {
    const count = ORBITAL_BOX_COUNT[term.l];
    const spins = getOrbitalSpins(count, term.e);
    const groupW = count * 22;
    if (bx + groupW > w - 24) break;
    spins.forEach((sp, i) => {
      const rx = bx + i * 22;
      boxSvgParts.push(
        `<rect x="${rx}" y="${by}" width="20" height="26" rx="3" fill="#ffffff" stroke="#7c1627" stroke-width="1.3"/>`
      );
      if (sp.up) {
        boxSvgParts.push(`<text x="${rx + 6.5}" y="${by + 18}" text-anchor="middle" font-size="13" font-weight="700" fill="#1d4ed8">↑</text>`);
      }
      if (sp.down) {
        boxSvgParts.push(`<text x="${rx + 13.5}" y="${by + 18}" text-anchor="middle" font-size="13" font-weight="700" fill="#dc2626">↓</text>`);
      }
    });
    boxSvgParts.push(
      `<text x="${bx + groupW / 2}" y="${by + 41}" text-anchor="middle" font-size="11" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#334155">${term.n}${term.l}${toSup(term.e)}</text>`
    );
    bx += groupW + 16;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="12" fill="#fcf3f5" stroke="#7c1627" stroke-width="2"/>
    <text x="24" y="30" font-size="15" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" fill="#7c1627">${esc(`${el.z}. ${el.sym} — ${el.name}`)}${cfg.isException ? ' (Exception)' : ''}</text>
    <text x="${w - 24}" y="30" text-anchor="end" font-size="11" font-family="IBM Plex Mono,monospace" font-weight="600" fill="#475569">Period ${cfg.period} · ${cfg.block}-block · Shells: ${cfg.shells.join(', ')}</text>
    <text x="24" y="62" font-size="10" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#64748b">FULL ELECTRON CONFIGURATION</text>
    <text x="24" y="84" font-size="15" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#0f172a">${esc(line1)}</text>
    ${line2 ? `<text x="24" y="103" font-size="15" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#0f172a">${esc(line2)}</text>` : ''}
    <text x="24" y="${line2 ? 127 : 112}" font-size="12.5" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">Short: ${esc(cfg.nobleShorthand)}</text>
    ${boxSvgParts.join('')}
  </svg>`;
}

interface ChemistryLabProps {
  panel: 'periodic' | 'lab' | 'equations';
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onInsertText: (text: string) => void;
  onClose: () => void;
}

function buildBohrSvg(el: ChemicalElement): string {
  const size = 240;
  const cx = 120;
  const cy = 120;
  const step = Math.min(20, 86 / Math.max(1, el.shells.length));
  const rings = el.shells
    .map((count, idx) => {
      const r = 26 + idx * step;
      const electrons = Array.from({ length: count }, (_, j) => {
        const a = (j / count) * Math.PI * 2 - Math.PI / 2;
        const ex = cx + r * Math.cos(a);
        const ey = cy + r * Math.sin(a);
        return `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.4" fill="#1d4ed8"/>`;
      }).join('');
      return `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="#94a3b8" stroke-width="1.2"/>${electrons}`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" rx="10" fill="#ffffff" stroke="#cbd5e1"/>
    ${rings}
    <circle cx="${cx}" cy="${cy}" r="18" fill="#7c1627"/>
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">${el.sym}</text>
    <text x="12" y="226" font-size="10" font-family="monospace" fill="#475569">Z=${el.z} · ${el.name} · [${el.shells.join(',')}]</text>
  </svg>`;
}

type ApparatusId =
  | 'beaker'
  | 'conical'
  | 'testtube'
  | 'cylinder'
  | 'burette'
  | 'funnel'
  | 'lamp'
  | 'thermometer'
  | 'tripod'
  | 'volumetric';

const APPARATUS: Array<{ id: ApparatusId; label: string }> = [
  { id: 'beaker', label: 'Beaker' },
  { id: 'conical', label: 'Conical Flask' },
  { id: 'testtube', label: 'Test Tube' },
  { id: 'cylinder', label: 'Measuring Cylinder' },
  { id: 'burette', label: 'Burette' },
  { id: 'funnel', label: 'Separatory Funnel' },
  { id: 'lamp', label: 'Alcohol Lamp' },
  { id: 'thermometer', label: 'Thermometer' },
  { id: 'tripod', label: 'Tripod Stand' },
  { id: 'volumetric', label: 'Volumetric Flask' },
];

function buildApparatusSvg(id: ApparatusId, level: number, liqColor: string): string {
  const fillH = Math.round((level / 100) * 110);
  const yTop = 155 - fillH;
  let body = '';

  switch (id) {
    case 'beaker':
      body = `<clipPath id="cp"><rect x="46" y="40" width="88" height="120" rx="6"/></clipPath>
        <rect x="46" y="${yTop}" width="88" height="${fillH + 10}" fill="${liqColor}" opacity="0.65" clip-path="url(#cp)"/>
        <path d="M 40 36 L 46 40 L 46 154 Q 46 162 54 162 L 126 162 Q 134 162 134 154 L 134 40 L 140 36" fill="none" stroke="#1e293b" stroke-width="3"/>
        <line x1="56" y1="65" x2="70" y2="65" stroke="#475569"/><line x1="56" y1="95" x2="70" y2="95" stroke="#475569"/><line x1="56" y1="125" x2="70" y2="125" stroke="#475569"/>`;
      break;
    case 'conical':
      body = `<clipPath id="cp"><polygon points="75,66 105,66 142,160 38,160"/></clipPath>
        <rect x="30" y="${yTop}" width="120" height="${fillH + 15}" fill="${liqColor}" opacity="0.65" clip-path="url(#cp)"/>
        <path d="M 70 28 L 76 32 L 76 68 L 36 158 Q 34 164 42 164 L 138 164 Q 146 164 144 158 L 104 68 L 104 32 L 110 28" fill="none" stroke="#1e293b" stroke-width="3"/>`;
      break;
    case 'testtube':
      body = `<clipPath id="cp"><path d="M 72 28 L 108 28 L 108 144 A 18 18 0 0 1 72 144 Z"/></clipPath>
        <rect x="65" y="${yTop}" width="50" height="${fillH + 20}" fill="${liqColor}" opacity="0.7" clip-path="url(#cp)"/>
        <path d="M 67 28 L 72 30 L 72 144 A 18 18 0 0 0 108 144 L 108 30 L 113 28" fill="none" stroke="#1e293b" stroke-width="3"/>`;
      break;
    case 'cylinder':
      body = `<clipPath id="cp"><rect x="70" y="25" width="40" height="132"/></clipPath>
        <rect x="70" y="${yTop}" width="40" height="${fillH + 10}" fill="${liqColor}" opacity="0.65" clip-path="url(#cp)"/>
        <rect x="70" y="25" width="40" height="132" fill="none" stroke="#1e293b" stroke-width="2.5"/>
        <line x1="50" y1="158" x2="130" y2="158" stroke="#1e293b" stroke-width="4"/>
        ${[45, 65, 85, 105, 125, 145].map((y) => `<line x1="70" y1="${y}" x2="84" y2="${y}" stroke="#334155"/>`).join('')}`;
      break;
    case 'burette':
      body = `<clipPath id="cp"><rect x="81" y="20" width="18" height="118"/></clipPath>
        <rect x="81" y="${Math.max(25, yTop - 22)}" width="18" height="140" fill="${liqColor}" opacity="0.65" clip-path="url(#cp)"/>
        <path d="M 81 18 L 81 138 L 90 156 L 99 138 L 99 18" fill="none" stroke="#1e293b" stroke-width="2.5"/>
        <line x1="74" y1="142" x2="108" y2="142" stroke="#7c1627" stroke-width="4"/>
        <line x1="90" y1="156" x2="90" y2="170" stroke="#1e293b" stroke-width="2"/>`;
      break;
    case 'funnel':
      body = `<path d="M 55 45 L 125 45 L 96 105 L 96 165 L 84 155 L 84 105 Z" fill="${liqColor}" fill-opacity="0.45" stroke="#1e293b" stroke-width="2.5"/>
        <line x1="74" y1="126" x2="106" y2="126" stroke="#7c1627" stroke-width="4"/>`;
      break;
    case 'lamp':
      body = `<path d="M 52 158 Q 52 105 90 105 Q 128 105 128 158 Z" fill="${liqColor}" fill-opacity="0.4" stroke="#1e293b" stroke-width="3"/>
        <rect x="80" y="88" width="20" height="18" fill="#cbd5e1" stroke="#1e293b" stroke-width="2"/>
        <path d="M 90 88 Q 74 68 90 42 Q 106 68 90 88 Z" fill="#f59e0b" stroke="#c92a2a" stroke-width="1.5"/>`;
      break;
    case 'thermometer':
      body = `<rect x="82" y="22" width="16" height="122" rx="8" fill="#f8fafc" stroke="#1e293b" stroke-width="2.5"/>
        <circle cx="90" cy="148" r="14" fill="#c92a2a" stroke="#1e293b" stroke-width="2"/>
        <rect x="87" y="${Math.max(30, 145 - Math.round((level / 100) * 112))}" width="6" height="120" fill="#c92a2a"/>`;
      break;
    case 'tripod':
      body = `<line x1="42" y1="68" x2="138" y2="68" stroke="#1e293b" stroke-width="5"/>
        <line x1="56" y1="68" x2="36" y2="164" stroke="#1e293b" stroke-width="4"/>
        <line x1="124" y1="68" x2="144" y2="164" stroke="#1e293b" stroke-width="4"/>
        <line x1="90" y1="68" x2="90" y2="164" stroke="#1e293b" stroke-width="3" stroke-dasharray="6 3"/>`;
      break;
    case 'volumetric':
      body = `<clipPath id="cp"><circle cx="90" cy="128" r="36"/></clipPath>
        <rect x="50" y="${Math.max(92, yTop)}" width="80" height="80" fill="${liqColor}" opacity="0.65" clip-path="url(#cp)"/>
        <rect x="82" y="26" width="16" height="68" fill="none" stroke="#1e293b" stroke-width="2.5"/>
        <line x1="74" y1="58" x2="106" y2="58" stroke="#7c1627" stroke-width="1.5"/>
        <circle cx="90" cy="128" r="36" fill="none" stroke="#1e293b" stroke-width="2.5"/>`;
      break;
  }

  const label = APPARATUS.find((a) => a.id === id)?.label || '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="190" viewBox="0 0 180 190">
    <rect width="180" height="190" rx="8" fill="#ffffff" stroke="#e2e8f0"/>
    ${body}
    <text x="90" y="180" text-anchor="middle" font-size="11" font-family="Plus Jakarta Sans, sans-serif" font-weight="600" fill="#334155">${label}</text>
  </svg>`;
}

const CHEM_EQUATIONS = [
  '2H₂(g) + O₂(g) → 2H₂O(l)',
  'CH₄(g) + 2O₂(g) → CO₂(g) + 2H₂O(g)',
  'N₂(g) + 3H₂(g) ⇌ 2NH₃(g)   (ΔH = −92 kJ/mol)',
  'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)',
  'CaCO₃(s) —Δ→ CaO(s) + CO₂(g)',
  '6CO₂ + 6H₂O —light→ C₆H₁₂O₆ + 6O₂',
  '2Na(s) + Cl₂(g) → 2NaCl(s)',
  'Zn(s) + H₂SO₄(aq) → ZnSO₄(aq) + H₂(g)',
  'AgNO₃(aq) + NaCl(aq) → AgCl↓ + NaNO₃(aq)',
  'pH = −log₁₀[H⁺]   |   pH + pOH = 14',
  'PV = nRT   |   C₁V₁ = C₂V₂',
];

function parseAtomicMass(raw: string | number): number {
  const n = parseFloat(String(raw).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function computeMolarMass(formula: string): { total: number; breakdown: string } | null {
  const clean = formula.replace(/\s+/g, '');
  if (!clean) return null;
  const massMap = new Map(ELEMENTS.map((e) => [e.sym, parseAtomicMass(e.mass)]));
  // Expand single-level parentheses like Ca(OH)2
  const expanded = clean.replace(/\(([A-Za-z0-9]+)\)(\d*)/g, (_m, inner: string, mult: string) => {
    const k = Number(mult || 1);
    return inner.replace(/([A-Z][a-z]?)(\d*)/g, (_m2, sym: string, cnt: string) => {
      return `${sym}${Number(cnt || 1) * k}`;
    });
  });
  const counts: Record<string, number> = {};
  const re = /([A-Z][a-z]?)(\d*)/g;
  let match: RegExpExecArray | null;
  let consumed = 0;
  while ((match = re.exec(expanded)) !== null) {
    consumed += match[0].length;
    const sym = match[1];
    const cnt = Number(match[2] || 1);
    if (!massMap.has(sym)) return null;
    counts[sym] = (counts[sym] || 0) + cnt;
  }
  if (consumed !== expanded.length) return null;
  let total = 0;
  const parts: string[] = [];
  for (const [sym, cnt] of Object.entries(counts)) {
    const m = massMap.get(sym)!;
    total += m * cnt;
    parts.push(`${sym}${cnt > 1 ? cnt : ''} (${+(m * cnt).toFixed(2)})`);
  }
  return { total, breakdown: parts.join(' + ') };
}

function buildElementCardSvg(el: ChemicalElement): string {
  const cat = CATEGORY_META[el.cat];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="190" viewBox="0 0 160 190">
    <rect x="3" y="3" width="154" height="184" rx="12" fill="${cat.bg}" stroke="${cat.border}" stroke-width="3"/>
    <text x="16" y="30" font-size="18" font-family="IBM Plex Mono,monospace" font-weight="700" fill="${cat.text}">${el.z}</text>
    <text x="144" y="30" text-anchor="end" font-size="14" font-family="IBM Plex Mono,monospace" font-weight="600" fill="${cat.text}">${el.mass}</text>
    <text x="80" y="106" text-anchor="middle" font-size="60" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" fill="${cat.text}">${el.sym}</text>
    <text x="80" y="142" text-anchor="middle" font-size="16" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="${cat.text}">${el.name}</text>
    <text x="80" y="168" text-anchor="middle" font-size="11" font-family="IBM Plex Mono,monospace" fill="${cat.text}">Shells: ${el.shells.join(', ')}</text>
  </svg>`;
}

export const ChemistryLab: React.FC<ChemistryLabProps> = ({
  panel,
  onInsertStamp,
  onInsertText,
  onClose,
}) => {
  const [selectedEl, setSelectedEl] = useState<ChemicalElement>(ELEMENTS[5]); // Carbon
  const [detailTab, setDetailTab] = useState<'config' | 'bohr'>('config');
  const [searchQuery, setSearchQuery] = useState('');
  const [molarFormula, setMolarFormula] = useState('H2SO4');
  const [apparatus, setApparatus] = useState<ApparatusId>('beaker');
  const [liqLevel, setLiqLevel] = useState(60);
  const [liqColor, setLiqColor] = useState('#38bdf8');

  if (panel === 'periodic') {
    const bohrSvg = buildBohrSvg(selectedEl);
    const elCardSvg = buildElementCardSvg(selectedEl);
    const eCfg = getElectronConfig(selectedEl.z);
    const eCfgSvg = buildElectronConfigSvg(selectedEl, eCfg);
    const molarRes = computeMolarMass(molarFormula);
    return (
      <div className="no-print fixed inset-3 z-[65] m-auto flex max-h-[92vh] max-w-[1140px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Periodic Table (118 Elements + Atomic Mass)
            </h3>
            <p className="text-xs text-slate-500">
              Every cell displays Atomic No., Symbol, and Atomic Mass. Calculate compound molar mass below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, symbol, or Z…"
              className="w-44 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden lg:flex-row">
          {/* 18-column Table with Atomic Mass */}
          <div className="thin-scroll flex-1 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
            <div
              className="grid gap-1"
              style={{
                gridTemplateColumns: 'repeat(18, minmax(48px, 1fr))',
                gridTemplateRows: 'repeat(9, 50px)',
              }}
            >
              {ELEMENTS.map((el) => {
                const cat = CATEGORY_META[el.cat];
                const active = el.z === selectedEl.z;
                const q = searchQuery.trim().toLowerCase();
                const dimmed =
                  q &&
                  !el.name.toLowerCase().includes(q) &&
                  !el.sym.toLowerCase().includes(q) &&
                  String(el.z) !== q;
                return (
                  <button
                    key={el.z}
                    type="button"
                    onClick={() => setSelectedEl(el)}
                    style={{
                      gridRow: el.row,
                      gridColumn: el.col,
                      backgroundColor: active ? '#7c1627' : cat.bg,
                      color: active ? '#ffffff' : cat.text,
                      borderColor: active ? '#7c1627' : cat.border,
                      opacity: dimmed ? 0.22 : 1,
                    }}
                    className="flex flex-col items-center justify-center rounded border px-0.5 text-center leading-tight transition hover:scale-105"
                    title={`${el.z} ${el.name} — Atomic Mass: ${el.mass}`}
                  >
                    <span className="tabular-nums text-[8px] opacity-80">{el.z}</span>
                    <span className="text-[12px] font-bold">{el.sym}</span>
                    <span className="tabular-nums font-mono text-[8px] opacity-85">
                      {(() => {
                        const m = parseAtomicMass(el.mass);
                        return m >= 100 ? Math.round(m) : m > 0 ? m.toFixed(1) : el.mass;
                      })()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Element Details + 1s 2s Electron Config + Molar Mass + Stamps */}
          <div className="thin-scroll flex w-full shrink-0 flex-col gap-2.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 lg:w-80 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="tabular-nums font-mono text-[11px] text-slate-500">
                  Z = {selectedEl.z} · Period {eCfg.period} · {eCfg.block}-block
                </div>
                <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedEl.sym} — {selectedEl.name}
                </h4>
              </div>
              <div className="text-right">
                <div className="text-[9px] uppercase text-slate-400">Mass</div>
                <div className="tabular-nums font-mono text-sm font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                  {selectedEl.mass} u
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600 dark:text-slate-300">
              <span>
                Shells: <span className="font-mono font-semibold">{eCfg.shells.join(', ')}</span>
              </span>
              {eCfg.isException && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                  Exception!
                </span>
              )}
            </div>

            {/* Switcher: 1s 2s Electron Config vs Bohr Model */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setDetailTab('config')}
                className={`rounded-md py-1 transition ${
                  detailTab === 'config'
                    ? 'bg-[#7c1627] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                1s 2s ইলেকট্রন বিন্যাস
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('bohr')}
                className={`rounded-md py-1 transition ${
                  detailTab === 'bohr'
                    ? 'bg-[#7c1627] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Bohr Model
              </button>
            </div>

            {detailTab === 'config' ? (
              <div className="space-y-2 rounded-lg border border-[#7c1627]/25 bg-[#fcf3f5]/75 p-2.5 dark:border-[#7c1627]/40 dark:bg-[#2a151b]/60">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Shell Order (1s 2s 2p…)
                  </div>
                  <div className="mt-0.5 break-words font-mono text-[12px] font-bold leading-snug text-slate-900 dark:text-white">
                    {eCfg.sortedText}
                  </div>
                </div>

                {eCfg.aufbauText !== eCfg.sortedText && (
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Aufbau Order
                    </div>
                    <div className="mt-0.5 break-words font-mono text-[10.5px] leading-snug text-slate-600 dark:text-slate-300">
                      {eCfg.aufbauText}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 rounded bg-white/90 px-2 py-1 text-[11px] dark:bg-slate-900/80">
                  <span className="font-mono font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                    {eCfg.nobleShorthand}
                  </span>
                  <span className="shrink-0 text-[10px] font-medium text-slate-500">
                    Valence: {eCfg.valence}e⁻
                  </span>
                </div>

                {/* Orbital Spin Box Diagram */}
                <div>
                  <div className="mb-1 text-[9px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Orbital Boxes (Hund&apos;s Rule)
                  </div>
                  <div className="thin-scroll flex flex-wrap gap-2 overflow-x-auto pb-0.5">
                    {eCfg.tailTerms.slice(-3).map((term) => {
                      const spins = getOrbitalSpins(ORBITAL_BOX_COUNT[term.l], term.e);
                      return (
                        <div key={`${term.n}${term.l}`} className="flex flex-col items-center">
                          <div className="flex gap-0.5">
                            {spins.map((sp, i) => (
                              <div
                                key={i}
                                className="flex h-6 w-5 items-center justify-center rounded border border-[#7c1627]/50 bg-white font-mono text-[11px] font-bold leading-none dark:border-[#f1a7b3]/40 dark:bg-slate-950"
                              >
                                <span className={sp.up ? 'text-blue-700 dark:text-blue-400' : 'opacity-0'}>↑</span>
                                {sp.down && (
                                  <span className="text-red-600 dark:text-red-400">↓</span>
                                )}
                              </div>
                            ))}
                          </div>
                          <span className="mt-0.5 font-mono text-[9.5px] font-bold text-slate-600 dark:text-slate-300">
                            {term.n}
                            {term.l}
                            {toSup(term.e)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img src={svgToDataUrl(bohrSvg)} alt={`${selectedEl.name} Bohr diagram`} className="mx-auto block w-full max-w-[180px]" />
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onInsertStamp(svgToDataUrl(eCfgSvg), 520, 225, `${selectedEl.name} Electron Config`)}
                className="rounded-lg bg-[#7c1627] px-2 py-2 text-[11px] font-semibold text-white hover:bg-[#61111e]"
              >
                Stamp 1s 2s Card
              </button>
              <button
                type="button"
                onClick={() => onInsertStamp(svgToDataUrl(bohrSvg), 220, 220, `${selectedEl.name} Bohr`)}
                className="rounded-lg border border-[#7c1627] px-2 py-2 text-[11px] font-semibold text-[#7c1627] hover:bg-[#fcf3f5] dark:text-[#f1a7b3]"
              >
                Stamp Bohr
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onInsertStamp(svgToDataUrl(elCardSvg), 160, 190, `${selectedEl.name} Card`)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Stamp Element
              </button>
              <button
                type="button"
                onClick={() =>
                  onInsertText(
                    `${selectedEl.sym} (${selectedEl.name}, Z=${selectedEl.z}): ${eCfg.sortedText} | ${eCfg.nobleShorthand} | Shells: ${eCfg.shells.join(', ')}\n`
                  )
                }
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Insert Config Text
              </button>
            </div>

            {/* Molar Mass Calculator */}
            <div className="mt-1 border-t border-slate-200 pt-2.5 dark:border-slate-700">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                Molar Mass Calculator
                <input
                  type="text"
                  value={molarFormula}
                  onChange={(e) => setMolarFormula(e.target.value)}
                  placeholder="e.g. H2SO4, Ca(OH)2, NaCl"
                  className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              {molarRes ? (
                <div className="mt-1.5 rounded-lg bg-[#fcf3f5] p-2 text-[11px] dark:bg-[#2a151b]">
                  <div className="flex items-center justify-between font-mono font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                    <span>{molarFormula}</span>
                    <span className="tabular-nums">{molarRes.total.toFixed(2)} g/mol</span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    {molarRes.breakdown}
                  </div>
                  <button
                    type="button"
                    onClick={() => onInsertText(`M(${molarFormula}) = ${molarRes.total.toFixed(2)} g/mol (${molarRes.breakdown})`)}
                    className="mt-1.5 w-full rounded bg-[#7c1627] py-1 text-[10px] font-semibold text-white hover:bg-[#61111e]"
                  >
                    Insert Molar Mass
                  </button>
                </div>
              ) : (
                <p className="mt-1 text-[10px] text-red-500">Enter a valid formula like H2O or NaOH.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (panel === 'lab') {
    const svg = buildApparatusSvg(apparatus, liqLevel, liqColor);
    return (
      <div className="no-print fixed right-4 top-28 z-40 w-[370px] max-w-[calc(100vw-32px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Lab Apparatus Library
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 flex flex-wrap gap-1">
          {APPARATUS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setApparatus(item.id)}
              className={`rounded border px-2 py-1 text-[11px] font-medium ${
                apparatus === item.id
                  ? 'border-[#7c1627] bg-[#7c1627] text-white'
                  : 'border-slate-200 text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mb-3 flex justify-center rounded-lg border border-slate-200 bg-white py-2">
          <img src={svgToDataUrl(svg)} alt={apparatus} className="h-44 w-auto" />
        </div>

        <div className="mb-3 space-y-2 text-xs">
          <label className="block">
            <div className="flex justify-between">
              <span>Liquid / Indicator Level</span>
              <span className="tabular-nums font-mono">{liqLevel}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={95}
              value={liqLevel}
              onChange={(e) => setLiqLevel(Number(e.target.value))}
              className="w-full accent-[#7c1627]"
            />
          </label>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Solution color</span>
            {['#38bdf8', '#22c55e', '#f43f5e', '#a855f7', '#eab308', '#f97316'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setLiqColor(c)}
                className={`h-5 w-5 rounded-full border-2 ${
                  liqColor === c ? 'border-slate-900 dark:border-white' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onInsertStamp(svgToDataUrl(svg), 180, 190, apparatus)}
          className="w-full rounded-md bg-[#7c1627] px-3 py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
        >
          Insert Apparatus onto Board
        </button>
      </div>
    );
  }

  return (
    <div className="no-print fixed right-4 top-28 z-40 w-[370px] max-w-[calc(100vw-32px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Chemical Equations & Symbols
        </h3>
        <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-3 flex flex-wrap gap-1">
        {['→', '⇌', '↑', '↓', 'Δ', '(s)', '(l)', '(g)', '(aq)', '⁺', '⁻', '₂', '₃', '₄', '°C'].map(
          (sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => onInsertText(sym)}
              className="rounded border border-slate-200 px-2 py-1 font-mono text-xs hover:border-[#7c1627] dark:border-slate-700"
            >
              {sym}
            </button>
          )
        )}
      </div>

      <div className="thin-scroll max-h-64 space-y-1.5 overflow-y-auto">
        {CHEM_EQUATIONS.map((eq) => (
          <button
            key={eq}
            type="button"
            onClick={() => onInsertText(eq + '\n')}
            className="block w-full rounded-md border border-slate-200 px-3 py-2 text-left font-mono text-xs text-slate-800 hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-[#2a151b]"
          >
            {eq}
          </button>
        ))}
      </div>
    </div>
  );
};
