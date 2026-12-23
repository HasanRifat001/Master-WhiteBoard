import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildScannableQr,
  copyLinkReliable,
  getPublicShareOrigin,
} from '../lib/shareUrl';
import {
  BarChart3,
  Check,
  Copy,
  Eye,
  Radio,
  RefreshCw,
  Send,
  StopCircle,
  Users,
  X,
} from 'lucide-react';

type McqChoice = 'A' | 'B' | 'C' | 'D';

interface LivePollData {
  active: boolean;
  question: string;
  revealed: boolean;
  correct?: McqChoice;
  counts: Record<McqChoice, number>;
  totalVotes: number;
}

interface LiveSessionState {
  code: string;
  title: string;
  pageLabel: string;
  updatedAt: number;
  viewerCount: number;
  poll: LivePollData;
}

interface LiveBoardModalProps {
  open: boolean;
  pageTitle: string;
  pageLabel: string;
  captureBoardJpeg: () => string | null;
  onClose: () => void;
}

export const LiveBoardModal: React.FC<LiveBoardModalProps> = ({
  open,
  pageTitle,
  pageLabel,
  captureBoardJpeg,
  onClose,
}) => {
  const [session, setSession] = useState<LiveSessionState | null>(null);
  const [qrUrl, setQrUrl] = useState('');
  const [autoPush, setAutoPush] = useState(true);
  const [pushing, setPushing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pollQ, setPollQ] = useState('What is the correct answer?');
  const [pollCorrect, setPollCorrect] = useState<McqChoice>('A');
  const [error, setError] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);

  const shareUrl = session
    ? `${getPublicShareOrigin()}/?live=${session.code}`
    : '';

  const pushSnapshot = useCallback(
    async (codeOverride?: string) => {
      const code = codeOverride || session?.code;
      if (!code) return;
      const dataUrl = captureBoardJpeg();
      if (!dataUrl) return;
      setPushing(true);
      try {
        await fetch(`/api/live/${code}/board`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: pageTitle || 'Live Board',
            pageLabel,
            imageDataUrl: dataUrl,
          }),
        });
      } catch {
        // ignore transient errors
      } finally {
        setPushing(false);
      }
    },
    [session?.code, captureBoardJpeg, pageTitle, pageLabel]
  );

  const startSession = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/live/session', { method: 'POST' });
      const data = (await res.json()) as LiveSessionState;
      if (!res.ok) throw new Error('Could not start live session.');
      setSession(data);
      const url = `${getPublicShareOrigin()}/?live=${data.code}`;
      const qr = await buildScannableQr(url, 260);
      setQrUrl(qr);
      await pushSnapshot(data.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start live board.');
    }
  }, [pushSnapshot]);

  useEffect(() => {
    if (!open || !session?.code) return;
    esRef.current?.close();
    const es = new EventSource(`/api/live/${session.code}/stream`);
    es.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data) as LiveSessionState;
        setSession(payload);
      } catch {
        // ignore malformed
      }
    };
    esRef.current = es;
    return () => {
      es.close();
      esRef.current = null;
    };
  }, [open, session?.code]);

  useEffect(() => {
    if (!open || !session?.code || !autoPush) return;
    const id = window.setInterval(() => {
      pushSnapshot(session.code);
    }, 4000);
    return () => window.clearInterval(id);
  }, [open, session?.code, autoPush, pushSnapshot]);

  const sendPoll = async (action: 'start' | 'reveal' | 'stop') => {
    if (!session) return;
    try {
      const res = await fetch(`/api/live/${session.code}/poll`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, question: pollQ, correct: pollCorrect }),
      });
      if (res.ok) {
        const data = (await res.json()) as LiveSessionState;
        setSession(data);
      }
    } catch {
      // ignore
    }
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    const ok = await copyLinkReliable(shareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#e6dcd5] bg-white shadow-2xl dark:border-[#2a3140] dark:bg-[#161b24]">
        <div className="flex items-center justify-between border-b border-[#ece3dc] px-4 py-3 dark:border-[#2a3140]">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#181617] dark:text-[#f5f3f0]">
                Live Student Board (QR) &amp; Quick Poll
              </h3>
              <p className="text-[11px] text-[#6d6265] dark:text-[#98a0b0]">
                Students scan QR to watch your board live (read-only) and vote on quick polls.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6d6265] hover:bg-[#f4eeea] dark:text-[#98a0b0] dark:hover:bg-[#232a36]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto p-4">
          {error && (
            <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {!session ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <Radio className="h-10 w-10 text-[#7c1627]/70 dark:text-[#f28496]/70" />
              <div className="max-w-sm space-y-1">
                <p className="text-sm font-semibold text-[#181617] dark:text-[#f5f3f0]">
                  Start a live classroom broadcast
                </p>
                <p className="text-xs text-[#6d6265] dark:text-[#98a0b0]">
                  A shareable QR code and room code will be generated immediately for students to join on their phones.
                </p>
              </div>
              <button
                type="button"
                onClick={startSession}
                className="mt-1 inline-flex items-center gap-2 rounded-xl bg-[#7c1627] px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-[#64111f]"
              >
                <Radio className="h-4 w-4" />
                Go Live Now
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-[220px_1fr]">
              <div className="flex flex-col items-center gap-2 rounded-xl border border-[#ece3dc] bg-[#fcfaf8] p-3 text-center dark:border-[#2a3140] dark:bg-[#11161f]">
                {qrUrl && (
                  <img
                    src={qrUrl}
                    alt="Scan to join live board"
                    className="h-44 w-44 rounded-lg border border-slate-200 bg-white p-1"
                  />
                )}
                <div className="font-mono text-lg font-extrabold tracking-widest text-[#7c1627] dark:text-[#f28496]">
                  {session.code}
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <Users className="h-3.5 w-3.5" />
                  <span>{session.viewerCount} student(s) watching</span>
                </div>
                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-[#dfd3cb] bg-white px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#7c1627] dark:border-[#2e3646] dark:bg-[#161b24]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Link Copied' : 'Copy Student Link'}
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-2 rounded-xl border border-[#ece3dc] p-3 dark:border-[#2a3140]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#5a4e51] dark:text-[#a8b0bf]">
                      Board Broadcast
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                      LIVE
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={pushing}
                      onClick={() => pushSnapshot()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#64111f] disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${pushing ? 'animate-spin' : ''}`} />
                      Push Board Now
                    </button>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={autoPush}
                        onChange={(e) => setAutoPush(e.target.checked)}
                        className="accent-[#7c1627]"
                      />
                      Auto-sync every 4s
                    </label>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Tip: Keep this tab open and keep teaching — students automatically see your latest drawing updates.
                  </p>
                </div>

                <div className="space-y-2.5 rounded-xl border border-[#ece3dc] p-3 dark:border-[#2a3140]">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#5a4e51] dark:text-[#a8b0bf]">
                    <BarChart3 className="h-3.5 w-3.5 text-[#7c1627] dark:text-[#f28496]" />
                    Instant Quick Poll (A / B / C / D)
                  </div>
                  {!session.poll.active ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={pollQ}
                        onChange={(e) => setPollQ(e.target.value)}
                        placeholder="Quick poll prompt..."
                        className="w-full rounded-lg border border-[#dfd3cb] bg-[#fbf8f6] px-2.5 py-1.5 text-xs outline-none focus:border-[#7c1627] dark:border-[#2e3646] dark:bg-[#0f131a]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-[11px]">
                          <span className="text-slate-500">Correct:</span>
                          {(['A', 'B', 'C', 'D'] as McqChoice[]).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setPollCorrect(c)}
                              className={`h-6 w-6 rounded font-mono text-[11px] font-bold ${
                                pollCorrect === c
                                  ? 'bg-[#7c1627] text-white'
                                  : 'border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {c}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => sendPoll('start')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Send className="h-3 w-3" />
                          Start Poll
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#181617] dark:text-[#f5f3f0]">
                        {session.poll.question} ({session.poll.totalVotes} vote(s))
                      </div>
                      <div className="space-y-1.5">
                        {(['A', 'B', 'C', 'D'] as McqChoice[]).map((c) => {
                          const cnt = session.poll.counts[c] || 0;
                          const pct = session.poll.totalVotes
                            ? Math.round((cnt / session.poll.totalVotes) * 100)
                            : 0;
                          const isAns = session.poll.revealed && session.poll.correct === c;
                          return (
                            <div key={c} className="space-y-0.5">
                              <div className="flex justify-between text-[11px] font-semibold">
                                <span className={isAns ? 'text-emerald-600' : ''}>
                                  Option {c} {isAns ? '✓' : ''}
                                </span>
                                <span className="font-mono">{cnt} ({pct}%)</span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                                <div
                                  className={`h-full transition-all ${isAns ? 'bg-emerald-500' : 'bg-[#7c1627]'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex gap-2 pt-1">
                        {!session.poll.revealed && (
                          <button
                            type="button"
                            onClick={() => sendPoll('reveal')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Eye className="h-3 w-3" />
                            Reveal Answer
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => sendPoll('stop')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                        >
                          <StopCircle className="h-3 w-3" />
                          End Poll
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
