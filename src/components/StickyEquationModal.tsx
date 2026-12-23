import React, { useMemo, useState } from 'react';
import { Sigma, Stamp, StickyNote, X } from 'lucide-react';
import { svgToDataUrl } from '../lib/inkEngine';

interface StickyEquationModalProps {
  initialTab?: 'sticky' | 'equation';
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onInsertText: (text: string) => void;
  onClose: () => void;
}

const STICKY_THEMES = [
  { id: 'yellow', bg: '#fef08a', head: '#fde047', text: '#422006', border: '#eab308' },
  { id: 'mint', bg: '#bbf7d0', head: '#86efac', text: '#052e16', border: '#22c55e' },
  { id: 'sky', bg: '#bae6fd', head: '#7dd3fc', text: '#082f49', border: '#0ea5e9' },
  { id: 'rose', bg: '#fecdd3', head: '#fda4af', text: '#4c0519', border: '#f43f5e' },
  { id: 'lavender', bg: '#ddd6fe', head: '#c4b5fd', text: '#2e1065', border: '#8b5cf6' },
  { id: 'peach', bg: '#fed7aa', head: '#fdba74', text: '#431407', border: '#f97316' },
];

const EQ_CHIPS = [
  'x²', 'x³', '√(x)', '∫', '∑', 'lim', 'Δ', 'π', 'θ', 'α', 'β', 'λ', 'Ω', '∞',
  '±', '≠', '≤', '≥', '→', '⇌', '½', '⅓', '¼', '·', '×', '÷', '°', '∈',
];

const EQ_TEMPLATES = [
  { label: 'Quadratic', expr: 'x = (-b ± √(b² - 4ac)) / 2a' },
  { label: 'Newton 2nd', expr: 'F = m · a  (N)' },
  { label: 'Kinetic E', expr: 'Eₖ = ½ m v²' },
  { label: 'Integral', expr: '∫₀ᵃ f(x) dx = F(a) − F(0)' },
  { label: 'Pythagoras', expr: 'a² + b² = c²' },
  { label: 'Ohm Law', expr: 'V = I · R   |   P = V · I' },
  { label: 'Water Chem', expr: '2H₂ + O₂ → 2H₂O' },
  { label: 'Trig ID', expr: 'sin²θ + cos²θ = 1' },
];

function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildStickySvg(title: string, body: string, theme: (typeof STICKY_THEMES)[number]) {
  const w = 260;
  const h = 210;
  const lines = body.split('\n').flatMap((ln) => {
    const out: string[] = [];
    let cur = ln;
    while (cur.length > 26) {
      out.push(cur.slice(0, 26));
      cur = cur.slice(26);
    }
    out.push(cur);
    return out;
  }).slice(0, 6);

  const lineSvg = lines
    .map(
      (ln, i) =>
        `<text x="18" y="${78 + i * 21}" font-size="14" font-family="Plus Jakarta Sans, sans-serif" font-weight="500" fill="${theme.text}">${escXml(ln)}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect x="4" y="8" width="${w - 8}" height="${h - 12}" rx="8" fill="#000000" opacity="0.12"/>
    <rect x="2" y="2" width="${w - 8}" height="${h - 10}" rx="8" fill="${theme.bg}" stroke="${theme.border}" stroke-width="2"/>
    <rect x="2" y="2" width="${w - 8}" height="42" rx="8" fill="${theme.head}"/>
    <circle cx="${(w - 4) / 2}" cy="10" r="6" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.5"/>
    <text x="18" y="34" font-size="14" font-family="Plus Jakarta Sans, sans-serif" font-weight="800" fill="${theme.text}">${escXml(title.slice(0, 24))}</text>
    ${lineSvg}
  </svg>`;
}

function buildEquationSvg(expr: string, color: string) {
  const clean = expr.trim() || 'y = f(x)';
  const w = Math.max(260, Math.min(620, clean.length * 16 + 64));
  const h = 88;
  return {
    w,
    h,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="12" fill="#ffffff" stroke="${color}" stroke-width="2.5"/>
      <text x="${w / 2}" y="53" text-anchor="middle" font-size="25" font-family="Cambria Math, Georgia, IBM Plex Mono, serif" font-weight="700" fill="${color}">${escXml(clean)}</text>
    </svg>`,
  };
}

export const StickyEquationModal: React.FC<StickyEquationModalProps> = ({
  initialTab = 'sticky',
  onInsertStamp,
  onInsertText,
  onClose,
}) => {
  const [tab, setTab] = useState<'sticky' | 'equation'>(initialTab);
  const [title, setTitle] = useState('Key Point');
  const [body, setBody] = useState('Remember formula & units!\nRevise before exam.');
  const [themeId, setThemeId] = useState('yellow');
  const [expr, setExpr] = useState('x = (-b ± √(b² - 4ac)) / 2a');
  const [eqColor, setEqColor] = useState('#7c1627');

  const theme = STICKY_THEMES.find((t) => t.id === themeId) || STICKY_THEMES[0];
  const stickySvg = useMemo(() => buildStickySvg(title, body, theme), [title, body, theme]);
  const eqPack = useMemo(() => buildEquationSvg(expr, eqColor), [expr, eqColor]);

  return (
    <div className="no-print fixed right-4 top-16 z-[65] w-[390px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 bg-[#fcf3f5] px-4 py-3 dark:border-slate-800 dark:bg-[#3a1a20]">
        <div className="flex items-center gap-2">
          {tab === 'sticky' ? (
            <StickyNote className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
          ) : (
            <Sigma className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
          )}
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Sticky Notes &amp; Equations
          </h3>
        </div>
        <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/60 dark:hover:bg-slate-800">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3.5 text-xs">
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('sticky')}
            className={`rounded-lg py-1.5 font-semibold ${tab === 'sticky' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'}`}
          >
            Sticky Note
          </button>
          <button
            type="button"
            onClick={() => setTab('equation')}
            className={`rounded-lg py-1.5 font-semibold ${tab === 'equation' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'}`}
          >
            Equation Card
          </button>
        </div>

        {tab === 'sticky' ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-center rounded-xl bg-slate-50 p-2 dark:bg-slate-950">
              <img src={svgToDataUrl(stickySvg)} alt="Sticky note preview" className="h-40 w-auto" />
            </div>
            <div className="flex items-center gap-1.5">
              {STICKY_THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setThemeId(th.id)}
                  className={`h-7 flex-1 rounded-lg border-2 transition ${themeId === th.id ? 'scale-105 border-slate-900 dark:border-white' : 'border-transparent'}`}
                  style={{ backgroundColor: th.bg }}
                  title={th.id}
                />
              ))}
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title..."
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              placeholder="Write reminder or key note..."
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => onInsertStamp(svgToDataUrl(stickySvg), 260, 210, `Sticky: ${title}`)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#7c1627] py-2 font-bold text-white hover:bg-[#61111e]"
            >
              <Stamp className="h-4 w-4" />
              Stamp Sticky Note on Board
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex min-h-[78px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
              <img src={svgToDataUrl(eqPack.svg)} alt="Equation preview" className="max-h-16 max-w-full" />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                placeholder="Type formula or equation..."
              />
              <input
                type="color"
                value={eqColor}
                onChange={(e) => setEqColor(e.target.value)}
                className="h-8 w-8 cursor-pointer rounded border border-slate-200 p-0.5"
                title="Equation Color"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {EQ_CHIPS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setExpr((e) => e + ch)}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800"
                >
                  {ch}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {EQ_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setExpr(tpl.expr)}
                  className="rounded-md bg-[#fcf3f5] px-2 py-1 text-[10px] font-bold text-[#7c1627] hover:bg-[#f6dfe4] dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onInsertText(expr)}
                className="rounded-xl border border-slate-300 py-2 font-semibold hover:bg-slate-100 dark:border-slate-700"
              >
                Insert Text
              </button>
              <button
                type="button"
                onClick={() => onInsertStamp(svgToDataUrl(eqPack.svg), eqPack.w, eqPack.h, 'Equation Card')}
                className="flex items-center justify-center gap-1 rounded-xl bg-[#7c1627] py-2 font-bold text-white hover:bg-[#61111e]"
              >
                <Stamp className="h-3.5 w-3.5" />
                Stamp Card
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
