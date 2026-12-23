import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Search, X } from 'lucide-react';
import { CONSTANTS, PhysicalConstant } from '../../lib/fx991ex/constants';
import { CONV_CATEGORIES, convertUnit } from '../../lib/fx991ex/conversions';
import { CalcAppMode, MENU_APPS } from './keyLayout';

export const MenuScreen: React.FC<{
  currentMode: CalcAppMode;
  onSelect: (mode: CalcAppMode) => void;
}> = ({ currentMode, onSelect }) => (
  <div className="space-y-1 font-mono text-[#142014]">
    <div className="text-center text-[9px] font-bold tracking-[0.2em] opacity-80">— MENU (1–12) —</div>
    <div className="grid grid-cols-4 gap-1">
      {MENU_APPS.map((app) => (
        <button
          key={app.mode}
          type="button"
          onClick={() => onSelect(app.mode)}
          className={`flex flex-col items-center rounded border px-1 py-1 text-center transition ${
            currentMode === app.mode
              ? 'border-[#142014] bg-[#142014] text-[#c7d4b8]'
              : 'border-[#182418]/25 bg-[#182418]/10 hover:bg-[#182418]/20'
          }`}
        >
          <span className="text-[10px] font-bold leading-none">{app.icon}</span>
          <span className="mt-0.5 text-[7px] font-semibold leading-tight">{app.name}</span>
        </button>
      ))}
    </div>
  </div>
);

export const ConstantsOverlay: React.FC<{
  onInsert: (c: PhysicalConstant) => void;
  onClose: () => void;
}> = ({ onInsert, onClose }) => {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('All');
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(CONSTANTS.map((c) => c.category)))],
    []
  );
  const filtered = useMemo(
    () =>
      CONSTANTS.filter((c) => {
        const matchCat = cat === 'All' || c.category === cat;
        const q = search.trim().toLowerCase();
        return (
          matchCat &&
          (!q ||
            c.name.toLowerCase().includes(q) ||
            c.symbol.toLowerCase().includes(q) ||
            c.unit.toLowerCase().includes(q))
        );
      }),
    [search, cat]
  );

  return (
    <div className="absolute inset-0 z-20 flex flex-col rounded-xl border border-slate-600 bg-[#1a1f24] p-2.5 text-slate-100">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-bold tracking-wider text-amber-300">
          47 PHYSICAL CONSTANTS
        </span>
        <button type="button" onClick={onClose} className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1">
        <Search className="h-3 w-3 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search c, h, Avogadro, e..."
          className="w-full bg-transparent text-[11px] text-white outline-none"
        />
      </div>
      <div className="mb-2 flex flex-wrap gap-1">
        {categories.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setCat(k)}
            className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${
              cat === k ? 'bg-[#7c1627] text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
        {filtered.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onInsert(c)}
            className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900/90 px-2 py-1.5 text-left hover:border-amber-400/50 hover:bg-slate-800"
          >
            <div>
              <div className="text-[11px] font-semibold text-white">
                <span className="mr-1.5 rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[10px] text-amber-300">
                  {c.symbol}
                </span>
                {c.name}
              </div>
              <div className="text-[9px] text-slate-400">{c.category}</div>
            </div>
            <div className="text-right font-mono text-[10px] text-emerald-300">
              <div>{c.value.toExponential(4)}</div>
              <div className="text-[8px] text-slate-400">{c.unit}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export const EngineerConverterOverlay: React.FC<{
  onInsertValue: (val: string) => void;
  onClose: () => void;
}> = ({ onInsertValue, onClose }) => {
  const [catIdx, setCatIdx] = useState(0);
  const cat = CONV_CATEGORIES[catIdx];
  const [fromUnit, setFromUnit] = useState(cat.units[0].label);
  const [toUnit, setToUnit] = useState(cat.units[1]?.label || cat.units[0].label);
  const [valStr, setValStr] = useState('1');

  const changeCat = (idx: number) => {
    setCatIdx(idx);
    const next = CONV_CATEGORIES[idx];
    setFromUnit(next.units[0].label);
    setToUnit(next.units[1]?.label || next.units[0].label);
  };

  const num = parseFloat(valStr);
  const converted = Number.isFinite(num) ? convertUnit(num, fromUnit, toUnit, cat) : NaN;
  const formatted = Number.isFinite(converted) ? parseFloat(converted.toPrecision(10)).toString() : '—';

  return (
    <div className="absolute inset-0 z-20 flex flex-col rounded-xl border border-slate-600 bg-[#1a1f24] p-2.5 text-slate-100">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-bold tracking-wider text-sky-300">
          CONV+ ENGINEERING ({CONV_CATEGORIES.length} Cats)
        </span>
        <button type="button" onClick={onClose} className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mb-2 flex flex-wrap gap-1">
        {CONV_CATEGORIES.map((c, i) => (
          <button
            key={c.name}
            type="button"
            onClick={() => changeCat(i)}
            className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${
              catIdx === i ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {c.name.replace('Electrical: ', 'E:')}
          </button>
        ))}
      </div>
      <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-900 p-2.5">
        <div className="flex items-center gap-2">
          <input
            value={valStr}
            onChange={(e) => setValStr(e.target.value)}
            type="number"
            className="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-sm text-white outline-none focus:border-sky-400"
          />
          <select
            value={fromUnit}
            onChange={(e) => setFromUnit(e.target.value)}
            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-xs text-white"
          >
            {cat.units.map((u) => (
              <option key={u.label} value={u.label}>{u.label}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFromUnit(toUnit);
              setToUnit(fromUnit);
            }}
            className="flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] text-sky-300 hover:bg-slate-700"
          >
            <ArrowLeftRight className="h-3 w-3" /> Swap
          </button>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex-1 rounded border border-emerald-500/40 bg-emerald-950/30 px-2 py-1.5 font-mono text-base font-bold text-emerald-300">
            {formatted}
          </div>
          <select
            value={toUnit}
            onChange={(e) => setToUnit(e.target.value)}
            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-xs text-white"
          >
            {cat.units.map((u) => (
              <option key={u.label} value={u.label}>{u.label}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            if (formatted !== '—') onInsertValue(formatted);
          }}
          className="w-full rounded-lg bg-[#7c1627] py-1.5 text-xs font-semibold text-white hover:bg-[#991b30]"
        >
          Use {formatted} in Calculator
        </button>
      </div>
    </div>
  );
};
