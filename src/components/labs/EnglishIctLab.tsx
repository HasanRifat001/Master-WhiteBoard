import React, { useState } from 'react';
import { Square, Volume2, X } from 'lucide-react';
import { PaperTemplate } from '../../types';
import { svgToDataUrl } from '../../lib/inkEngine';

interface EnglishIctLabProps {
  panel: 'english' | 'ict';
  noteText: string;
  onSetTemplate: (tpl: PaperTemplate) => void;
  onInsertText: (text: string) => void;
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onClose: () => void;
}

const ICT_STAMPS = [
  {
    id: 'terminator',
    label: 'Start / End',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="68" viewBox="0 0 180 68"><rect x="4" y="4" width="172" height="60" rx="30" fill="#fcf3f5" stroke="#7c1627" stroke-width="2.5"/><text x="90" y="39" text-anchor="middle" font-size="14" font-family="Plus Jakarta Sans,sans-serif" font-weight="600" fill="#7c1627">START / END</text></svg>`,
    w: 180,
    h: 68,
  },
  {
    id: 'process',
    label: 'Process',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="72" viewBox="0 0 180 72"><rect x="4" y="4" width="172" height="64" rx="6" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.5"/><text x="90" y="41" text-anchor="middle" font-size="14" font-family="Plus Jakarta Sans,sans-serif" font-weight="600" fill="#1e3a8a">PROCESS</text></svg>`,
    w: 180,
    h: 72,
  },
  {
    id: 'decision',
    label: 'Decision',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="170" height="106" viewBox="0 0 170 106"><polygon points="85,6 164,53 85,100 6,53" fill="#fefce8" stroke="#d97706" stroke-width="2.5"/><text x="85" y="58" text-anchor="middle" font-size="13" font-family="Plus Jakarta Sans,sans-serif" font-weight="600" fill="#92400e">Condition?</text></svg>`,
    w: 170,
    h: 106,
  },
  {
    id: 'io',
    label: 'Input / Output',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="185" height="72" viewBox="0 0 185 72"><polygon points="28,6 179,6 157,66 6,66" fill="#ecfdf5" stroke="#15803d" stroke-width="2.5"/><text x="92" y="41" text-anchor="middle" font-size="13" font-family="Plus Jakarta Sans,sans-serif" font-weight="600" fill="#14532d">INPUT / OUTPUT</text></svg>`,
    w: 185,
    h: 72,
  },
  {
    id: 'router',
    label: 'Router',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="130" height="90" viewBox="0 0 130 90"><rect x="12" y="34" width="106" height="40" rx="8" fill="#f8fafc" stroke="#1e293b" stroke-width="2.5"/><line x1="34" y1="34" x2="26" y2="10" stroke="#1e293b" stroke-width="3"/><line x1="96" y1="34" x2="104" y2="10" stroke="#1e293b" stroke-width="3"/><circle cx="34" cy="54" r="4" fill="#16a34a"/><circle cx="52" cy="54" r="4" fill="#16a34a"/><text x="65" y="86" text-anchor="middle" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="600">Router</text></svg>`,
    w: 130,
    h: 90,
  },
  {
    id: 'server',
    label: 'Server',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect x="24" y="10" width="72" height="28" rx="4" fill="#e2e8f0" stroke="#1e293b" stroke-width="2"/><rect x="24" y="42" width="72" height="28" rx="4" fill="#e2e8f0" stroke="#1e293b" stroke-width="2"/><rect x="24" y="74" width="72" height="28" rx="4" fill="#e2e8f0" stroke="#1e293b" stroke-width="2"/><circle cx="38" cy="24" r="3.5" fill="#16a34a"/><circle cx="38" cy="56" r="3.5" fill="#16a34a"/><circle cx="38" cy="88" r="3.5" fill="#7c1627"/><text x="60" y="116" text-anchor="middle" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="600">Server</text></svg>`,
    w: 120,
    h: 120,
  },
  {
    id: 'pc',
    label: 'Client PC',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="130" height="105" viewBox="0 0 130 105"><rect x="18" y="10" width="94" height="60" rx="5" fill="#f1f5f9" stroke="#1e293b" stroke-width="2.5"/><rect x="26" y="18" width="78" height="44" fill="#dbeafe"/><line x1="65" y1="70" x2="65" y2="86" stroke="#1e293b" stroke-width="4"/><line x1="40" y1="86" x2="90" y2="86" stroke="#1e293b" stroke-width="4"/><text x="65" y="102" text-anchor="middle" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="600">Client PC</text></svg>`,
    w: 130,
    h: 105,
  },
  {
    id: 'andgate',
    label: 'AND Gate',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90" viewBox="0 0 160 90"><line x1="10" y1="30" x2="48" y2="30" stroke="#1e293b" stroke-width="2.5"/><line x1="10" y1="60" x2="48" y2="60" stroke="#1e293b" stroke-width="2.5"/><path d="M 48 16 L 86 16 A 29 29 0 0 1 86 74 L 48 74 Z" fill="#fff" stroke="#7c1627" stroke-width="2.5"/><line x1="115" y1="45" x2="152" y2="45" stroke="#1e293b" stroke-width="2.5"/><text x="76" y="49" text-anchor="middle" font-size="11" font-weight="700" fill="#7c1627">AND</text></svg>`,
    w: 160,
    h: 90,
  },
];

export const EnglishIctLab: React.FC<EnglishIctLabProps> = ({
  panel,
  noteText,
  onSetTemplate,
  onInsertText,
  onInsertStamp,
  onClose,
}) => {
  const [speaking, setSpeaking] = useState(false);

  const toggleSpeak = () => {
    if (!('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = noteText.trim() || 'Welcome to Master Whiteboard English practice.';
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  if (panel === 'english') {
    return (
      <div className="no-print fixed right-4 top-28 z-40 w-[340px] max-w-[calc(100vw-32px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            English Writing & Speech
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleSpeak}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-md bg-[#7c1627] px-3 py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
        >
          {speaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          {speaking ? 'Stop Reading' : 'Read Note Aloud'}
        </button>

        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            Writing Paper
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onSetTemplate('english4')}
              className="rounded-md border border-slate-200 px-2.5 py-2 text-xs hover:border-[#7c1627] dark:border-slate-700"
            >
              4-Line Handwriting
            </button>
            <button
              type="button"
              onClick={() => onSetTemplate('ruled')}
              className="rounded-md border border-slate-200 px-2.5 py-2 text-xs hover:border-[#7c1627] dark:border-slate-700"
            >
              Ruled Paper
            </button>
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            Insert Template
          </p>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() =>
                onInsertText(
                  'Aa  Bb  Cc  Dd  Ee  Ff  Gg  Hh  Ii  Jj  Kk  Ll  Mm\nNn  Oo  Pp  Qq  Rr  Ss  Tt  Uu  Vv  Ww  Xx  Yy  Zz\n'
                )
              }
              className="block w-full rounded-md border border-slate-200 px-3 py-2 text-left text-xs hover:border-[#7c1627] dark:border-slate-700"
            >
              Alphabet Practice Sheet
            </button>
            <button
              type="button"
              onClick={() =>
                onInsertText(
                  '\nDate: ____________\nTo: ____________\nSubject: ____________\n\nDear Sir / Madam,\n\n[Body paragraph]\n\nSincerely,\n[Your Name]\n'
                )
              }
              className="block w-full rounded-md border border-slate-200 px-3 py-2 text-left text-xs hover:border-[#7c1627] dark:border-slate-700"
            >
              Formal Letter Outline
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="no-print fixed right-4 top-28 z-40 w-[360px] max-w-[calc(100vw-32px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          ICT Flowchart & Network Stamps
        </h3>
        <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {ICT_STAMPS.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => onInsertStamp(svgToDataUrl(st.svg), st.w, st.h, st.label)}
            className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700 transition hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <img src={svgToDataUrl(st.svg)} alt={st.label} className="h-12 w-full object-contain" />
            <span className="font-medium">{st.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
