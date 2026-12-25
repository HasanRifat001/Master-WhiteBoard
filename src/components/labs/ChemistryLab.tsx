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
  const w = 540;
  const h = 232;
  // Wrap cleanly on subshell spaces so superscripts (e.g. 3d¹⁰) are never split mid-token
  const tokens = cfg.sortedText.split(/\s+/);
  let line1 = '';
  let line2 = '';
  for (const tok of tokens) {
    if (!line2 && (line1 ? `${line1} ${tok}` : tok).length <= 44) {
      line1 = line1 ? `${line1} ${tok}` : tok;
    } else {
      line2 = line2 ? `${line2} ${tok}` : tok;
    }
  }

  // Render orbital boxes for valence/tail subshells
  let bx = 24;
  const by = 152;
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
    <text x="24" y="30" font-size="15" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="800" fill="#7c1627">${esc(`${el.z}. ${el.sym} — ${el.name}`)}${cfg.isException ? ' (Exception)' : ''}</text>
    <text x="${w - 24}" y="30" text-anchor="end" font-size="11" font-family="IBM Plex Mono,monospace" font-weight="600" fill="#475569">Period ${cfg.period} · ${cfg.block}-block · Shells: ${cfg.shells.join(', ')}</text>
    <text x="24" y="62" font-size="10" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="700" fill="#64748b">1s 2s ELECTRON CONFIGURATION (ইলেকট্রন বিন্যাস)</text>
    <text x="24" y="85" font-size="14.5" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#0f172a">${esc(line1)}</text>
    ${line2 ? `<text x="24" y="106" font-size="14.5" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#0f172a">${esc(line2)}</text>` : ''}
    <text x="24" y="${line2 ? 130 : 114}" font-size="12.5" font-family="IBM Plex Mono,monospace" font-weight="700" fill="#7c1627">Short: ${esc(cfg.nobleShorthand)}</text>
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
  | 'pipette'
  | 'dropper'
  | 'funnel'
  | 'filterfunnel'
  | 'volumetric'
  | 'rbf'
  | 'condenser'
  | 'lamp'
  | 'bunsen'
  | 'thermometer'
  | 'tripod'
  | 'wiregauze'
  | 'stand'
  | 'rack'
  | 'washbottle'
  | 'crucible'
  | 'chinadish'
  | 'watchglass'
  | 'titration';

const APPARATUS: Array<{ id: ApparatusId; label: string }> = [
  { id: 'titration', label: 'Titration Setup' },
  { id: 'beaker', label: 'Beaker' },
  { id: 'conical', label: 'Conical Flask' },
  { id: 'testtube', label: 'Test Tube' },
  { id: 'rack', label: 'Test Tube Rack' },
  { id: 'cylinder', label: 'Cylinder' },
  { id: 'burette', label: 'Burette' },
  { id: 'pipette', label: 'Pipette' },
  { id: 'dropper', label: 'Dropper' },
  { id: 'volumetric', label: 'Volumetric Flask' },
  { id: 'rbf', label: 'Round-Bottom Flask' },
  { id: 'funnel', label: 'Sep. Funnel' },
  { id: 'filterfunnel', label: 'Filter Funnel' },
  { id: 'condenser', label: 'Liebig Condenser' },
  { id: 'washbottle', label: 'Wash Bottle' },
  { id: 'stand', label: 'Retort Stand' },
  { id: 'tripod', label: 'Tripod Stand' },
  { id: 'wiregauze', label: 'Wire Gauze' },
  { id: 'lamp', label: 'Spirit Lamp' },
  { id: 'bunsen', label: 'Bunsen Burner' },
  { id: 'thermometer', label: 'Thermometer' },
  { id: 'crucible', label: 'Crucible' },
  { id: 'chinadish', label: 'China Dish' },
  { id: 'watchglass', label: 'Watch Glass' },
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
    case 'rack':
      body = `<rect x="26" y="138" width="128" height="12" rx="3" fill="#92400e" stroke="#451a03" stroke-width="1.8"/>
        <rect x="30" y="68" width="120" height="8" rx="2" fill="#b45309" stroke="#451a03" stroke-width="1.5"/>
        <rect x="34" y="76" width="6" height="62" fill="#92400e"/><rect x="140" y="76" width="6" height="62" fill="#92400e"/>
        ${[58, 90, 122].map((tx, i) => `<rect x="${tx - 9}" y="${95 + i * 8}" width="18" height="${46 - i * 8}" rx="8" fill="${liqColor}" opacity="0.68"/><path d="M ${tx - 9} 40 L ${tx - 9} 130 A 9 9 0 0 0 ${tx + 9} 130 L ${tx + 9} 40" fill="none" stroke="#1e293b" stroke-width="2.2"/>`).join('')}`;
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
        ${[35, 55, 75, 95, 115].map((y) => `<line x1="81" y1="${y}" x2="89" y2="${y}" stroke="#334155"/>`).join('')}
        <line x1="74" y1="142" x2="108" y2="142" stroke="#7c1627" stroke-width="4"/>
        <line x1="90" y1="156" x2="90" y2="170" stroke="#1e293b" stroke-width="2"/>`;
      break;
    case 'pipette':
      body = `<path d="M 85 18 L 95 18 L 95 62 L 106 84 Q 106 108 95 126 L 95 152 L 90 166 L 85 152 L 85 126 Q 74 108 74 84 L 85 62 Z" fill="${liqColor}" fill-opacity="0.52" stroke="#1e293b" stroke-width="2.4"/>
        <line x1="78" y1="42" x2="102" y2="42" stroke="#7c1627" stroke-width="1.8"/>`;
      break;
    case 'dropper':
      body = `<rect x="78" y="20" width="24" height="34" rx="12" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
        <path d="M 84 54 L 96 54 L 94 128 L 90 152 L 86 128 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="2.2"/>
        <path d="M 86 105 L 94 105 L 93 128 L 90 148 L 87 128 Z" fill="${liqColor}" opacity="0.8"/>
        <circle cx="90" cy="161" r="4" fill="${liqColor}"/>`;
      break;
    case 'funnel':
      body = `<path d="M 55 45 L 125 45 L 96 105 L 96 165 L 84 155 L 84 105 Z" fill="${liqColor}" fill-opacity="0.45" stroke="#1e293b" stroke-width="2.5"/>
        <line x1="74" y1="126" x2="106" y2="126" stroke="#7c1627" stroke-width="4"/>`;
      break;
    case 'filterfunnel':
      body = `<path d="M 48 48 L 132 48 L 96 112 L 96 162 L 84 154 L 84 112 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="2.5"/>
        <polygon points="56,52 124,52 90,104" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" stroke-dasharray="3 2"/>
        <circle cx="90" cy="163" r="3" fill="${liqColor}"/>`;
      break;
    case 'rbf':
      body = `<clipPath id="cp"><circle cx="90" cy="118" r="42"/></clipPath>
        <rect x="40" y="${Math.max(76, yTop)}" width="100" height="90" fill="${liqColor}" opacity="0.65" clip-path="url(#cp)"/>
        <rect x="78" y="24" width="24" height="54" fill="none" stroke="#1e293b" stroke-width="2.6"/>
        <circle cx="90" cy="118" r="42" fill="none" stroke="#1e293b" stroke-width="2.6"/>`;
      break;
    case 'condenser':
      body = `<rect x="34" y="84" width="112" height="22" rx="10" fill="${liqColor}" fill-opacity="0.3" stroke="#1e293b" stroke-width="2.2"/>
        <line x1="16" y1="95" x2="164" y2="95" stroke="#1e293b" stroke-width="3"/>
        <line x1="56" y1="84" x2="56" y2="56" stroke="#1d4ed8" stroke-width="2.5"/>
        <line x1="124" y1="106" x2="124" y2="134" stroke="#dc2626" stroke-width="2.5"/>
        <text x="56" y="48" text-anchor="middle" font-size="8.5" fill="#1d4ed8" font-weight="700">Water In</text>
        <text x="124" y="148" text-anchor="middle" font-size="8.5" fill="#dc2626" font-weight="700">Water Out</text>`;
      break;
    case 'washbottle':
      body = `<rect x="58" y="70" width="64" height="86" rx="14" fill="${liqColor}" fill-opacity="0.48" stroke="#1e293b" stroke-width="2.6"/>
        <rect x="78" y="50" width="24" height="20" fill="#cbd5e1" stroke="#1e293b" stroke-width="2"/>
        <path d="M 90 148 L 90 36 Q 90 24 106 24 L 136 32" fill="none" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round"/>`;
      break;
    case 'lamp':
      body = `<path d="M 52 158 Q 52 105 90 105 Q 128 105 128 158 Z" fill="${liqColor}" fill-opacity="0.4" stroke="#1e293b" stroke-width="3"/>
        <rect x="80" y="88" width="20" height="18" fill="#cbd5e1" stroke="#1e293b" stroke-width="2"/>
        <path d="M 90 88 Q 74 68 90 42 Q 106 68 90 88 Z" fill="#f59e0b" stroke="#c92a2a" stroke-width="1.5"/>`;
      break;
    case 'bunsen':
      body = `<rect x="54" y="144" width="72" height="14" rx="5" fill="#475569" stroke="#1e293b" stroke-width="2"/>
        <rect x="82" y="78" width="16" height="66" fill="#94a3b8" stroke="#1e293b" stroke-width="2"/>
        <path d="M 90 78 Q 76 54 90 24 Q 104 54 90 78 Z" fill="#38bdf8" stroke="#0369a1" stroke-width="1.5"/>
        <path d="M 90 76 Q 82 60 90 44 Q 98 60 90 76 Z" fill="#e0f2fe"/>`;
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
    case 'wiregauze':
      body = `<rect x="34" y="54" width="112" height="90" rx="4" fill="#f1f5f9" stroke="#334155" stroke-width="2.5"/>
        ${[52, 70, 88, 106, 124].map((x) => `<line x1="${x}" y1="54" x2="${x}" y2="144" stroke="#64748b"/>`).join('')}
        ${[72, 90, 108, 126].map((y) => `<line x1="34" y1="${y}" x2="146" y2="${y}" stroke="#64748b"/>`).join('')}
        <circle cx="90" cy="99" r="24" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>`;
      break;
    case 'stand':
      body = `<rect x="34" y="152" width="108" height="10" rx="2" fill="#334155"/>
        <rect x="48" y="20" width="8" height="134" fill="#64748b"/>
        <rect x="52" y="58" width="52" height="8" rx="2" fill="#475569"/>
        <circle cx="110" cy="62" r="10" fill="none" stroke="#1e293b" stroke-width="3"/>`;
      break;
    case 'crucible':
      body = `<path d="M 54 66 L 126 66 L 114 146 Q 90 158 66 146 Z" fill="#f8fafc" stroke="#334155" stroke-width="2.8"/>
        <path d="M 48 56 Q 90 42 132 56 Z" fill="#e2e8f0" stroke="#334155" stroke-width="2.4"/>
        <circle cx="90" cy="44" r="5" fill="#94a3b8" stroke="#334155" stroke-width="1.8"/>`;
      break;
    case 'chinadish':
      body = `<path d="M 32 82 Q 36 146 90 146 Q 144 146 148 82 Z" fill="#f8fafc" stroke="#334155" stroke-width="2.8"/>
        <ellipse cx="90" cy="82" rx="58" ry="12" fill="${liqColor}" fill-opacity="0.32" stroke="#334155" stroke-width="2"/>`;
      break;
    case 'watchglass':
      body = `<path d="M 28 96 Q 90 132 152 96" fill="none" stroke="#334155" stroke-width="3" stroke-linecap="round"/>
        <path d="M 28 96 Q 90 108 152 96" fill="${liqColor}" fill-opacity="0.22" stroke="#64748b" stroke-width="1.6"/>`;
      break;
    case 'titration':
      body = `<rect x="30" y="156" width="120" height="8" rx="2" fill="#334155"/>
        <rect x="40" y="20" width="7" height="138" fill="#64748b"/>
        <rect x="44" y="48" width="44" height="6" rx="2" fill="#475569"/>
        <rect x="87" y="16" width="12" height="72" fill="${liqColor}" fill-opacity="0.58" stroke="#1e293b" stroke-width="1.8"/>
        <line x1="80" y1="84" x2="106" y2="84" stroke="#7c1627" stroke-width="3"/>
        <line x1="93" y1="88" x2="93" y2="106" stroke="#1e293b" stroke-width="1.8"/>
        <circle cx="93" cy="112" r="2.2" fill="${liqColor}"/>
        <path d="M 85 114 L 85 126 L 66 154 L 120 154 L 101 126 L 101 114" fill="#f43f5e" fill-opacity="0.22" stroke="#1e293b" stroke-width="2"/>`;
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
    <text x="90" y="180" text-anchor="middle" font-size="11" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="600" fill="#334155">${label}</text>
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

interface HscPractical {
  id: string;
  cat: 'Cation' | 'Anion' | 'Titration' | 'Organic';
  title: string;
  reagent: string;
  observation: string;
  reaction: string;
  steps: string;
  note: string;
}

const HSC_PRACTICALS: HscPractical[] = [
  { id: 'cl', cat: 'Anion', title: 'Cl⁻ (ক্লোরাইড আয়ন)', reagent: 'AgNO₃ + dil. HNO₃, পরে NH₄OH', observation: 'সাদা দইয়ের মতো অধঃক্ষেপ (AgCl), NH₄OH-এ দ্রবীভূত হয়', reaction: 'NaCl + AgNO₃ → AgCl↓(সাদা) + NaNO₃\nAgCl + 2NH₄OH → [Ag(NH₃)₂]Cl + 2H₂O', steps: '১. মূল দ্রবণ + কয়েক ফোঁটা লঘু HNO₃ ও AgNO₃\n২. সাদা অধঃক্ষেপ এলে অতিরিক্ত NH₄OH যোগ করে নিশ্চিত করো', note: 'Br⁻ হালকা হলুদ ও I⁻ গাঢ় হলুদ অধঃক্ষেপ দেয়' },
  { id: 'so4', cat: 'Anion', title: 'SO₄²⁻ (সালফেট আয়ন)', reagent: 'BaCl₂ দ্রবণ + dil. HCl', observation: 'সাদা ভারী অধঃক্ষেপ (BaSO₄), লঘু HCl-এ অদ্রবণীয়', reaction: 'Na₂SO₄ + BaCl₂ → BaSO₄↓(সাদা) + 2NaCl', steps: '১. মূল দ্রবণ + লঘু HCl দিয়ে অম্লীয় করো\n২. BaCl₂ দ্রবণ যোগ করে সাদা অধঃক্ষেপ পর্যবেক্ষণ করো', note: 'CO₃²⁻ হলে HCl-এ বুদবুদ উঠে দ্রবীভূত হবে' },
  { id: 'co3', cat: 'Anion', title: 'CO₃²⁻ (কার্বনেট আয়ন)', reagent: 'dil. HCl + চুনের পানি Ca(OH)₂', observation: 'বর্ণহীন বুদবুদ (CO₂), চুনের পানি ঘোলা হয়', reaction: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑\nCa(OH)₂ + CO₂ → CaCO₃↓(ঘোলা) + H₂O', steps: '১. লবণে লঘু HCl যোগ করো\n২. নির্গত গ্যাস চুনের পানিতে চালনা করলে ঘোলা হয়', note: 'অতিরিক্ত CO₂-এ ঘোলাভাব দূর হয়ে Ca(HCO₃)₂ হয়' },
  { id: 'no3', cat: 'Anion', title: 'NO₃⁻ (নাইট্রেট — রিং টেস্ট)', reagent: 'সদ্য প্রস্তুত FeSO₄ + গাঢ় H₂SO₄', observation: 'দুই স্তরের সংযোগস্থলে বাদামী বলয় (Brown Ring)', reaction: 'FeSO₄ + NO → [Fe(NO)]SO₄ (বাদামী বলয়)', steps: '১. মূল দ্রবণ + সমপরিমাণ সদ্য প্রস্তুত FeSO₄\n২. টেস্ট টিউব কাত করে দেয়াল বেয়ে ধীরে ধীরে গাঢ় H₂SO₄ ঢালো', note: 'টিউব ঝাঁকালে বলয় নষ্ট হয়ে যাবে' },
  { id: 'nh4', cat: 'Cation', title: 'NH₄⁺ (অ্যামোনিয়াম — নেসলার)', reagent: 'নেসলার বিকারক (K₂[HgI₄] + KOH)', observation: 'বাদামী অধঃক্ষেপ বা হলুদ-বাদামী রঙ', reaction: '2K₂[HgI₄] + NH₃ + 3KOH → H₂N·HgO·HgI↓(বাদামী) + 7KI + 2H₂O', steps: '১. মূল দ্রবণে কয়েক ফোঁটা নেসলার বিকারক যোগ করো\n২. বাদামী অধঃক্ষেপ এলে NH₄⁺ নিশ্চিত', note: 'NaOH সহ উত্তপ্ত করলে ঝাঁঝালো NH₃ গন্ধ বের হয়' },
  { id: 'cu2', cat: 'Cation', title: 'Cu²⁺ (কপার আয়ন)', reagent: 'K₄[Fe(CN)₆] অথবা NH₄OH', observation: 'লালচে বাদামী অধঃক্ষেপ / অতিরিক্ত NH₄OH-এ গাঢ় নীল দ্রবণ', reaction: '2CuSO₄ + K₄[Fe(CN)₆] → Cu₂[Fe(CN)₆]↓(লালচে বাদামী) + 2K₂SO₄\nCu(OH)₂ + 4NH₄OH → [Cu(NH₃)₄]SO₄ (গাঢ় নীল)', steps: '১. মূল দ্রবণে পটাশিয়াম ফেরোসায়ানাইড যোগ করো\n২. বিকল্প: অতিরিক্ত NH₄OH দিয়ে গাঢ় নীল রঙ দেখো', note: 'NH₄OH কম দিলে হালকা নীল Cu(OH)₂ অধঃক্ষেপ পড়ে' },
  { id: 'fe2', cat: 'Cation', title: 'Fe²⁺ (ফেরাস আয়ন)', reagent: 'K₃[Fe(CN)₆] (ফেরিসায়ানাইড)', observation: 'গাঢ় নীল (Turnbull’s Blue) অধঃক্ষেপ', reaction: '3FeSO₄ + 2K₃[Fe(CN)₆] → Fe₃[Fe(CN)₆]₂↓(গাঢ় নীল) + 3K₂SO₄', steps: '১. মূল দ্রবণে কয়েক ফোঁটা K₃[Fe(CN)₆] দাও\n২. NaOH দিলে সবুজ Fe(OH)₂ অধঃক্ষেপ পাওয়া যায়', note: 'Fe²⁺ বাতাসে জারিত হয়ে ধীরে ধীরে বাদামী হয়' },
  { id: 'fe3', cat: 'Cation', title: 'Fe³⁺ (ফেরিক আয়ন)', reagent: 'K₄[Fe(CN)₆] অথবা KCNS', observation: 'প্রুশিয়ান নীল অধঃক্ষেপ / রক্ত-লাল দ্রবণ', reaction: '4FeCl₃ + 3K₄[Fe(CN)₆] → Fe₄[Fe(CN)₆]₃↓(নীল) + 12KCl\nFeCl₃ + 3KCNS → Fe(CNS)₃(রক্ত লাল) + 3KCl', steps: '১. মূল দ্রবণে K₄[Fe(CN)₆] দিলে গাঢ় নীল\n২. KCNS দিলে রক্তের মতো লাল বর্ণ আসে', note: 'NaOH দিলে লালচে বাদামী Fe(OH)₃ অধঃক্ষেপ হয়' },
  { id: 'zn2', cat: 'Cation', title: 'Zn²⁺ (জিংক আয়ন)', reagent: 'K₄[Fe(CN)₆] অথবা NaOH', observation: 'সাদা অধঃক্ষেপ (অতিরিক্ত NaOH-এ দ্রবীভূত)', reaction: '2ZnSO₄ + K₄[Fe(CN)₆] → Zn₂[Fe(CN)₆]↓(সাদা) + 2K₂SO₄\nZn(OH)₂ + 2NaOH → Na₂ZnO₂ (দ্রবণীয়) + 2H₂O', steps: '১. মূল দ্রবণে অল্প NaOH → সাদা অধঃক্ষেপ\n২. অতিরিক্ত NaOH যোগ করলে জেলির মতো দ্রবণীয় হয়', note: 'উভধর্মী অক্সাইড/হাইড্রক্সাইড তৈরি হয়' },
  { id: 'ca2', cat: 'Cation', title: 'Ca²⁺ (ক্যালসিয়াম আয়ন)', reagent: 'অ্যামোনিয়াম অক্সালেট (NH₄)₂C₂O₄', observation: 'সাদা অধঃক্ষেপ (অ্যাসিটিক এসিডে অদ্রবণীয়)', reaction: 'CaCl₂ + (NH₄)₂C₂O₄ → CaC₂O₄↓(সাদা) + 2NH₄Cl', steps: '১. মূল দ্রবণে NH₄OH দিয়ে ক্ষারীয় করো\n২. (NH₄)₂C₂O₄ যোগ করলে সাদা অধঃক্ষেপ পড়ে', note: 'শিখা পরীক্ষায় ইটের মতো লাল শিখা দেখায়' },
  { id: 'mg2', cat: 'Cation', title: 'Mg²⁺ (ম্যাগনেসিয়াম আয়ন)', reagent: 'Na₂HPO₄ + NH₄Cl + NH₄OH', observation: 'সাদা স্ফটিকাকার অধঃক্ষেপ', reaction: 'MgCl₂ + Na₂HPO₄ + NH₄OH → Mg(NH₄)PO₄↓(সাদা) + 2NaCl + H₂O', steps: '১. মূল দ্রবণে NH₄Cl ও NH₄OH মিশাও\n২. Na₂HPO₄ যোগ করে টিউবের দেয়াল কাঁচদণ্ড দিয়ে ঘষো', note: 'ধীরে ধীরে সাদা স্ফটিক জমা হয়' },
  { id: 'al3', cat: 'Cation', title: 'Al³⁺ (অ্যালুমিনিয়াম আয়ন)', reagent: 'NH₄OH + NH₄Cl / NaOH', observation: 'সাদা জেলির মতো অধঃক্ষেপ', reaction: 'AlCl₃ + 3NH₄OH → Al(OH)₃↓(সাদা জেলি) + 3NH₄Cl', steps: '১. মূল দ্রবণে NH₄Cl ও NH₄OH যোগ করো\n২. অতিরিক্ত NaOH দিলে দ্রবীভূত হয়ে NaAlO₂ হয়', note: 'লিটমাস/অ্যালিজারিন পরীক্ষায় লাল লেক তৈরি হয়' },
  { id: 'tit1', cat: 'Titration', title: 'অক্সালিক এসিড বনাম NaOH', reagent: 'ফেনলফথ্যালিন নির্দেশক', observation: 'বর্ণহীন → হালকা গোলাপী (স্থায়ী ৩০ সে.)', reaction: 'H₂C₂O₄ + 2NaOH → Na₂C₂O₄ + 2H₂O\nসূত্র: V₁S₁/n₁ = V₂S₂/n₂  (n₁=1, n₂=2)', steps: '১. ব্যুরেটে NaOH, কনিক্যালে 10 mL প্রমাণ H₂C₂O₄\n২. ২ ফোঁটা ফেনলফথ্যালিন দিয়ে ধীরে ধীরে টাইট্রেশন করো\n৩. হালকা গোলাপী রঙ এলে পাঠ নাও (৩ বার)', note: 'প্রমাণ দ্রবণ (M/10 বা 0.05M) প্রস্তুতিতে w = SMV/1000' },
  { id: 'tit2', cat: 'Titration', title: 'KMnO₄ বনাম FeSO₄ / অক্সালিক এসিড', reagent: 'স্ব-নির্দেশক (লঘু H₂SO₄ মাধ্যম)', observation: 'বর্ণহীন → হালকা গোলাপী স্থায়ী রঙ', reaction: '2KMnO₄ + 10FeSO₄ + 8H₂SO₄ → K₂SO₄ + 2MnSO₄ + 5Fe₂(SO₄)₃ + 8H₂O', steps: '১. ব্যুরেটে KMnO₄, কনিক্যালে FeSO₄ + টেস্টটিউব ভর্তি লঘু H₂SO₄\n২. অক্সালিক এসিড হলে ৬০-৭০°C তাপ দিয়ে টাইট্রেশন করো\n৩. প্রথম স্থায়ী হালকা গোলাপী বিন্দুতে থামো', note: 'HCl বা HNO₃ ব্যবহার করা যাবে না' },
  { id: 'tit3', cat: 'Titration', title: 'Na₂CO₃ প্রমাণ দ্রবণ বনাম HCl', reagent: 'মিথাইল অরেঞ্জ নির্দেশক', observation: 'হলুদ → হালকা কমলা-লাল', reaction: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑', steps: '১. প্রথমে 100 mL 0.1M Na₂CO₃ (1.06 g) প্রস্তুত করো\n২. কনিক্যালে 10 mL Na₂CO₃ + মিথাইল অরেঞ্জ\n৩. ব্যুরেট থেকে HCl ঢেলে রঙ কমলা হলে থামো', note: 'w = (0.1 × 106 × 100) / 1000 = 1.06 g' },
  { id: 'org1', cat: 'Organic', title: 'অ্যালডিহাইড (টলেন্স ও ফেহলিং)', reagent: 'টলেন্স [Ag(NH₃)₂]⁺ / ফেহলিং', observation: 'রৌপ্য দর্পণ (Silver Mirror) / লাল অধঃক্ষেপ (Cu₂O)', reaction: 'R-CHO + 2[Ag(NH₃)₂]⁺ + 3OH⁻ → R-COO⁻ + 2Ag↓ + 4NH₃ + 2H₂O\nR-CHO + 2Cu²⁺ + 5OH⁻ → R-COO⁻ + Cu₂O↓(লাল) + 3H₂O', steps: '১. নমুনা + টলেন্স বিকারক হালকা ওয়াটার বাথে গরম করো\n২. টিউবের দেয়ালে আয়নার মতো চকচকে Ag জমা হবে', note: 'কিটোন টলেন্স/ফেহলিং পরীক্ষায় সাড়া দেয় না' },
  { id: 'org2', cat: 'Organic', title: 'অসম্পৃক্ততা (দ্বিবন্ধন/ত্রিবন্ধন)', reagent: 'ব্রোমিন পানি (Br₂) / বেয়ার বিকারক', observation: 'লালচে বাদামী Br₂ বা বেগুনি KMnO₄ বর্ণহীন হয়', reaction: 'CH₂=CH₂ + Br₂ → BrCH₂-CH₂Br (বর্ণহীন)', steps: '১. নমুনায় কয়েক ফোঁটা Br₂ পানি বা ক্ষারীয় KMnO₄ যোগ করো\n২. ঝাঁকালে রঙ সাথে সাথে দূর হয়', note: 'বেয়ার পরীক্ষায় বাদামী MnO₂ অধঃক্ষেপ পড়ে' },
  { id: 'org3', cat: 'Organic', title: 'অ্যালকোহল, ফেনল ও কার্বক্সিলিক এসিড', reagent: 'Na / লুকাস, FeCl₃, NaHCO₃', observation: 'অ্যালকোহল: H₂↑ · ফেনল: বেগুনি · এসিড: CO₂↑', reaction: '2R-OH + 2Na → 2R-ONa + H₂↑\n6C₆H₅OH + FeCl₃ → বেগুনি জটিল\nR-COOH + NaHCO₃ → R-COONa + H₂O + CO₂↑', steps: '১. ফেনলে নিরপেক্ষ FeCl₃ দিলে বেগুনি রঙ\n২. এসিডে NaHCO₃ দিলে তীব্র বুদবুদ (CO₂)\n৩. অ্যালকোহলে শুষ্ক Na দিলে H₂ গ্যাস', note: 'লুকাস বিকারকে ৩° সাথে সাথে, ২° ৫-১০ মিনিট, ১° সাড়া দেয় না' },
];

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
  const [eqMode, setEqMode] = useState<'practical' | 'equations'>('practical');
  const [pracCat, setPracCat] = useState<'All' | HscPractical['cat']>('All');
  const [pracSearch, setPracSearch] = useState('');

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

        <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto lg:flex-row lg:overflow-hidden">
          {/* 18-column Table with Atomic Mass */}
          <div className="thin-scroll order-2 flex-1 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2 lg:order-1 dark:border-slate-700 dark:bg-slate-950">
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
          <div className="thin-scroll order-1 flex w-full shrink-0 flex-col gap-2.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 lg:order-2 lg:w-80 dark:border-slate-700 dark:bg-slate-900">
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
      <div className="no-print thin-scroll fixed right-4 top-20 z-50 max-h-[84vh] w-[390px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Lab Apparatus Library ({APPARATUS.length} Tools)
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="thin-scroll mb-3 flex max-h-32 flex-wrap gap-1 overflow-y-auto pr-0.5">
          {APPARATUS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setApparatus(item.id)}
              className={`rounded border px-2 py-1 text-[10.5px] font-medium ${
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

  const filteredPracticals = HSC_PRACTICALS.filter((p) => {
    if (pracCat !== 'All' && p.cat !== pracCat) return false;
    const q = pracSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.reagent.toLowerCase().includes(q) ||
      p.reaction.toLowerCase().includes(q) ||
      p.observation.toLowerCase().includes(q)
    );
  });

  const stampPracticalCard = (p: HscPractical) => {
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rxLines = p.reaction.split('\n').slice(0, 3);
    const stepLines = p.steps.split('\n').slice(0, 3);
    const w = 520;
    const h = 230;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="12" fill="#fcf3f5" stroke="#7c1627" stroke-width="2"/>
      <text x="18" y="28" font-size="14" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="800" fill="#7c1627">[${esc(p.cat)}] ${esc(p.title)}</text>
      <text x="18" y="50" font-size="11.5" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="700" fill="#334155">বিকারক: ${esc(p.reagent)}</text>
      <text x="18" y="70" font-size="11.5" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="700" fill="#065f46">পর্যবেক্ষণ: ${esc(p.observation)}</text>
      <rect x="14" y="80" width="${w - 28}" height="${rxLines.length * 19 + 14}" rx="8" fill="#ffffff" stroke="#e2e8f0"/>
      ${rxLines.map((l, i) => `<text x="22" y="${100 + i * 19}" font-size="11" font-family="IBM Plex Mono,Noto Sans Bengali,monospace" font-weight="700" fill="#0f172a">${esc(l)}</text>`).join('')}
      ${stepLines.map((l, i) => `<text x="18" y="${150 + i * 19}" font-size="11" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" fill="#334155">${esc(l)}</text>`).join('')}
      <text x="18" y="216" font-size="10.5" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="600" fill="#7c1627">নোট: ${esc(p.note)}</text>
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), w, h, p.title);
  };

  return (
    <div className="no-print fixed right-4 top-20 z-50 flex max-h-[84vh] w-[420px] max-w-[calc(100vw-24px)] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          HSC Chemistry Practical &amp; Equations
        </h3>
        <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setEqMode('practical')}
          className={`rounded-md py-1.5 transition ${eqMode === 'practical' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'}`}
        >
          HSC Practical ({HSC_PRACTICALS.length})
        </button>
        <button
          type="button"
          onClick={() => setEqMode('equations')}
          className={`rounded-md py-1.5 transition ${eqMode === 'equations' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'}`}
        >
          Symbols &amp; Equations
        </button>
      </div>

      {eqMode === 'practical' ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <input
            type="text"
            value={pracSearch}
            onChange={(e) => setPracSearch(e.target.value)}
            placeholder="Search ion/test (Cl-, Cu2+, titration, Tollen)…"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex flex-wrap gap-1">
            {(['All', 'Cation', 'Anion', 'Titration', 'Organic'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPracCat(cat)}
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                  pracCat === cat
                    ? 'bg-[#7c1627] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="thin-scroll min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
            {filteredPracticals.map((p) => (
              <div
                key={p.id}
                className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-[11px] dark:border-slate-700 dark:bg-slate-950/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="mr-1.5 rounded bg-[#fcf3f5] px-1.5 py-0.5 text-[9px] font-extrabold text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]">
                      {p.cat}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">{p.title}</span>
                  </div>
                </div>
                <div className="text-[10.5px] text-slate-700 dark:text-slate-300">
                  <strong>বিকারক:</strong> {p.reagent}
                </div>
                <div className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <strong>পর্যবেক্ষণ:</strong> {p.observation}
                </div>
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-[10px] font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                  {p.reaction}
                </pre>
                <div className="whitespace-pre-line text-[10px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {p.steps}
                </div>
                <div className="text-[9.5px] font-semibold text-[#7c1627] dark:text-[#f1a7b3]">
                  নোট: {p.note}
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => stampPracticalCard(p)}
                    className="rounded-lg bg-[#7c1627] py-1 text-[10px] font-bold text-white hover:bg-[#61111e]"
                  >
                    Stamp Card
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onInsertText(
                        `${p.title}\nবিকারক: ${p.reagent}\nপর্যবেক্ষণ: ${p.observation}\n${p.reaction}\n${p.steps}\n`
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white py-1 text-[10px] font-bold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Insert Text
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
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
        </>
      )}
    </div>
  );
};
