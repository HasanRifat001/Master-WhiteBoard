import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  CornerDownLeft,
  Crosshair,
  Delete,
  Eraser,
  Eye,
  FilePlus2,
  Hand,
  Highlighter,
  Keyboard,
  Lasso,
  LogIn,
  Maximize2,
  Mic,
  Moon,
  MousePointer2,
  PenTool,
  Play,
  Radio,
  Redo2,
  ScanText,
  Send,
  SlidersHorizontal,
  Smartphone,
  Space,
  Sparkles,
  Target,
  Timer,
  Trash2,
  Type,
  Undo2,
  UserCheck,
  Wifi,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

type OptKey = 'A' | 'B' | 'C' | 'D';
const BN_MAP: Record<OptKey, string> = { A: 'ক', B: 'খ', C: 'গ', D: 'ঘ' };

interface StudentQuizItem {
  question: string;
  options: Record<OptKey, string>;
  correct?: OptKey;
}

interface StudentWrongItem {
  qNum: number;
  picked: OptKey;
  correct: OptKey;
}

interface StudentResultSummary {
  right: number;
  wrong: number;
  skipped: number;
  answered: number;
  negativeMark?: number;
  deducted?: number;
  netScore?: number;
  totalQuestions: number;
  accuracyPct: number;
  wrongItems: StudentWrongItem[];
  submittedAt: number;
}

interface McqLiveState {
  code: string;
  title?: string;
  mode?: 'live' | 'self';
  resultsPublished?: boolean;
  showResultOnSubmit?: boolean;
  negativeMark?: number;
  durationMinutes?: number;
  timerStartedAt?: number;
  timerEndsAt?: number;
  submittedCount?: number;
  question: string;
  options: Record<OptKey, string>;
  revealed: boolean;
  correct?: OptKey;
  counts: Record<OptKey, number>;
  percentages: Record<OptKey, number>;
  total: number;
  joinedCount?: number;
  pendingCount?: number;
  accuracyPct: number | null;
  quizIndex?: number;
  quizTotal?: number;
  studentQuiz?: StudentQuizItem[];
  answerKey?: OptKey[];
  myAnswers?: Record<number, OptKey>;
  mySubmitted?: boolean;
  myResult?: StudentResultSummary;
}

interface PhoneCompanionViewProps {
  mode: 'mcq' | 'remote';
  code: string;
}

const ICT_SNIPPETS = [
  '#include <stdio.h>\n',
  'int main() {\n',
  'printf("");',
  'scanf("");',
  'for (int i = 0; i < n; i++) {\n',
  'if () {\n',
  'return 0;\n}',
  'def ',
  'print()',
  'SELECT * FROM ',
  '<h1></h1>',
  '<div></div>',
  '<style></style>',
  '<table></table>',
  'display: flex;',
];

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem('mw_student_device_id');
    if (existing) return existing;
    const id = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('mw_student_device_id', id);
    return id;
  } catch {
    return `dev-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const PhoneCompanionView: React.FC<PhoneCompanionViewProps> = ({ mode, code }) => {
  if (mode === 'mcq') return <PhoneMcqView code={code.toUpperCase()} />;
  return <PhoneRemoteView code={code.toUpperCase()} />;
};

const PhoneMcqView: React.FC<{ code: string }> = ({ code }) => {
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('mw_student_name') || '';
    } catch {
      return '';
    }
  });
  const [roll, setRoll] = useState(() => {
    try {
      return localStorage.getItem('mw_student_roll') || '';
    } catch {
      return '';
    }
  });
  const [phone, setPhone] = useState(() => {
    try {
      return localStorage.getItem('mw_student_phone') || '';
    } catch {
      return '';
    }
  });
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinErr, setJoinErr] = useState('');

  const [state, setState] = useState<McqLiveState | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<OptKey | null>(null);
  const [myAnswers, setMyAnswers] = useState<Record<number, OptKey>>({});
  const [selfQIdx, setSelfQIdx] = useState(0);
  const [selfView, setSelfView] = useState<'one' | 'all'>('one');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'right' | 'skipped'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [submittingAll, setSubmittingAll] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [connected, setConnected] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const autoSubmittedForRef = useRef<number>(0);
  const [studentTab, setStudentTab] = useState<'mcq' | 'html'>('mcq');
  const [sHtml, setSHtml] = useState(
    `<div class="box">\n  <h2>Hello ICT!</h2>\n  <p>এখানে নতুন HTML লিখে Run করো।</p>\n</div>`
  );
  const [sCss, setSCss] = useState(
    `body { font-family: sans-serif; padding: 12px; }\n.box { border: 2px solid #7c1627; border-radius: 10px; padding: 12px; background: #fcf3f5; }\nh2 { color: #7c1627; margin: 0 0 6px; }`
  );
  const [sRunKey, setSRunKey] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem('mw_student_name', name);
    } catch {
      // ignore storage errors
    }
  }, [name]);

  useEffect(() => {
    try {
      localStorage.setItem('mw_student_roll', roll);
    } catch {
      // ignore storage errors
    }
  }, [roll]);

  useEffect(() => {
    try {
      localStorage.setItem('mw_student_phone', phone);
    } catch {
      // ignore storage errors
    }
  }, [phone]);

  useEffect(() => {
    let cancelled = false;
    let pollTimer: number | null = null;
    setError('');

    const applyNextState = (next: McqLiveState) => {
      setState((prev) => {
        if (prev && (prev.question !== next.question || prev.quizIndex !== next.quizIndex)) {
          setSelected(null);
          setStatusMsg('');
        } else if (prev && prev.total > 0 && next.total === 0) {
          setSelected(null);
          setStatusMsg('');
        }
        // If a brand-new quiz was loaded (quizTotal changed or results reset from published), keep answers clean if server says empty
        if (next.myAnswers) {
          setMyAnswers((curr) => ({ ...curr, ...next.myAnswers }));
        }
        if (next.mySubmitted) {
          setHasSubmitted(true);
        }
        if (prev && prev.quizTotal !== next.quizTotal) {
          setSelfQIdx(0);
          setHasSubmitted(Boolean(next.mySubmitted));
        }
        return next;
      });
      setConnected(true);
      setError('');
    };

    const fetchLatest = async () => {
      try {
        const r = await fetch(
          `/api/mcq/session/${encodeURIComponent(code)}?deviceId=${encodeURIComponent(deviceId)}`
        );
        if (cancelled) return;
        if (!r.ok) {
          setConnected(false);
          setError('এই MCQ রুমটি পাওয়া যায়নি বা মেয়াদ শেষ হয়ে গেছে। স্যারকে Shared/Published লিংক থেকে রুম চালু করতে বলো।');
          return;
        }
        const data = (await r.json()) as McqLiveState;
        if (!cancelled) applyNextState(data);
      } catch {
        if (!cancelled) {
          setConnected(false);
          setError('সার্ভারের সাথে সংযোগ করা যাচ্ছে না। ইন্টারনেট চেক করো।');
        }
      }
    };

    const startPolling = () => {
      if (pollTimer !== null || cancelled) return;
      pollTimer = window.setInterval(() => {
        void fetchLatest();
      }, 3000);
    };

    const stopPolling = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    void fetchLatest();

    const es = new EventSource(`/api/mcq/session/${encodeURIComponent(code)}/stream`);
    es.onopen = () => {
      setConnected(true);
      stopPolling();
    };
    es.onmessage = (ev) => {
      try {
        const next = JSON.parse(ev.data) as McqLiveState;
        // SSE stream does not include per-device answers; keep local answers and refresh personalized payload when answers publish
        setState((prev) => {
          if (prev && !prev.resultsPublished && next.resultsPublished) {
            void fetchLatest();
          }
          if (prev && prev.quizTotal !== next.quizTotal) {
            setSelfQIdx(0);
            setMyAnswers({});
            setHasSubmitted(false);
          }
          return {
            ...next,
            myAnswers: prev?.myAnswers,
            mySubmitted: prev?.mySubmitted,
            myResult: next.resultsPublished ? prev?.myResult : undefined,
          };
        });
        setConnected(true);
        setError('');
      } catch {
        // ignore bad chunk
      }
    };
    es.onerror = () => {
      startPolling();
      void fetchLatest();
    };
    return () => {
      cancelled = true;
      stopPolling();
      es.close();
    };
  }, [code, deviceId]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanRoll = roll.trim();
    const cleanPhone = phone.trim();
    if (!cleanName || !cleanRoll) {
      setJoinErr('দয়া করে তোমার নাম এবং ID / রোল দুটোই দাও।');
      return;
    }
    setJoining(true);
    setJoinErr('');
    try {
      const resp = await fetch(`/api/mcq/session/${encodeURIComponent(code)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName, roll: cleanRoll, phone: cleanPhone, deviceId }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setJoinErr(data.error || 'রুমটিতে যোগ দেওয়া যায়নি।');
      } else {
        if (data.state) {
          setState(data.state);
          if (data.state.myAnswers) setMyAnswers(data.state.myAnswers);
          if (data.state.mySubmitted) setHasSubmitted(true);
        }
        setJoined(true);
      }
    } catch {
      setJoinErr('নেটওয়ার্ক সমস্যা — আবার চেষ্টা করো।');
    } finally {
      setJoining(false);
    }
  };

  const submitAnswer = async (choice: OptKey, qIndex?: number) => {
    const isSelf = state?.mode === 'self';
    if ((!isSelf && state?.revealed) || (isSelf && state?.resultsPublished) || submitting) return;
    setSubmitting(true);
    setStatusMsg('');
    if (typeof qIndex === 'number') {
      setMyAnswers((prev) => ({ ...prev, [qIndex]: choice }));
    }
    try {
      const resp = await fetch(`/api/mcq/session/${encodeURIComponent(code)}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          roll: roll.trim(),
          phone: phone.trim(),
          choice,
          deviceId,
          qIndex,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatusMsg(data.error || 'উত্তর পাঠানো যায়নি।');
      } else {
        if (typeof qIndex === 'number') {
          setMyAnswers((prev) => ({ ...prev, [qIndex]: choice }));
        } else {
          setSelected(choice);
        }
        if (data.state) setState(data.state);
        setStatusMsg(
          typeof qIndex === 'number'
            ? `প্রশ্ন ${qIndex + 1}-এ উত্তর ${choice} (${BN_MAP[choice]}) সেভ হয়েছে ✓`
            : `তোমার উত্তর ${choice} (${BN_MAP[choice]}) জমা হয়েছে! ✓`
        );
      }
    } catch {
      setStatusMsg('নেটওয়ার্ক সমস্যা — আবার চেষ্টা করো।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitFullQuiz = async () => {
    if (submittingAll) return;
    setSubmittingAll(true);
    setStatusMsg('');
    try {
      const resp = await fetch(`/api/mcq/session/${encodeURIComponent(code)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId,
          name: name.trim(),
          roll: roll.trim(),
          phone: phone.trim(),
          answers: myAnswers,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatusMsg(data.error || 'টেস্ট জমা দেওয়া যায়নি।');
      } else {
        setHasSubmitted(true);
        if (data.state) {
          setState(data.state);
          if (data.state.myAnswers) setMyAnswers(data.state.myAnswers);
        }
        setStatusMsg('তোমার পুরো MCQ টেস্ট জমা হয়েছে! ✓');
      }
    } catch {
      setStatusMsg('নেটওয়ার্ক সমস্যা — আবার চেষ্টা করো।');
    } finally {
      setSubmittingAll(false);
    }
  };

  const quizItems = state?.studentQuiz || [];
  const isSelfMode = Boolean(state && state.mode === 'self' && quizItems.length > 0);
  const canSeeAnswers = Boolean(
    state?.resultsPublished || (state?.showResultOnSubmit && (hasSubmitted || state?.mySubmitted))
  );
  const computedResult = useMemo<StudentResultSummary | null>(() => {
    if (!canSeeAnswers || quizItems.length === 0) return null;
    const hasAllKeys = quizItems.every((q) => Boolean(q.correct));
    if (!hasAllKeys && state?.myResult) return state.myResult;
    let right = 0;
    let wrong = 0;
    const wrongItems: StudentWrongItem[] = [];
    quizItems.forEach((q, idx) => {
      const pick = myAnswers[idx];
      if (!pick || !q.correct) return;
      if (pick === q.correct) right += 1;
      else {
        wrong += 1;
        wrongItems.push({ qNum: idx + 1, picked: pick, correct: q.correct });
      }
    });
    const answered = right + wrong;
    const skipped = Math.max(0, quizItems.length - answered);
    const negRate = typeof state?.negativeMark === 'number' && state.negativeMark > 0 ? state.negativeMark : 0;
    const deducted = Number((wrong * negRate).toFixed(2));
    const netScore = Number((right - deducted).toFixed(2));
    return {
      right,
      wrong,
      skipped,
      answered,
      negativeMark: negRate,
      deducted,
      netScore,
      totalQuestions: quizItems.length,
      accuracyPct: quizItems.length ? Math.round((right / quizItems.length) * 100) : 0,
      wrongItems,
      submittedAt: state?.myResult?.submittedAt || Date.now(),
    };
  }, [canSeeAnswers, quizItems, state?.myResult, state?.negativeMark, myAnswers]);

  // Live countdown exam timer + automatic submit when time runs out
  useEffect(() => {
    const endsAt = state?.timerEndsAt || 0;
    if (!endsAt) {
      setRemainingSec(null);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSec(left);
      if (
        left === 0 &&
        joined &&
        isSelfMode &&
        !hasSubmitted &&
        !state?.mySubmitted &&
        autoSubmittedForRef.current !== endsAt
      ) {
        autoSubmittedForRef.current = endsAt;
        setStatusMsg('সময় শেষ! তোমার উত্তর অটো-সাবমিট হচ্ছে…');
        void handleSubmitFullQuiz();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.timerEndsAt, joined, isSelfMode, hasSubmitted, state?.mySubmitted]);

  const selfAnsweredCount = useMemo(
    () => quizItems.filter((_, idx) => Boolean(myAnswers[idx])).length,
    [quizItems, myAnswers]
  );

  const safeSelfIdx = Math.min(selfQIdx, Math.max(0, quizItems.length - 1));
  const activeSelfQ = quizItems[safeSelfIdx];

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-[#7c1627] px-4 py-3 text-white shadow-md">
        <div className="min-w-0">
          <h1 className="truncate text-base font-extrabold tracking-tight">
            {state?.title || 'Master Whiteboard MCQ'}
          </h1>
          <div className="font-mono text-[11px] text-white/80">
            Room: {code} {isSelfMode ? `· ${quizItems.length} MCQs` : ''}
            {(state?.negativeMark || 0) > 0 ? ` · -${state?.negativeMark}/ভুল` : ''}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {remainingSec !== null && (
            <span
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-extrabold ${
                remainingSec <= 60 ? 'animate-pulse bg-red-500 text-white' : 'bg-amber-400 text-slate-900'
              }`}
            >
              <Timer className="h-3 w-3" />
              {formatClock(remainingSec)}
            </span>
          )}
          <span
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              connected ? 'bg-emerald-500/25 text-emerald-100' : 'bg-white/15 text-white/80'
            }`}
          >
            <Wifi className="h-3 w-3" />
            {connected ? 'Live' : 'Connecting…'}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 p-4 pb-10">
        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-sm font-semibold text-red-800">
            {error}
          </div>
        ) : !joined ? (
          /* STEP 1: STUDENT JOIN (NAME + ID / ROLL + OPTIONAL WHATSAPP) */
          <form
            onSubmit={handleJoin}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-md"
          >
            <div className="text-center">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fcf3f5] text-[#7c1627]">
                <LogIn className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">ক্লাসে যোগ দাও (Join Quiz)</h2>
              <p className="mt-1 text-xs text-slate-500">
                আগে তোমার নাম এবং স্টুডেন্ট ID / রোল দাও — তারপর প্রশ্ন আসবে।
              </p>
            </div>

            {joinErr && (
              <div className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-bold text-red-700">
                {joinErr}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  তোমার নাম (Full Name) *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: রাফি আহমেদ"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[#7c1627]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  স্টুডেন্ট ID / রোল নম্বর *
                </label>
                <input
                  type="text"
                  required
                  value={roll}
                  onChange={(e) => setRoll(e.target.value)}
                  placeholder="যেমন: 2026-104 বা 12"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold outline-none focus:border-[#7c1627]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  WhatsApp নম্বর (ঐচ্ছিক — রেজাল্ট পাওয়ার জন্য)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-medium outline-none focus:border-[#7c1627]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={joining}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#7c1627] py-3.5 text-sm font-extrabold text-white shadow-md transition active:scale-[0.98] disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {joining ? 'যোগ দিচ্ছে…' : 'Join & View Questions →'}
            </button>
          </form>
        ) : !state ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
            প্রশ্ন লোড হচ্ছে…
          </div>
        ) : (
          /* STEP 2: ANSWER MCQ */
          <>
            <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-900">
                <UserCheck className="h-4 w-4 text-emerald-600" />
                <span>{name}</span>
                <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] text-emerald-700 shadow-xs">
                  ID: {roll}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setJoined(false)}
                className="font-semibold text-emerald-700 underline"
              >
                Change
              </button>
            </div>

            {/* Switch between Live MCQ Quiz and Student HTML/CSS Practice Sandbox */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setStudentTab('mcq')}
                className={`rounded-lg py-2 transition ${
                  studentTab === 'mcq' ? 'bg-[#7c1627] text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                MCQ Quiz {isSelfMode ? `(${selfAnsweredCount}/${quizItems.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setStudentTab('html')}
                className={`flex items-center justify-center gap-1 rounded-lg py-2 transition ${
                  studentTab === 'html' ? 'bg-[#7c1627] text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                HTML Lab
              </button>
            </div>

            {studentTab === 'html' ? (
              <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#7c1627]">Write &amp; Run HTML / CSS</span>
                  <button
                    type="button"
                    onClick={() => setSRunKey((k) => k + 1)}
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white active:scale-95"
                  >
                    <Play className="h-3 w-3" />
                    Run
                  </button>
                </div>
                <textarea
                  value={sHtml}
                  onChange={(e) => setSHtml(e.target.value)}
                  rows={5}
                  spellCheck={false}
                  placeholder="Write HTML here…"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-amber-200 outline-none focus:border-[#c92a2a]"
                />
                <textarea
                  value={sCss}
                  onChange={(e) => setSCss(e.target.value)}
                  rows={3}
                  spellCheck={false}
                  placeholder="Write CSS here…"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-sky-200 outline-none focus:border-[#c92a2a]"
                />
                <div>
                  <div className="mb-1 text-[10px] font-bold uppercase text-slate-500">
                    Output Preview
                  </div>
                  <iframe
                    key={sRunKey}
                    title="Student HTML Preview"
                    sandbox=""
                    srcDoc={`<!doctype html><html><head><meta charset="utf-8"><style>${sCss}</style></head><body>${sHtml}</body></html>`}
                    className="h-44 w-full rounded-xl border border-slate-300 bg-white"
                  />
                </div>
              </div>
            ) : canSeeAnswers && computedResult && isSelfMode ? (
              /* SELF-PACED FULL RESULT & ANSWER KEY REVIEW */
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#7c1627]/25 bg-white p-4 shadow-md">
                  <div className="text-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#7c1627]">
                      তোমার MCQ রেজাল্ট (Final Score)
                    </div>
                    <div className="mt-1 font-mono text-4xl font-extrabold text-slate-900">
                      {(computedResult.negativeMark || 0) > 0
                        ? computedResult.netScore ?? computedResult.right
                        : computedResult.right}
                      <span className="text-xl text-slate-400">/{computedResult.totalQuestions}</span>
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-emerald-700">
                      Accuracy: {computedResult.accuracyPct}%
                      {(computedResult.negativeMark || 0) > 0 && (
                        <span className="ml-2 text-rose-600">
                          (নেগেটিভ: -{computedResult.deducted ?? 0})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 py-2">
                      <div className="font-mono text-lg font-extrabold text-emerald-700">
                        {computedResult.right}
                      </div>
                      <div className="text-[10px] font-bold text-emerald-800">ঠিক (Right)</div>
                    </div>
                    <div className="rounded-xl border border-red-200 bg-red-50 py-2">
                      <div className="font-mono text-lg font-extrabold text-red-700">
                        {computedResult.wrong}
                      </div>
                      <div className="text-[10px] font-bold text-red-800">ভুল (Wrong)</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 py-2">
                      <div className="font-mono text-lg font-extrabold text-slate-600">
                        {computedResult.skipped}
                      </div>
                      <div className="text-[10px] font-bold text-slate-600">স্কিপ (Skip)</div>
                    </div>
                  </div>
                </div>

                {/* Filter buttons */}
                <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-bold">
                  {(
                    [
                      ['all', `সব (${computedResult.totalQuestions})`],
                      ['wrong', `ভুল (${computedResult.wrong})`],
                      ['right', `ঠিক (${computedResult.right})`],
                      ['skipped', `স্কিপ (${computedResult.skipped})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setReviewFilter(id)}
                      className={`rounded-lg py-1.5 transition ${
                        reviewFilter === id
                          ? 'bg-[#7c1627] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  {quizItems.map((q, idx) => {
                    const pick = myAnswers[idx];
                    const hasKey = Boolean(q.correct);
                    const isRight = Boolean(pick && hasKey && pick === q.correct);
                    const isWrong = Boolean(pick && hasKey && pick !== q.correct);
                    const isSkip = !pick;
                    if (reviewFilter === 'wrong' && !isWrong) return null;
                    if (reviewFilter === 'right' && !isRight) return null;
                    if (reviewFilter === 'skipped' && !isSkip) return null;
                    return (
                      <div
                        key={idx}
                        className={`rounded-2xl border-2 p-3.5 shadow-sm ${
                          isRight
                            ? 'border-emerald-400 bg-emerald-50/70'
                            : isWrong
                            ? 'border-red-500 bg-red-50/85'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="mb-2 flex items-start justify-between gap-2">
                          <div className="text-sm font-bold leading-snug text-slate-900">
                            <span className="mr-1 font-mono text-[#7c1627]">Q{idx + 1}.</span>
                            {q.question}
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              isRight
                                ? 'bg-emerald-600 text-white'
                                : isWrong
                                ? 'bg-red-600 text-white'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isRight ? '✅ ঠিক' : isWrong ? '❌ ভুল' : 'স্কিপ'}
                          </span>
                        </div>

                        {hasKey && (
                          <div
                            className={`mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                              isWrong
                                ? 'bg-red-100 text-red-900'
                                : isRight
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <span>
                              তোমার উত্তর: {pick ? `${pick} (${BN_MAP[pick]})` : 'দাওনি'}
                            </span>
                            <span className="text-emerald-800">
                              ✓ সঠিক উত্তর: {q.correct} ({BN_MAP[q.correct as OptKey]})
                            </span>
                          </div>
                        )}

                        <div className="space-y-1.5 text-xs">
                          {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => {
                            const rightOpt = hasKey && q.correct === k;
                            const wrongPick = pick === k && k !== q.correct;
                            return (
                              <div
                                key={k}
                                className={`flex items-center justify-between rounded-xl border-2 px-3 py-2 ${
                                  rightOpt
                                    ? 'border-emerald-600 bg-emerald-100 font-extrabold text-emerald-950'
                                    : wrongPick
                                    ? 'border-red-500 bg-red-100 font-extrabold text-red-950'
                                    : 'border-slate-200 bg-white text-slate-700'
                                }`}
                              >
                                <span className="leading-snug">
                                  <span className="mr-1 font-mono">{k} ({BN_MAP[k]})</span>
                                  {q.options[k] || '—'}
                                  {wrongPick && <span className="ml-1.5 text-[10px] text-red-700">[তোমার উত্তর]</span>}
                                  {rightOpt && <span className="ml-1.5 text-[10px] text-emerald-700">[সঠিক]</span>}
                                </span>
                                {rightOpt && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                                {wrongPick && <XCircle className="h-4 w-4 shrink-0 text-red-600" />}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : isSelfMode ? (
              /* SELF-PACED: ALL MCQs 1-BY-1 OR ALL LIST */
              <div className="space-y-3">
                {/* Progress & 1-by-1 / All switch */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
                    <span className="text-[#7c1627]">
                      Answered: {selfAnsweredCount} / {quizItems.length}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => setSelfView('one')}
                        className={`rounded-md px-2 py-0.5 ${
                          selfView === 'one' ? 'bg-white text-[#7c1627] shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        1 by 1
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelfView('all')}
                        className={`rounded-md px-2 py-0.5 ${
                          selfView === 'all' ? 'bg-white text-[#7c1627] shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        All Qs
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full bg-[#7c1627] transition-all duration-300"
                      style={{
                        width: `${Math.round((selfAnsweredCount / Math.max(1, quizItems.length)) * 100)}%`,
                      }}
                    />
                  </div>
                  {/* Clickable Q number pills */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {quizItems.map((_, idx) => {
                      const answered = Boolean(myAnswers[idx]);
                      const isActive = selfView === 'one' && idx === safeSelfIdx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelfQIdx(idx);
                            setSelfView('one');
                          }}
                          className={`h-7 w-7 rounded-lg font-mono text-[11px] font-extrabold transition ${
                            isActive
                              ? 'bg-[#7c1627] text-white ring-2 ring-[#7c1627]/30'
                              : answered
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(hasSubmitted || state.mySubmitted) && !canSeeAnswers && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-bold text-emerald-900">
                    তোমার {selfAnsweredCount}/{quizItems.length} টি উত্তর জমা হয়েছে ✓ — শিক্ষক সঠিক উত্তর প্রকাশ করলেই সাথে সাথে ঠিক/ভুল রেজাল্ট এখানে দেখাবে!
                  </div>
                )}

                {selfView === 'one' && activeSelfQ ? (
                  <>
                    <div className="rounded-2xl border border-[#7c1627]/20 bg-white p-4 shadow-sm">
                      <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#7c1627]">
                        <span>
                          Question {safeSelfIdx + 1} / {quizItems.length}
                        </span>
                        {myAnswers[safeSelfIdx] && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Picked: {myAnswers[safeSelfIdx]}
                          </span>
                        )}
                      </div>
                      <p className="text-base font-bold leading-snug text-slate-900">
                        {activeSelfQ.question}
                      </p>
                    </div>

                    <div className="space-y-2">
                      {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => {
                        const isMine = myAnswers[safeSelfIdx] === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            disabled={submitting}
                            onClick={() => void submitAnswer(k, safeSelfIdx)}
                            className={`w-full rounded-2xl border-2 p-3.5 text-left shadow-xs transition active:scale-[0.98] ${
                              isMine
                                ? 'border-[#7c1627] bg-[#fcf3f5]'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl text-white ${
                                  isMine ? 'bg-[#7c1627]' : 'bg-slate-800'
                                }`}
                              >
                                <span className="text-sm font-extrabold leading-none">{k}</span>
                                <span className="text-[9px] leading-tight opacity-85">{BN_MAP[k]}</span>
                              </span>
                              <span className="text-sm font-semibold leading-snug text-slate-900">
                                {activeSelfQ.options[k] || '—'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={safeSelfIdx <= 0}
                        onClick={() => setSelfQIdx((i) => Math.max(0, i - 1))}
                        className="flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Prev
                      </button>
                      {safeSelfIdx < quizItems.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setSelfQIdx((i) => Math.min(quizItems.length - 1, i + 1))}
                          className="flex items-center justify-center gap-1 rounded-xl bg-[#7c1627] py-2.5 text-xs font-bold text-white"
                        >
                          Next Q
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleSubmitFullQuiz()}
                          disabled={submittingAll}
                          className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {submittingAll ? 'Submitting…' : 'Submit Test'}
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    {quizItems.map((q, idx) => (
                      <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                        <div className="mb-2 text-sm font-bold text-slate-900">
                          {idx + 1}. {q.question}
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => {
                            const isMine = myAnswers[idx] === k;
                            return (
                              <button
                                key={k}
                                type="button"
                                onClick={() => void submitAnswer(k, idx)}
                                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                                  isMine
                                    ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627]'
                                    : 'border-slate-200 bg-slate-50 text-slate-800'
                                }`}
                              >
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-extrabold text-white ${
                                    isMine ? 'bg-[#7c1627]' : 'bg-slate-700'
                                  }`}
                                >
                                  {k}
                                </span>
                                <span>{q.options[k] || '—'}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {statusMsg && (
                  <div className="rounded-xl border border-[#7c1627]/20 bg-[#fcf3f5] px-3 py-2 text-center text-xs font-bold text-[#7c1627]">
                    {statusMsg}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleSubmitFullQuiz()}
                  disabled={submittingAll}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submittingAll
                    ? 'জমা হচ্ছে…'
                    : hasSubmitted || state.mySubmitted
                    ? `Update Submit (${selfAnsweredCount}/${quizItems.length})`
                    : `Submit & Save Test (${selfAnsweredCount}/${quizItems.length})`}
                </button>
              </div>
            ) : (
              /* TEACHER-LED SINGLE QUESTION MODE */
              <>
                <div className="rounded-2xl border border-[#7c1627]/20 bg-white p-4 shadow-sm">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#7c1627]">
                    <span>
                      {(state.quizTotal ?? 1) > 1
                        ? `Question ${(state.quizIndex ?? 0) + 1} / ${state.quizTotal}`
                        : 'Live Question'}
                    </span>
                    <span className="font-mono text-slate-500">{state.total} answered</span>
                  </div>
                  <p className="text-lg font-bold leading-snug text-slate-900">{state.question}</p>
                </div>

                <div className="space-y-2.5">
                  {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => {
                    const isMine = selected === k;
                    const isRight = state.revealed && state.correct === k;
                    const isWrongMine = state.revealed && isMine && state.correct !== k;
                    const pct = state.percentages?.[k] ?? 0;
                    const count = state.counts?.[k] ?? 0;

                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={state.revealed || submitting}
                        onClick={() => void submitAnswer(k)}
                        className={`relative w-full overflow-hidden rounded-2xl border-2 p-4 text-left shadow-sm transition active:scale-[0.98] ${
                          isRight
                            ? 'border-emerald-600 bg-emerald-50'
                            : isWrongMine
                            ? 'border-red-500 bg-red-50'
                            : isMine
                            ? 'border-[#7c1627] bg-[#fcf3f5]'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        {state.revealed && (
                          <div
                            className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-500 ${
                              isRight ? 'bg-emerald-500/20' : 'bg-[#7c1627]/10'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl text-white ${
                                isRight
                                  ? 'bg-emerald-600'
                                  : isWrongMine
                                  ? 'bg-red-600'
                                  : isMine
                                  ? 'bg-[#7c1627]'
                                  : 'bg-slate-800'
                              }`}
                            >
                              <span className="text-sm font-extrabold leading-none">{k}</span>
                              <span className="text-[9px] leading-tight opacity-85">{BN_MAP[k]}</span>
                            </span>
                            <span className="text-base font-semibold leading-snug">
                              {state.options[k] || '—'}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {state.revealed && (
                              <span className="font-mono text-xs font-bold text-slate-700">
                                {pct}% ({count})
                              </span>
                            )}
                            {isRight && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                            {isWrongMine && <XCircle className="h-5 w-5 text-red-600" />}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {statusMsg && (
                  <div className="rounded-xl border border-[#7c1627]/20 bg-[#fcf3f5] px-3 py-2 text-center text-xs font-bold text-[#7c1627]">
                    {statusMsg}
                  </div>
                )}

                {state.revealed && selected && (
                  <div
                    className={`rounded-2xl p-4 text-center text-sm font-extrabold shadow-sm ${
                      selected === state.correct
                        ? 'bg-emerald-600 text-white'
                        : 'bg-red-600 text-white'
                    }`}
                  >
                    {selected === state.correct
                      ? 'অভিনন্দন! তোমার উত্তর সঠিক হয়েছে!'
                      : `ভুল উত্তর — সঠিক উত্তর ছিল ${state.correct} (${state.correct ? BN_MAP[state.correct] : ''})`}
                  </div>
                )}

                {!state.revealed && (
                  <p className="text-center text-[11px] text-slate-500">
                    শিক্ষক উত্তর প্রকাশ না করা পর্যন্ত চাইলে উত্তর পরিবর্তন করতে পারবে। পরবর্তী প্রশ্ন এলে অটো আপডেট হবে।
                  </p>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
};

const REMOTE_TOOLS: Array<{ id: string; label: string; eraserMode?: 'stroke' | 'pixel' | 'area'; icon: React.ReactNode }> = [
  { id: 'pen', label: 'Pen', icon: <PenTool className="h-4 w-4" /> },
  { id: 'highlighter', label: 'Highlight', icon: <Highlighter className="h-4 w-4" /> },
  { id: 'eraser', label: 'Eraser', eraserMode: 'stroke', icon: <Eraser className="h-4 w-4" /> },
  { id: 'eraser', label: 'Pixel Erase', eraserMode: 'pixel', icon: <Eraser className="h-4 w-4 text-amber-300" /> },
  { id: 'select', label: 'Select', icon: <MousePointer2 className="h-4 w-4" /> },
  { id: 'lasso', label: 'Lasso', icon: <Lasso className="h-4 w-4" /> },
  { id: 'pan', label: 'Pan', icon: <Hand className="h-4 w-4" /> },
  { id: 'type', label: 'Text', icon: <Type className="h-4 w-4" /> },
];

const REMOTE_COLORS = ['#14213d', '#7c1627', '#dc2626', '#1d4ed8', '#15803d', '#d97706', '#ffffff', '#facc15'];
const REMOTE_SUBJECTS = ['Physics', 'Chemistry', 'Math', 'English', 'ICT'] as const;

const PhoneRemoteView: React.FC<{ code: string }> = ({ code }) => {
  const [tab, setTab] = useState<'remote' | 'keyboard' | 'laser'>('remote');
  const [text, setText] = useState('');
  const [liveSync, setLiveSync] = useState(true);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [sentInfo, setSentInfo] = useState('');
  const [laserOn, setLaserOn] = useState(false);
  const [laserPos, setLaserPos] = useState({ x: 0.5, y: 0.5 });
  const [activeTool, setActiveTool] = useState('pen');
  const [activeColor, setActiveColor] = useState('#14213d');
  const [brushSize, setBrushSize] = useState(3);
  const lastLaserSendRef = useRef(0);
  const lastSentRef = useRef('');
  const sendChainRef = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    fetch(`/api/remote/${encodeURIComponent(code)}/ping`)
      .then((r) => {
        if (!r.ok) throw new Error('expired');
        setConnected(true);
      })
      .catch(() => {
        setError('পেয়ারিং কোডটি মেয়াদোত্তীর্ণ বা ভুল। বোর্ডে নতুন QR কোড খুলুন।');
      });
  }, [code]);

  const queueSend = (payload: Record<string, unknown>, label?: string) => {
    sendChainRef.current = sendChainRef.current.then(async () => {
      try {
        const r = await fetch(`/api/remote/${encodeURIComponent(code)}/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!r.ok) {
          setError('বোর্ডের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।');
          setConnected(false);
          return false;
        }
        if (label) {
          setSentInfo(label);
          window.setTimeout(() => setSentInfo(''), 1400);
        }
        return true;
      } catch {
        setError('সার্ভারে পাঠানো যাচ্ছে না।');
        return false;
      }
    });
    return sendChainRef.current;
  };

  // Bangla-safe common-prefix diff sync so Avro/Ridmik/Gboard conjuncts, autocorrect & backspace mirror 1:1
  const syncTextChange = (nextVal: string) => {
    setText(nextVal);
    if (!liveSync || !connected) return;
    const prev = lastSentRef.current;
    if (nextVal === prev) return;
    let prefix = 0;
    const minLen = Math.min(prev.length, nextVal.length);
    while (prefix < minLen && prev[prefix] === nextVal[prefix]) prefix++;
    const delCount = prev.length - prefix;
    const insertText = nextVal.slice(prefix);
    lastSentRef.current = nextVal;
    if (delCount > 0 || insertText.length > 0) {
      queueSend({ type: 'replace', delCount, text: insertText });
    }
  };

  const handleSendAll = async () => {
    const content = text.trimEnd();
    if (!content) return;
    await queueSend({ type: 'insert', text: content }, 'বোর্ডে পাঠানো হয়েছে!');
    setText('');
    lastSentRef.current = '';
  };

  const handleSnippet = async (snippet: string) => {
    if (liveSync) {
      const next = text + snippet;
      setText(next);
      lastSentRef.current = next;
      await queueSend({ type: 'insert', text: snippet }, 'Code sent');
    } else {
      setText((t) => t + snippet);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-slate-950 text-white">
      <header className="flex items-center justify-between bg-[#7c1627] px-4 py-3 shadow-md">
        <div className="flex items-center gap-2">
          <Smartphone className="h-5 w-5" />
          <div>
            <h1 className="text-sm font-extrabold">Master Board Full Remote</h1>
            <div className="font-mono text-[10px] text-white/80">Board Room: {code}</div>
          </div>
        </div>
        <span
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
            connected ? 'bg-emerald-500/30 text-emerald-100' : 'bg-white/15 text-white/75'
          }`}
        >
          <Wifi className="h-3 w-3" />
          {connected ? 'Live' : 'Offline'}
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 p-3.5 pb-8">
        {/* Tab Switcher: Full Remote | Keyboard / Code | Laser & Slides */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-slate-900 p-1 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => {
              setTab('remote');
              if (laserOn) {
                setLaserOn(false);
                queueSend({ type: 'laser', active: false, x: laserPos.x, y: laserPos.y });
              }
            }}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 transition ${
              tab === 'remote' ? 'bg-[#7c1627] text-white' : 'text-slate-400'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Controls
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('keyboard');
              if (laserOn) {
                setLaserOn(false);
                queueSend({ type: 'laser', active: false, x: laserPos.x, y: laserPos.y });
              }
            }}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 transition ${
              tab === 'keyboard' ? 'bg-[#7c1627] text-white' : 'text-slate-400'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            Type / Code
          </button>
          <button
            type="button"
            onClick={() => setTab('laser')}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 transition ${
              tab === 'laser' ? 'bg-[#c92a2a] text-white' : 'text-slate-400'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            Laser
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/60 p-3 text-xs font-semibold text-red-200">
            {error}
          </div>
        )}

        {sentInfo && (
          <div className="rounded-lg bg-emerald-600/25 px-3 py-1.5 text-center text-xs font-bold text-emerald-300">
            {sentInfo}
          </div>
        )}

        {tab === 'remote' && (
          <div className="flex flex-1 flex-col gap-3">
            {/* Page Navigation */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => queueSend({ type: 'nav', dir: 'prev' }, 'Previous page')}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-white/10 bg-slate-900 py-3 text-[11px] font-bold active:scale-95"
              >
                <ChevronLeft className="h-5 w-5" />
                Prev Page
              </button>
              <button
                type="button"
                onClick={() => queueSend({ type: 'nav', dir: 'new' }, 'New page added')}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-950/40 py-3 text-[11px] font-bold text-emerald-300 active:scale-95"
              >
                <FilePlus2 className="h-5 w-5" />
                New Page
              </button>
              <button
                type="button"
                onClick={() => queueSend({ type: 'nav', dir: 'next' }, 'Next page')}
                className="flex flex-col items-center justify-center gap-1 rounded-xl bg-[#7c1627] py-3 text-[11px] font-bold active:scale-95"
              >
                <ChevronRight className="h-5 w-5" />
                Next Page
              </button>
            </div>

            {/* Undo / Redo / Zoom / Clear */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => queueSend({ type: 'action', action: 'undo' }, 'Undo')}
                className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-slate-900 py-2.5 text-[10px] font-bold active:scale-95"
              >
                <Undo2 className="h-4 w-4 text-sky-300" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => queueSend({ type: 'action', action: 'redo' }, 'Redo')}
                className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-slate-900 py-2.5 text-[10px] font-bold active:scale-95"
              >
                <Redo2 className="h-4 w-4 text-sky-300" />
                Redo
              </button>
              <button
                type="button"
                onClick={() => queueSend({ type: 'action', action: 'clearInk' }, 'Ink cleared')}
                className="flex flex-col items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-950/30 py-2.5 text-[10px] font-bold text-amber-200 active:scale-95"
              >
                <Eraser className="h-4 w-4" />
                Clear Ink
              </button>
              <button
                type="button"
                onClick={() => queueSend({ type: 'action', action: 'clearAll' }, 'Whole page cleared')}
                className="flex flex-col items-center gap-1 rounded-xl border border-red-500/40 bg-red-950/40 py-2.5 text-[10px] font-bold text-red-300 active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
                Clear All
              </button>
            </div>

            {/* Drawing Tools */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/90 p-3">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Board Tools (যেকোনো টুল বদলান)
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {REMOTE_TOOLS.map((rt) => {
                  const key = `${rt.id}-${rt.eraserMode || 'default'}`;
                  const active = activeTool === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setActiveTool(key);
                        queueSend(
                          { type: 'tool', tool: rt.id, eraserMode: rt.eraserMode },
                          `Tool: ${rt.label}`
                        );
                      }}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 text-[10px] font-bold transition active:scale-95 ${
                        active
                          ? 'bg-[#7c1627] text-white ring-1 ring-rose-300'
                          : 'border border-white/10 bg-slate-800/80 text-slate-200'
                      }`}
                    >
                      {rt.icon}
                      {rt.label}
                    </button>
                  );
                })}
              </div>

              {/* Colors & Brush Size */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {REMOTE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setActiveColor(hex);
                        queueSend({ type: 'color', color: hex }, 'Color changed');
                      }}
                      className={`h-7 w-7 rounded-full border-2 transition active:scale-90 ${
                        activeColor === hex ? 'scale-110 border-white' : 'border-slate-600'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div className="mt-2.5 flex items-center gap-2 text-[10px] text-slate-300">
                <span className="shrink-0 font-bold">Size: {brushSize}px</span>
                <input
                  type="range"
                  min={1}
                  max={18}
                  value={brushSize}
                  onChange={(e) => {
                    const sz = Number(e.target.value);
                    setBrushSize(sz);
                    queueSend({ type: 'size', size: sz });
                  }}
                  className="h-1.5 flex-1 accent-[#c92a2a]"
                />
              </div>
            </div>

            {/* Subject Switcher */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/90 p-3">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Switch Subject (সাবজেক্ট বদলান)
              </div>
              <div className="grid grid-cols-5 gap-1">
                {REMOTE_SUBJECTS.map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => queueSend({ type: 'subject', subject: subj }, `Subject: ${subj}`)}
                    className="rounded-lg border border-white/10 bg-slate-800 py-2 text-[10px] font-bold text-slate-200 active:scale-95 active:bg-[#7c1627]"
                  >
                    {subj.slice(0, 4)}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Teaching & Feature Toggles */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/90 p-3">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Quick Panels &amp; Presentation
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                {[
                  { id: 'present', label: 'Present', icon: <Maximize2 className="h-4 w-4" /> },
                  { id: 'curtain', label: 'Curtain', icon: <Eye className="h-4 w-4" /> },
                  { id: 'spotlight', label: 'Spotlight', icon: <Crosshair className="h-4 w-4" /> },
                  { id: 'timer', label: 'Timer/Score', icon: <Timer className="h-4 w-4" /> },
                  { id: 'calc', label: 'Calculator', icon: <Calculator className="h-4 w-4" /> },
                  { id: 'formulas', label: 'Formulas', icon: <BookOpen className="h-4 w-4" /> },
                  { id: 'figure3d', label: '2D → 3D', icon: <Box className="h-4 w-4" /> },
                  { id: 'circleGame', label: 'Circle %', icon: <Target className="h-4 w-4" /> },
                  { id: 'mathSolve', label: 'AI Solver', icon: <Sparkles className="h-4 w-4" /> },
                  { id: 'liveBoard', label: 'Live Board', icon: <Radio className="h-4 w-4" /> },
                  { id: 'memo', label: 'Voice Memo', icon: <Mic className="h-4 w-4" /> },
                  { id: 'dark', label: 'Dark Mode', icon: <Moon className="h-4 w-4" /> },
                ].map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => queueSend({ type: 'toggle', toggle: b.id }, `Toggled ${b.label}`)}
                    className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-slate-800 py-2.5 text-slate-100 active:scale-95 active:bg-[#7c1627]"
                  >
                    {b.icon}
                    {b.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => queueSend({ type: 'action', action: 'zoomOut' }, 'Zoom Out')}
                  className="flex items-center justify-center gap-1 rounded-lg bg-slate-800 py-2 active:bg-slate-700"
                >
                  <ZoomOut className="h-3.5 w-3.5" /> Zoom -
                </button>
                <button
                  type="button"
                  onClick={() => queueSend({ type: 'action', action: 'zoomIn' }, 'Zoom In')}
                  className="flex items-center justify-center gap-1 rounded-lg bg-slate-800 py-2 active:bg-slate-700"
                >
                  <ZoomIn className="h-3.5 w-3.5" /> Zoom +
                </button>
                <button
                  type="button"
                  onClick={() => queueSend({ type: 'action', action: 'ocr' }, 'Running OCR')}
                  className="flex items-center justify-center gap-1 rounded-lg bg-sky-700/80 py-2 active:bg-sky-600"
                >
                  <ScanText className="h-3.5 w-3.5" /> OCR
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'laser' ? (
          <div className="flex flex-1 flex-col gap-3">
            {/* Prev / Next Slide Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => queueSend({ type: 'nav', dir: 'prev' }, 'Previous page')}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-900 py-5 text-sm font-extrabold active:scale-95 active:bg-slate-800"
              >
                <ChevronLeft className="h-5 w-5" />
                Prev Page
              </button>
              <button
                type="button"
                onClick={() => queueSend({ type: 'nav', dir: 'next' }, 'Next page')}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#7c1627] py-5 text-sm font-extrabold active:scale-95"
              >
                Next Page
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextOn = !laserOn;
                setLaserOn(nextOn);
                queueSend({ type: 'laser', active: nextOn, x: laserPos.x, y: laserPos.y });
              }}
              className={`flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold shadow-lg transition active:scale-[0.98] ${
                laserOn
                  ? 'bg-red-600 text-white ring-2 ring-red-400'
                  : 'border border-white/20 bg-slate-900 text-slate-200'
              }`}
            >
              <Crosshair className="h-4 w-4" />
              {laserOn ? 'Red Laser ON — Tap to Hide' : 'Turn ON Red Laser Pointer'}
            </button>

            {/* Touch Trackpad for Laser */}
            <div
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                setLaserOn(true);
                setLaserPos({ x, y });
                lastLaserSendRef.current = Date.now();
                queueSend({ type: 'laser', active: true, x, y });
              }}
              onPointerMove={(e) => {
                if (e.buttons === 0 && e.pointerType === 'mouse') return;
                const now = Date.now();
                if (now - lastLaserSendRef.current < 36) return;
                lastLaserSendRef.current = now;
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                setLaserPos({ x, y });
                queueSend({ type: 'laser', active: true, x, y });
              }}
              className="relative flex min-h-[260px] flex-1 touch-none select-none items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-white/20 bg-slate-900"
            >
              <span className="pointer-events-none px-6 text-center text-xs font-semibold text-slate-500">
                আঙুল দিয়ে এখানে ড্র্যাগ করো — বোর্ডের স্ক্রিনে লাল লেজার পয়েন্টার নড়বে!
              </span>
              {laserOn && (
                <div
                  className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500 shadow-[0_0_20px_8px_rgba(239,68,68,0.65)]"
                  style={{ left: `${laserPos.x * 100}%`, top: `${laserPos.y * 100}%` }}
                />
              )}
            </div>
            {sentInfo && (
              <div className="text-center text-xs font-bold text-emerald-400">{sentInfo}</div>
            )}
          </div>
        ) : tab === 'keyboard' ? (
          <>
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs">
              <label className="flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={liveSync}
                  onChange={(e) => {
                    setLiveSync(e.target.checked);
                    lastSentRef.current = text;
                  }}
                  className="h-4 w-4 accent-[#c92a2a]"
                />
                Live Mirror (যা লিখবে তাই বোর্ডে আসবে)
              </label>
              {sentInfo && <span className="text-[11px] font-bold text-emerald-400">{sentInfo}</span>}
            </div>

            <textarea
              value={text}
              onChange={(e) => syncTextChange(e.target.value)}
              placeholder="ফোনের বাংলা (Ridmik/Gboard), English বা Voice কিবোর্ড দিয়ে এখানে যা লিখবে—সাথে সাথে বোর্ডে হুবহু তাই উঠবে…"
              rows={6}
              autoFocus
              className="flex-1 resize-none rounded-2xl border border-white/15 bg-slate-900 p-3.5 font-mono text-base leading-relaxed text-white placeholder:text-slate-500 outline-none focus:border-[#c92a2a]"
            />

            {/* Quick ICT & HTML/CSS Code Snippets */}
            <div className="flex flex-wrap gap-1.5">
              {ICT_SNIPPETS.map((sn) => (
                <button
                  key={sn}
                  type="button"
                  onClick={() => handleSnippet(sn)}
                  className="rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-amber-200 active:scale-95"
                >
                  {sn.trim()}
                </button>
              ))}
            </div>

            {/* Special Keys */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (liveSync) {
                    const next = text + ' ';
                    setText(next);
                    lastSentRef.current = next;
                  }
                  queueSend({ type: 'key', key: 'space' });
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-slate-800 py-3 text-xs font-bold active:bg-slate-700"
              >
                <Space className="h-4 w-4" />
                Space
              </button>
              <button
                type="button"
                onClick={() => {
                  if (liveSync) {
                    const next = text + '\n';
                    setText(next);
                    lastSentRef.current = next;
                  }
                  queueSend({ type: 'key', key: 'enter' });
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-slate-800 py-3 text-xs font-bold active:bg-slate-700"
              >
                <CornerDownLeft className="h-4 w-4" />
                Enter
              </button>
              <button
                type="button"
                onClick={() => {
                  if (liveSync && text.length > 0) {
                    const next = text.slice(0, -1);
                    setText(next);
                    lastSentRef.current = next;
                  }
                  queueSend({ type: 'key', key: 'backspace' });
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-slate-800 py-3 text-xs font-bold active:bg-slate-700"
              >
                <Delete className="h-4 w-4" />
                Del
              </button>
              <button
                type="button"
                onClick={() => {
                  if (liveSync && lastSentRef.current.length > 0) {
                    queueSend({ type: 'replace', delCount: lastSentRef.current.length, text: '' });
                  }
                  setText('');
                  lastSentRef.current = '';
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-slate-800 py-3 text-xs font-bold text-red-300 active:bg-slate-700"
              >
                <Trash2 className="h-4 w-4" />
                Clear
              </button>
            </div>

            {!liveSync && (
              <button
                type="button"
                onClick={handleSendAll}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[#7c1627] py-3.5 text-sm font-extrabold text-white shadow-lg active:scale-[0.98]"
              >
                <Send className="h-4 w-4" />
                Send to Board (বোর্ডে পাঠান)
              </button>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
};
