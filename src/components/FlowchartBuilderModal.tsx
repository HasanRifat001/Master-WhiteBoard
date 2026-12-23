import React, { useMemo, useState } from 'react';
import { GitBranch, Plus, Stamp, Trash2, X } from 'lucide-react';
import { svgToDataUrl } from '../lib/inkEngine';

export type FlowNodeKind = 'start' | 'io' | 'process' | 'decision' | 'end';

interface FlowStep {
  id: string;
  kind: FlowNodeKind;
  label: string;
}

interface FlowchartBuilderModalProps {
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onClose: () => void;
}

const PRESETS: Record<string, FlowStep[]> = {
  'Even / Odd': [
    { id: '1', kind: 'start', label: 'Start' },
    { id: '2', kind: 'io', label: 'Input N' },
    { id: '3', kind: 'decision', label: 'N % 2 == 0?' },
    { id: '4', kind: 'io', label: 'Print Even / Odd' },
    { id: '5', kind: 'end', label: 'Stop' },
  ],
  'Sum of 2 Numbers': [
    { id: '1', kind: 'start', label: 'Start' },
    { id: '2', kind: 'io', label: 'Read A, B' },
    { id: '3', kind: 'process', label: 'Sum = A + B' },
    { id: '4', kind: 'io', label: 'Print Sum' },
    { id: '5', kind: 'end', label: 'End' },
  ],
  'Grade Check': [
    { id: '1', kind: 'start', label: 'Start' },
    { id: '2', kind: 'io', label: 'Input Marks' },
    { id: '3', kind: 'decision', label: 'Marks >= 80?' },
    { id: '4', kind: 'process', label: 'Grade = A+' },
    { id: '5', kind: 'end', label: 'End' },
  ],
};

function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFlowSvg(steps: FlowStep[]): { svg: string; w: number; h: number } {
  const w = 340;
  const gap = 28;
  const nodeH = 54;
  const padY = 24;
  const h = Math.max(180, padY * 2 + steps.length * nodeH + Math.max(0, steps.length - 1) * gap);
  const cx = w / 2;

  const shapes = steps
    .map((s, i) => {
      const y = padY + i * (nodeH + gap);
      const midY = y + nodeH / 2;
      const lbl = escXml(s.label.slice(0, 22));
      const arrow =
        i < steps.length - 1
          ? `<line x1="${cx}" y1="${y + nodeH}" x2="${cx}" y2="${y + nodeH + gap - 5}" stroke="#475569" stroke-width="2.2"/>
             <polygon points="${cx - 5},${y + nodeH + gap - 8} ${cx + 5},${y + nodeH + gap - 8} ${cx},${y + nodeH + gap}" fill="#475569"/>`
          : '';

      let body = '';
      if (s.kind === 'start' || s.kind === 'end') {
        body = `<rect x="${cx - 80}" y="${y + 5}" width="160" height="${nodeH - 10}" rx="22" fill="#fcf3f5" stroke="#7c1627" stroke-width="2.5"/>`;
      } else if (s.kind === 'io') {
        body = `<polygon points="${cx - 86},${y + nodeH - 4} ${cx - 68},${y + 4} ${cx + 96},${y + 4} ${cx + 78},${y + nodeH - 4}" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.3"/>`;
      } else if (s.kind === 'decision') {
        body = `<polygon points="${cx},${y - 2} ${cx + 96},${midY} ${cx},${y + nodeH + 2} ${cx - 96},${midY}" fill="#fefce8" stroke="#ca8a04" stroke-width="2.3"/>`;
      } else {
        body = `<rect x="${cx - 90}" y="${y + 4}" width="180" height="${nodeH - 8}" rx="6" fill="#ecfdf5" stroke="#15803d" stroke-width="2.3"/>`;
      }

      return `${body}
        <text x="${cx}" y="${midY + 4}" text-anchor="middle" font-size="12" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" fill="#0f172a">${lbl}</text>
        ${arrow}`;
    })
    .join('');

  return {
    w,
    h,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      ${shapes}
    </svg>`,
  };
}

function buildSingleNodeSvg(kind: FlowNodeKind | 'arrow' | 'arrowRight'): {
  svg: string;
  w: number;
  h: number;
  label: string;
} {
  if (kind === 'arrow') {
    return {
      w: 48,
      h: 72,
      label: 'Flow Arrow ↓',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="72" viewBox="0 0 48 72">
        <line x1="24" y1="6" x2="24" y2="56" stroke="#334155" stroke-width="3.5" stroke-linecap="square"/>
        <polygon points="14,50 34,50 24,66" fill="#334155"/>
      </svg>`,
    };
  }
  if (kind === 'arrowRight') {
    return {
      w: 76,
      h: 40,
      label: 'Flow Arrow →',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="76" height="40" viewBox="0 0 76 40">
        <line x1="6" y1="20" x2="58" y2="20" stroke="#334155" stroke-width="3.5" stroke-linecap="square"/>
        <polygon points="52,10 52,30 70,20" fill="#334155"/>
      </svg>`,
    };
  }
  if (kind === 'start' || kind === 'end') {
    const txt = kind === 'start' ? 'Start' : 'End';
    return {
      w: 170,
      h: 56,
      label: `Flow ${txt}`,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="170" height="56" viewBox="0 0 170 56">
        <rect x="4" y="4" width="162" height="48" rx="24" fill="#fcf3f5" stroke="#7c1627" stroke-width="3"/>
        <text x="85" y="33" text-anchor="middle" font-size="14" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" fill="#0f172a">${txt}</text>
      </svg>`,
    };
  }
  if (kind === 'io') {
    return {
      w: 184,
      h: 56,
      label: 'Flow I/O',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="184" height="56" viewBox="0 0 184 56">
        <polygon points="4,50 22,6 180,6 162,50" fill="#eff6ff" stroke="#1d4ed8" stroke-width="3"/>
        <text x="92" y="33" text-anchor="middle" font-size="13" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" fill="#0f172a">Input / Output</text>
      </svg>`,
    };
  }
  if (kind === 'decision') {
    return {
      w: 186,
      h: 78,
      label: 'Flow Decision',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="186" height="78" viewBox="0 0 186 78">
        <polygon points="93,4 182,39 93,74 4,39" fill="#fefce8" stroke="#ca8a04" stroke-width="3"/>
        <text x="93" y="44" text-anchor="middle" font-size="13" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" fill="#0f172a">Condition?</text>
      </svg>`,
    };
  }
  return {
    w: 182,
    h: 56,
    label: 'Flow Process',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="182" height="56" viewBox="0 0 182 56">
      <rect x="4" y="4" width="174" height="48" rx="4" fill="#ecfdf5" stroke="#15803d" stroke-width="3"/>
      <text x="91" y="33" text-anchor="middle" font-size="13" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" fill="#0f172a">Process</text>
    </svg>`,
  };
}

export const FlowchartBuilderModal: React.FC<FlowchartBuilderModalProps> = ({
  onInsertStamp,
  onClose,
}) => {
  const [steps, setSteps] = useState<FlowStep[]>(PRESETS['Even / Odd']);
  const [newKind, setNewKind] = useState<FlowNodeKind>('process');
  const [newLabel, setNewLabel] = useState('Step Action');

  const { svg, w, h } = useMemo(() => buildFlowSvg(steps), [steps]);

  const addStep = () => {
    if (!newLabel.trim()) return;
    setSteps((prev) => [
      ...prev,
      { id: String(Date.now()), kind: newKind, label: newLabel.trim() },
    ]);
    setNewLabel('');
  };

  return (
    <div className="no-print fixed right-4 top-16 z-[65] flex max-h-[86vh] w-[420px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 bg-[#fcf3f5] px-4 py-3 dark:border-slate-800 dark:bg-[#3a1a20]">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Flowchart Builder (ICT)
          </h3>
        </div>
        <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/60 dark:hover:bg-slate-800">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="thin-scroll flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
        {/* Presets */}
        <div className="flex flex-wrap gap-1">
          {Object.keys(PRESETS).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setSteps(PRESETS[name].map((s, i) => ({ ...s, id: `${Date.now()}-${i}` })))}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {name}
            </button>
          ))}
        </div>

        {/* Live Preview */}
        <div className="flex max-h-[210px] justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
          <img src={svgToDataUrl(svg)} alt="Flowchart preview" className="h-auto max-w-full" />
        </div>

        {/* Step Editor */}
        <div className="space-y-1.5">
          {steps.map((s, idx) => (
            <div key={s.id} className="flex items-center gap-1.5">
              <select
                value={s.kind}
                onChange={(e) =>
                  setSteps((prev) =>
                    prev.map((x) =>
                      x.id === s.id ? { ...x, kind: e.target.value as FlowNodeKind } : x
                    )
                  )
                }
                className="w-24 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="start">Start</option>
                <option value="io">Input/Out</option>
                <option value="process">Process</option>
                <option value="decision">Decision</option>
                <option value="end">End</option>
              </select>
              <input
                type="text"
                value={s.label}
                onChange={(e) =>
                  setSteps((prev) =>
                    prev.map((x) => (x.id === s.id ? { ...x, label: e.target.value } : x))
                  )
                }
                className="min-w-0 flex-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                disabled={steps.length <= 1}
                onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Add Node */}
        <div className="flex gap-1.5">
          <select
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as FlowNodeKind)}
            className="w-24 rounded-md border border-slate-200 bg-white px-1.5 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="start">Start</option>
            <option value="io">Input/Out</option>
            <option value="process">Process</option>
            <option value="decision">Decision</option>
            <option value="end">End</option>
          </select>
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="New block label..."
            onKeyDown={(e) => e.key === 'Enter' && addStep()}
            className="min-w-0 flex-1 rounded-md border border-slate-200 px-2 py-1.5 text-[11px] outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="button"
            onClick={addStep}
            className="flex items-center gap-1 rounded-md border border-[#7c1627] px-2.5 py-1.5 text-[11px] font-semibold text-[#7c1627] hover:bg-[#fcf3f5]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        <button
          type="button"
          onClick={() => onInsertStamp(svgToDataUrl(svg), w, h, 'Flowchart')}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#7c1627] py-2 font-bold text-white shadow hover:bg-[#61111e]"
        >
          <Stamp className="h-4 w-4" />
          Stamp Full Flowchart
        </button>

        {/* Individual Editable Shapes — place separately & drag/resize freely */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 dark:border-slate-700 dark:bg-slate-800/50">
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Or Add Separate Movable Shapes
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['start', '⬭ Start'],
                ['io', '▱ Input/Out'],
                ['process', '▭ Process'],
                ['decision', '◇ Decision'],
                ['end', '⬭ End'],
                ['arrow', '↓ Arrow'],
                ['arrowRight', '→ Arrow'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  const node = buildSingleNodeSvg(k);
                  onInsertStamp(svgToDataUrl(node.svg), node.w, node.h, node.label);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-800 shadow-sm transition hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
