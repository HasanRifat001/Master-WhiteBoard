import React, { useState } from 'react';
import { BarChart3, RotateCcw, Shuffle, Users, X } from 'lucide-react';

interface StudentToolsProps {
  onClose: () => void;
}

const DEFAULT_NAMES = [
  'Arafat', 'Nusrat', 'Tanvir', 'Sadia', 'Rafi', 'Mehedi', 'Farzana', 'Samiul',
];

export const StudentTools: React.FC<StudentToolsProps> = ({ onClose }) => {
  const [tab, setTab] = useState<'picker' | 'poll'>('picker');
  const [namesText, setNamesText] = useState(DEFAULT_NAMES.join(', '));
  const [picked, setPicked] = useState<string | null>(null);
  const [used, setUsed] = useState<string[]>([]);

  const [question, setQuestion] = useState('Which law states F = ma?');
  const [votes, setVotes] = useState<Record<'A' | 'B' | 'C' | 'D', number>>({
    A: 0,
    B: 0,
    C: 0,
    D: 0,
  });

  const allNames = namesText
    .split(/[\n,]+/)
    .map((n) => n.trim())
    .filter(Boolean);

  const pickRandom = () => {
    if (!allNames.length) return;
    let pool = allNames.filter((n) => !used.includes(n));
    if (!pool.length) {
      pool = allNames;
      setUsed([]);
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setPicked(chosen);
    setUsed((prev) => (prev.includes(chosen) ? prev : [...prev, chosen]));
  };

  const totalVotes = votes.A + votes.B + votes.C + votes.D;

  return (
    <div className="no-print fixed right-4 top-20 z-[60] w-[360px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#7c1627]" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Classroom Engagement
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

      <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-xs dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab('picker')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
            tab === 'picker'
              ? 'bg-[#7c1627] text-white'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Shuffle className="h-3.5 w-3.5" />
          Random Picker
        </button>
        <button
          type="button"
          onClick={() => setTab('poll')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
            tab === 'poll'
              ? 'bg-[#7c1627] text-white'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Quick MCQ Poll
        </button>
      </div>

      {tab === 'picker' ? (
        <div className="space-y-3 text-xs">
          <label className="block text-slate-600 dark:text-slate-300">
            Student List (comma or new line)
            <textarea
              value={namesText}
              onChange={(e) => {
                setNamesText(e.target.value);
                setUsed([]);
              }}
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <div className="flex min-h-[76px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-[#fcf3f5] px-4 py-3 text-center dark:border-slate-700 dark:bg-[#2a151b]">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {picked ? 'Selected Student' : 'Tap Pick Student to choose randomly'}
            </span>
            <div className="mt-1 text-2xl font-bold text-[#7c1627] dark:text-[#f1a7b3]">
              {picked || '—'}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={pickRandom}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#7c1627] py-2 font-semibold text-white hover:bg-[#61111e]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Pick Student
            </button>
            <button
              type="button"
              onClick={() => {
                setUsed([]);
                setPicked(null);
              }}
              title="Reset round"
              className="rounded-lg border border-slate-200 px-3 py-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="text-center text-[11px] text-slate-400">
            Picked this round: {used.length} / {allNames.length}
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Quick question…"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
          />

          <div className="space-y-2">
            {(['A', 'B', 'C', 'D'] as const).map((opt) => {
              const count = votes[opt];
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setVotes((v) => ({ ...v, [opt]: v[opt] + 1 }))}
                  className="block w-full rounded-lg border border-slate-200 p-2 text-left transition hover:border-[#7c1627] dark:border-slate-700"
                >
                  <div className="mb-1 flex items-center justify-between font-semibold">
                    <span>Option {opt}</span>
                    <span className="tabular-nums font-mono text-[#7c1627] dark:text-[#f1a7b3]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#7c1627] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="tabular-nums">Total votes: {totalVotes}</span>
            <button
              type="button"
              onClick={() => setVotes({ A: 0, B: 0, C: 0, D: 0 })}
              className="flex items-center gap-1 rounded px-2 py-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Poll
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
