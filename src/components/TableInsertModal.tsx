import React, { useState } from 'react';
import { Plus, Stamp, Table2, Trash2, X } from 'lucide-react';
import { svgToDataUrl } from '../lib/inkEngine';

interface TableInsertModalProps {
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onInsertText: (text: string) => void;
  onClose: () => void;
}

const PRESETS: Array<{ label: string; title: string; headers: string[]; rows: string[][] }> = [
  {
    label: 'Speed vs Velocity',
    title: 'Difference: Speed vs Velocity',
    headers: ['Speed', 'Velocity'],
    rows: [
      ['Scalar quantity (magnitude only)', 'Vector quantity (magnitude + direction)'],
      ['Always positive or zero', 'Can be positive, negative, or zero'],
      ['Distance / Time', 'Displacement / Time'],
    ],
  },
  {
    label: 'AC vs DC',
    title: 'Difference: AC vs DC Current',
    headers: ['AC (Alternating)', 'DC (Direct)'],
    rows: [
      ['Reverses direction periodically', 'Flows in one constant direction'],
      ['Easy voltage step-up via transformer', 'Constant voltage, battery supply'],
      ['Frequency: 50 Hz / 60 Hz', 'Frequency: 0 Hz'],
    ],
  },
  {
    label: 'RAM vs ROM',
    title: 'Difference: RAM vs ROM',
    headers: ['RAM', 'ROM'],
    rows: [
      ['Volatile (lost on power off)', 'Non-volatile (permanent)'],
      ['Read and write memory', 'Read-only memory'],
      ['Stores active programs', 'Stores BIOS / startup firmware'],
    ],
  },
  {
    label: 'Mitosis vs Meiosis',
    title: 'Difference: Mitosis vs Meiosis',
    headers: ['Mitosis', 'Meiosis'],
    rows: [
      ['Produces 2 identical cells', 'Produces 4 haploid gametes'],
      ['One cell division', 'Two cell divisions'],
      ['Used for growth & repair', 'Used for sexual reproduction'],
    ],
  },
];

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildComparisonSvg(title: string, headers: string[], rows: string[][]): { svg: string; w: number; h: number } {
  const cols = headers.length;
  const colW = cols === 2 ? 270 : Math.max(160, Math.floor(600 / cols));
  const w = cols * colW + 24;
  const rowH = 44;
  const h = 64 + (rows.length + 1) * rowH + 10;

  const headSvg = headers
    .map(
      (hd, ci) =>
        `<rect x="${12 + ci * colW}" y="52" width="${colW}" height="${rowH}" fill="#7c1627" stroke="#ffffff" stroke-width="1.5"/>
         <text x="${12 + ci * colW + colW / 2}" y="79" text-anchor="middle" font-size="14" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="700" fill="#ffffff">${escapeXml(hd)}</text>`
    )
    .join('');

  const bodySvg = rows
    .map((r, ri) => {
      const y = 52 + (ri + 1) * rowH;
      const bg = ri % 2 === 0 ? '#ffffff' : '#f8fafc';
      return r
        .map(
          (cell, ci) =>
            `<rect x="${12 + ci * colW}" y="${y}" width="${colW}" height="${rowH}" fill="${bg}" stroke="#cbd5e1" stroke-width="1"/>
             <text x="${12 + ci * colW + 12}" y="${y + 26}" font-size="12" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" fill="#1e293b">${escapeXml(cell.slice(0, 38))}</text>`
        )
        .join('');
    })
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="12" fill="#ffffff" stroke="#7c1627" stroke-width="2"/>
    <text x="${w / 2}" y="34" text-anchor="middle" font-size="16" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="800" fill="#7c1627">${escapeXml(title)}</text>
    ${headSvg}
    ${bodySvg}
  </svg>`;

  return { svg, w, h };
}

export const TableInsertModal: React.FC<TableInsertModalProps> = ({
  onInsertStamp,
  onInsertText,
  onClose,
}) => {
  const [title, setTitle] = useState('Comparison / Difference Table');
  const [headers, setHeaders] = useState<string[]>(['Topic A', 'Topic B']);
  const [rows, setRows] = useState<string[][]>([
    ['', ''],
    ['', ''],
    ['', ''],
  ]);

  const setColCount = (cols: 2 | 3) => {
    setHeaders((prev) =>
      cols === 2 ? prev.slice(0, 2).concat(prev.length < 2 ? ['Topic B'] : []) : [...prev.slice(0, 2), prev[2] || 'Topic C']
    );
    setRows((prev) =>
      prev.map((r) => (cols === 2 ? [r[0] || '', r[1] || ''] : [r[0] || '', r[1] || '', r[2] || '']))
    );
  };

  const handleStamp = () => {
    const built = buildComparisonSvg(title, headers, rows);
    onInsertStamp(svgToDataUrl(built.svg), built.w, built.h, title);
    onClose();
  };

  const handleInsertText = () => {
    const sep = headers.map(() => '---').join(' | ');
    const lines = [
      title,
      headers.join(' | '),
      sep,
      ...rows.map((r) => r.join(' | ')),
    ];
    onInsertText('\n' + lines.join('\n') + '\n');
    onClose();
  };

  return (
    <div className="no-print fixed inset-3 z-[65] m-auto flex max-h-[88vh] max-w-[660px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Table2 className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Difference / Comparison Table Builder
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-2.5 flex flex-wrap gap-1.5 text-[11px]">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setTitle(p.title);
              setHeaders(p.headers);
              setRows(p.rows.map((r) => [...r]));
            }}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="mb-2.5 flex items-center gap-2 text-xs">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Table title…"
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
        />
        <div className="flex overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
          {([2, 3] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColCount(c)}
              className={`px-2.5 py-1.5 font-semibold ${
                headers.length === c ? 'bg-[#7c1627] text-white' : 'bg-white dark:bg-slate-800'
              }`}
            >
              {c} Col
            </button>
          ))}
        </div>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#7c1627] text-white">
              {headers.map((hd, ci) => (
                <th key={ci} className="p-1.5">
                  <input
                    type="text"
                    value={hd}
                    onChange={(e) =>
                      setHeaders((prev) => prev.map((x, i) => (i === ci ? e.target.value : x)))
                    }
                    className="w-full rounded bg-white/15 px-2 py-1 text-center font-bold text-white placeholder:text-white/60 outline-none"
                  />
                </th>
              ))}
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} className="border-t border-slate-200 dark:border-slate-700">
                {row.map((cell, ci) => (
                  <td key={ci} className="p-1.5">
                    <input
                      type="text"
                      value={cell}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r, rIdx) =>
                            rIdx === ri ? r.map((v, cIdx) => (cIdx === ci ? e.target.value : v)) : r
                          )
                        )
                      }
                      placeholder={`Point ${ri + 1}…`}
                      className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                    />
                  </td>
                ))}
                <td className="p-1 text-center">
                  <button
                    type="button"
                    onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== ri) : prev))}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete row"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => setRows((prev) => [...prev, headers.map(() => '')])}
          className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 font-medium hover:border-[#7c1627] dark:border-slate-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Row
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleInsertText}
            className="rounded-lg border border-slate-200 px-3 py-2 font-medium hover:border-[#7c1627] dark:border-slate-700"
          >
            Insert as Text
          </button>
          <button
            type="button"
            onClick={handleStamp}
            className="flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-4 py-2 font-semibold text-white hover:bg-[#61111e]"
          >
            <Stamp className="h-3.5 w-3.5" />
            Stamp Table on Board
          </button>
        </div>
      </div>
    </div>
  );
};
