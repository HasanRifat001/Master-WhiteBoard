import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { svgToDataUrl } from '../../lib/inkEngine';

interface PhysicsLabProps {
  panel: 'vectors' | 'circuit' | 'optics';
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onClose: () => void;
}

interface ForceVec {
  id: string;
  label: string;
  mag: number;
  angle: number;
  color: string;
}

export const PhysicsLab: React.FC<PhysicsLabProps> = ({
  panel,
  onInsertStamp,
  onClose,
}) => {
  // Vectors state
  const [vectors, setVectors] = useState<ForceVec[]>([
    { id: 'v1', label: 'F₁', mag: 60, angle: 25, color: '#1d4ed8' },
    { id: 'v2', label: 'F₂', mag: 45, angle: 115, color: '#15803d' },
  ]);

  // Circuit state
  const [voltage, setVoltage] = useState(12);
  const [resistance, setResistance] = useState(6);
  const [closed, setClosed] = useState(true);

  // Optics state
  const [lensType, setLensType] = useState<'convex' | 'concave'>('convex');
  const [focal, setFocal] = useState(60);
  const [objDist, setObjDist] = useState(120);

  if (panel === 'vectors') {
    const sumFx = vectors.reduce(
      (s, v) => s + v.mag * Math.cos((v.angle * Math.PI) / 180),
      0
    );
    const sumFy = vectors.reduce(
      (s, v) => s + v.mag * Math.sin((v.angle * Math.PI) / 180),
      0
    );
    const resultant = Math.hypot(sumFx, sumFy);
    const resAngle = (Math.atan2(sumFy, sumFx) * 180) / Math.PI;
    const maxMag = Math.max(80, resultant, ...vectors.map((v) => v.mag));
    const scale = 105 / maxMag;
    const cx = 170;
    const cy = 135;

    const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="260" viewBox="0 0 340 260">
      <rect width="340" height="260" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
      <line x1="20" y1="${cy}" x2="320" y2="${cy}" stroke="#cbd5e1"/>
      <line x1="${cx}" y1="18" x2="${cx}" y2="245" stroke="#cbd5e1"/>
      ${vectors
        .map((v) => {
          const rad = (v.angle * Math.PI) / 180;
          const x2 = cx + v.mag * Math.cos(rad) * scale;
          const y2 = cy - v.mag * Math.sin(rad) * scale;
          return `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${v.color}" stroke-width="3" stroke-linecap="round"/>
          <circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="4" fill="${v.color}"/>
          <text x="${(x2 + 6).toFixed(1)}" y="${(y2 - 4).toFixed(1)}" font-size="11" font-weight="700" fill="${v.color}">${v.label} (${v.mag}N)</text>`;
        })
        .join('')}
      <line x1="${cx}" y1="${cy}" x2="${(cx + sumFx * scale).toFixed(1)}" y2="${(cy - sumFy * scale).toFixed(1)}" stroke="#c92a2a" stroke-width="3.5" stroke-dasharray="5 3"/>
      <text x="14" y="242" font-size="11" font-family="monospace" fill="#14213d">R = ${resultant.toFixed(1)} N @ ${resAngle.toFixed(1)}°</text>
    </svg>`;

    return (
      <div className="no-print fixed right-4 top-28 z-40 w-[380px] max-w-[calc(100vw-32px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Force Vector Lab
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <img src={svgToDataUrl(svgStr)} alt="Force vector diagram" className="block w-full" />
        </div>

        <div className="thin-scroll mb-3 max-h-40 space-y-2 overflow-y-auto pr-1">
          {vectors.map((v, i) => (
            <div key={v.id} className="flex items-center gap-2 text-xs">
              <span className="w-6 font-mono font-semibold" style={{ color: v.color }}>
                {v.label}
              </span>
              <input
                type="number"
                min={5}
                max={200}
                value={v.mag}
                onChange={(e) =>
                  setVectors(vectors.map((x) => (x.id === v.id ? { ...x, mag: Number(e.target.value) } : x)))
                }
                className="w-16 rounded border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <span className="text-slate-400">N</span>
              <input
                type="number"
                min={-180}
                max={360}
                value={v.angle}
                onChange={(e) =>
                  setVectors(vectors.map((x) => (x.id === v.id ? { ...x, angle: Number(e.target.value) } : x)))
                }
                className="w-16 rounded border border-slate-200 px-1.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <span className="text-slate-400">°</span>
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => setVectors(vectors.filter((x) => x.id !== v.id))}
                  className="ml-auto text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="mb-3 flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-300">
          <span className="tabular-nums">ΣFx = {sumFx.toFixed(1)} N</span>
          <span className="tabular-nums">ΣFy = {sumFy.toFixed(1)} N</span>
          <span className="tabular-nums font-semibold text-[#c92a2a]">R = {resultant.toFixed(1)} N</span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setVectors((v) => [
                ...v,
                {
                  id: `v${Date.now()}`,
                  label: `F${v.length + 1}`,
                  mag: 40,
                  angle: (v.length * 60) % 360,
                  color: '#d97706',
                },
              ])
            }
            className="flex items-center gap-1 rounded-md border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Vector
          </button>
          <button
            type="button"
            onClick={() => onInsertStamp(svgToDataUrl(svgStr), 340, 260, 'Force Vectors')}
            className="flex-1 rounded-md bg-[#7c1627] px-3 py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
          >
            Insert Diagram
          </button>
        </div>
      </div>
    );
  }

  if (panel === 'circuit') {
    const current = closed ? voltage / Math.max(1, resistance) : 0;
    const power = voltage * current;
    const glow = Math.min(1, power / 48);

    const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220" viewBox="0 0 360 220">
      <rect width="360" height="220" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
      <path d="M 60 55 L 60 175 L 300 175 L 300 55 L 220 55" fill="none" stroke="#1e293b" stroke-width="2.5"/>
      <line x1="60" y1="55" x2="120" y2="55" stroke="#1e293b" stroke-width="2.5"/>
      <!-- Switch -->
      <circle cx="120" cy="55" r="4" fill="#7c1627"/>
      <circle cx="165" cy="55" r="4" fill="#7c1627"/>
      <line x1="120" y1="55" x2="${closed ? 165 : 158}" y2="${closed ? 55 : 32}" stroke="#c92a2a" stroke-width="3"/>
      <line x1="165" y1="55" x2="220" y2="55" stroke="#1e293b" stroke-width="2.5"/>
      <!-- Battery -->
      <line x1="44" y1="108" x2="76" y2="108" stroke="#1e293b" stroke-width="3.5"/>
      <line x1="50" y1="120" x2="70" y2="120" stroke="#1e293b" stroke-width="2"/>
      <text x="16" y="118" font-size="11" font-family="monospace" fill="#14213d">${voltage}V</text>
      <!-- Bulb -->
      <circle cx="300" cy="115" r="22" fill="${closed ? `rgba(250, 204, 21, ${(0.2 + glow * 0.75).toFixed(2)})` : '#f1f5f9'}" stroke="#1e293b" stroke-width="2"/>
      <path d="M 290 115 Q 295 103 300 115 T 310 115" fill="none" stroke="#78350f" stroke-width="2"/>
      <!-- Ammeter -->
      <circle cx="180" cy="175" r="20" fill="#fcf3f5" stroke="#7c1627" stroke-width="2"/>
      <text x="180" y="179" text-anchor="middle" font-size="12" font-weight="700" fill="#7c1627">A</text>
      <text x="180" y="208" text-anchor="middle" font-size="11" font-family="monospace" fill="#14213d">${current.toFixed(2)} A · ${power.toFixed(1)} W · R=${resistance}Ω</text>
    </svg>`;

    return (
      <div className="no-print fixed right-4 top-28 z-40 w-[380px] max-w-[calc(100vw-32px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Ohm&apos;s Law Circuit Lab
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <img src={svgToDataUrl(svgStr)} alt="Circuit simulator" className="block w-full" />
        </div>

        <div className="mb-3 space-y-2.5 text-xs">
          <label className="block">
            <div className="flex justify-between">
              <span>Battery Voltage (V)</span>
              <span className="tabular-nums font-mono font-semibold">{voltage} V</span>
            </div>
            <input
              type="range"
              min={1}
              max={24}
              value={voltage}
              onChange={(e) => setVoltage(Number(e.target.value))}
              className="w-full accent-[#7c1627]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between">
              <span>Rheostat Resistance (R)</span>
              <span className="tabular-nums font-mono font-semibold">{resistance} Ω</span>
            </div>
            <input
              type="range"
              min={1}
              max={30}
              value={resistance}
              onChange={(e) => setResistance(Number(e.target.value))}
              className="w-full accent-[#7c1627]"
            />
          </label>

          <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 font-mono dark:bg-slate-800">
            <span className="tabular-nums">I = V / R = <b>{current.toFixed(2)} A</b></span>
            <button
              type="button"
              onClick={() => setClosed((c) => !c)}
              className={`rounded px-2.5 py-1 text-[11px] font-semibold text-white ${
                closed ? 'bg-emerald-700' : 'bg-slate-500'
              }`}
            >
              Switch: {closed ? 'CLOSED' : 'OPEN'}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onInsertStamp(svgToDataUrl(svgStr), 360, 220, 'Circuit Diagram')}
          className="w-full rounded-md bg-[#7c1627] px-3 py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
        >
          Insert Circuit Diagram
        </button>
      </div>
    );
  }

  // Ray Optics Lab
  const f = lensType === 'convex' ? focal : -focal;
  const u = -objDist;
  const v = (f * u) / (f + u);
  const mag = v / u;
  const lx = 180;
  const ly = 115;
  const objX = lx + u * 0.7;
  const objH = 38;
  const imgX = Math.max(12, Math.min(348, lx + v * 0.7));
  const imgH = Math.max(-78, Math.min(78, objH * mag));
  const focalPx = focal * 0.7;

  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="230" viewBox="0 0 360 230">
    <rect width="360" height="230" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
    <line x1="12" y1="${ly}" x2="348" y2="${ly}" stroke="#64748b" stroke-dasharray="4 3"/>
    <ellipse cx="${lx}" cy="${ly}" rx="${lensType === 'convex' ? 10 : 4}" ry="85" fill="rgba(186,230,253,0.65)" stroke="#0284c7" stroke-width="2"/>
    <circle cx="${lx - focalPx}" cy="${ly}" r="3" fill="#7c1627"/>
    <circle cx="${lx + focalPx}" cy="${ly}" r="3" fill="#7c1627"/>
    <text x="${lx - focalPx - 4}" y="${ly + 14}" font-size="10" font-family="monospace">F</text>
    <text x="${lx + focalPx - 4}" y="${ly + 14}" font-size="10" font-family="monospace">F'</text>
    <!-- Object arrow -->
    <line x1="${objX}" y1="${ly}" x2="${objX}" y2="${ly - objH}" stroke="#15803d" stroke-width="3"/>
    <!-- Rays -->
    <line x1="${objX}" y1="${ly - objH}" x2="${lx}" y2="${ly - objH}" stroke="#c92a2a" stroke-width="1.5"/>
    <line x1="${lx}" y1="${ly - objH}" x2="${imgX}" y2="${ly - imgH}" stroke="#c92a2a" stroke-width="1.5" ${v < 0 ? 'stroke-dasharray="4 3"' : ''}/>
    <line x1="${objX}" y1="${ly - objH}" x2="${imgX}" y2="${ly - imgH}" stroke="#1d4ed8" stroke-width="1.5"/>
    <!-- Image arrow -->
    <line x1="${imgX}" y1="${ly}" x2="${imgX}" y2="${ly - imgH}" stroke="#7c1627" stroke-width="3" ${v < 0 ? 'stroke-dasharray="4 2"' : ''}/>
    <text x="14" y="218" font-size="10" font-family="monospace" fill="#14213d">v=${Number.isFinite(v) ? v.toFixed(1) : '∞'}  m=${Number.isFinite(mag) ? mag.toFixed(2) : '∞'} (${v > 0 ? 'Real' : 'Virtual'})</text>
  </svg>`;

  return (
    <div className="no-print fixed right-4 top-28 z-40 w-[380px] max-w-[calc(100vw-32px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Thin Lens Ray Optics
        </h3>
        <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-2 flex gap-1.5">
        {(['convex', 'concave'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setLensType(k)}
            className={`flex-1 rounded-md border py-1.5 text-xs font-medium capitalize ${
              lensType === k
                ? 'border-[#7c1627] bg-[#7c1627] text-white'
                : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            {k} Lens
          </button>
        ))}
      </div>

      <div className="mb-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <img src={svgToDataUrl(svgStr)} alt="Ray optics diagram" className="block w-full" />
      </div>

      <div className="mb-3 space-y-2 text-xs">
        <label className="block">
          <div className="flex justify-between">
            <span>Focal Length (f)</span>
            <span className="tabular-nums font-mono">{focal} cm</span>
          </div>
          <input
            type="range"
            min={30}
            max={95}
            value={focal}
            onChange={(e) => setFocal(Number(e.target.value))}
            className="w-full accent-[#7c1627]"
          />
        </label>
        <label className="block">
          <div className="flex justify-between">
            <span>Object Distance (u)</span>
            <span className="tabular-nums font-mono">{objDist} cm</span>
          </div>
          <input
            type="range"
            min={25}
            max={210}
            value={objDist}
            onChange={(e) => setObjDist(Number(e.target.value))}
            className="w-full accent-[#7c1627]"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() => onInsertStamp(svgToDataUrl(svgStr), 360, 230, 'Ray Optics')}
        className="w-full rounded-md bg-[#7c1627] px-3 py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
      >
        Insert Ray Diagram
      </button>
    </div>
  );
};
