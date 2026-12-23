import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Radio, Users } from 'lucide-react';

type McqChoice = 'A' | 'B' | 'C' | 'D';

interface LivePayload {
  code: string;
  title: string;
  pageLabel: string;
  imageDataUrl: string;
  updatedAt: number;
  viewerCount: number;
  poll: {
    active: boolean;
    question: string;
    revealed: boolean;
    correct?: McqChoice;
    counts: Record<McqChoice, number>;
    totalVotes: number;
  };
}

export const StudentLiveView: React.FC<{ code: string }> = ({ code }) => {
  const [state, setState] = useState<LivePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [myVote, setMyVote] = useState<McqChoice | null>(null);
  const [lastPollQ, setLastPollQ] = useState('');

  const deviceId = useMemo(() => {
    try {
      const existing = localStorage.getItem('mw_live_device_id');
      if (existing) return existing;
      const fresh = `st-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('mw_live_device_id', fresh);
      return fresh;
    } catch {
      return `st-${Math.random().toString(36).slice(2, 10)}`;
    }
  }, []);

  useEffect(() => {
    const clean = code.toUpperCase().trim();
    const es = new EventSource(`/api/live/${clean}/stream`);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as LivePayload;
        setState(data);
        setError(null);
        if (!data.poll.active) {
          setMyVote(null);
          setLastPollQ('');
        } else if (data.poll.question !== lastPollQ) {
          setLastPollQ(data.poll.question);
          setMyVote(null);
        }
      } catch {
        // ignore
      }
    };
    es.onerror = () => {
      setError('Waiting for teacher live room (room may have expired).');
    };
    return () => es.close();
  }, [code, lastPollQ]);

  const vote = async (choice: McqChoice) => {
    if (!state?.poll.active) return;
    setMyVote(choice);
    try {
      await fetch(`/api/live/${state.code}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, choice }),
      });
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f0ec] text-[#181617]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d9d1] bg-white px-4 py-2.5 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700">
            <Radio className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-sm font-bold">{state?.title || 'Live Student Board'}</h1>
            <p className="text-[11px] text-slate-500">
              Room <span className="font-mono font-bold text-[#7c1627]">{code.toUpperCase()}</span>
              {state?.pageLabel ? ` · ${state.pageLabel}` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
          <Users className="h-3.5 w-3.5" />
          <span>{state?.viewerCount ?? 0} watching</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 p-4">
        {error && !state && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-800">
            {error}
          </div>
        )}

        <div className="flex min-h-[55vh] flex-1 items-center justify-center overflow-hidden rounded-2xl border border-[#dfd3cb] bg-white p-2 shadow-sm">
          {state?.imageDataUrl ? (
            <img
              src={state.imageDataUrl}
              alt="Teacher live board"
              className="max-h-[72vh] w-auto rounded-xl object-contain"
            />
          ) : (
            <div className="text-center text-sm text-slate-500">
              Connected! Waiting for the teacher to push the board screen...
            </div>
          )}
        </div>

        {state?.poll.active && (
          <div className="space-y-3 rounded-2xl border border-[#e3d7cf] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">{state.poll.question}</h2>
              <span className="rounded-full bg-[#7c1627]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#7c1627]">
                {state.poll.totalVotes} vote(s)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['A', 'B', 'C', 'D'] as McqChoice[]).map((c) => {
                const picked = myVote === c;
                const isRight = state.poll.revealed && state.poll.correct === c;
                const cnt = state.poll.counts[c] || 0;
                const pct = state.poll.totalVotes ? Math.round((cnt / state.poll.totalVotes) * 100) : 0;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => vote(c)}
                    className={`flex flex-col items-center gap-1 rounded-xl border-2 px-3 py-3 text-center transition ${
                      isRight
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                        : picked
                        ? 'border-[#7c1627] bg-[#7c1627]/8 text-[#7c1627]'
                        : 'border-[#e0d5cd] bg-[#fcfaf8] hover:border-[#7c1627]'
                    }`}
                  >
                    <span className="flex items-center gap-1 font-mono text-lg font-extrabold">
                      {c}
                      {picked && <CheckCircle2 className="h-4 w-4" />}
                    </span>
                    <span className="text-[11px] font-medium text-slate-600">
                      {state.poll.revealed || myVote ? `${pct}% (${cnt})` : 'Tap to vote'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
