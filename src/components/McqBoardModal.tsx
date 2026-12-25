import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildScannableQr,
  copyLinkReliable,
  downloadDataUrl,
  getCustomPublicOrigin,
  getPublicShareOrigin,
  isDevPreviewOrigin as checkDevPreviewOrigin,
  setCustomPublicOrigin,
} from '../lib/shareUrl';
import { buildWhatsAppUrl, loadLocalTutorData, normalizeBdPhone } from '../lib/tutorStore';
import {
  BarChart3,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileUp,
  Globe,
  KeyRound,
  ListChecks,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Stamp,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { svgToDataUrl } from '../lib/inkEngine';
import { McqTestRunner } from './McqTestRunner';
import { McqPaperExportModal } from './McqPaperExportModal';

interface McqBoardModalProps {
  pageText: string;
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onLiveRoomChange?: (url: string, question: string) => void;
  onShareToBatch?: (url: string, question: string) => void;
  initialView?: 'edit' | 'bulk' | 'test' | 'present' | 'qr' | 'live';
  onClose: () => void;
}

type OptKey = 'A' | 'B' | 'C' | 'D';
const BN_MAP: Record<OptKey, string> = { A: 'ক', B: 'খ', C: 'গ', D: 'ঘ' };

interface McqResponseRecord {
  deviceId: string;
  name: string;
  roll: string;
  choice: OptKey;
  ts: number;
}

interface McqParticipant {
  deviceId: string;
  name: string;
  roll: string;
  joinedAt: number;
}

interface WrongDetailItem {
  qNum: number;
  picked: OptKey;
  correct: OptKey;
}

interface LeaderboardEntry {
  rank: number;
  deviceId: string;
  name: string;
  roll: string;
  phone?: string;
  score: number;
  right?: number;
  wrong?: number;
  skipped?: number;
  negativeMark?: number;
  deducted?: number;
  netScore?: number;
  answered: number;
  submittedAt?: number;
  totalQuestions: number;
  accuracyPct: number;
  wrongItems?: WrongDetailItem[];
}

interface QuizQuestionItem {
  question: string;
  options: Record<OptKey, string>;
  correct: OptKey | '';
}

interface McqLivePayload {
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
  correctCount?: number | null;
  wrongCount?: number | null;
  topChoice?: OptKey | null;
  accuracyPct: number | null;
  quizIndex?: number;
  quizTotal?: number;
  studentQuiz?: Array<{ question: string; options: Record<OptKey, string>; correct?: OptKey }>;
  answerKey?: OptKey[];
  leaderboard?: LeaderboardEntry[];
  participants?: McqParticipant[];
  responses?: McqResponseRecord[];
}

function parseMcqBlock(raw: string): {
  question: string;
  options: Record<OptKey, string>;
} | null {
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 3) return null;
  const optMap: Partial<Record<OptKey, string>> = {};
  const qLines: string[] = [];
  const bnToEn: Record<string, OptKey> = { 'ক': 'A', 'খ': 'B', 'গ': 'C', 'ঘ': 'D' };

  for (const line of lines) {
    const m = /^([A-Da-dকখগঘ])[).:\-]\s*(.+)$/.exec(line);
    if (m) {
      const k = (bnToEn[m[1]] || m[1].toUpperCase()) as OptKey;
      optMap[k] = m[2].trim();
    } else if (Object.keys(optMap).length === 0) {
      qLines.push(line);
    }
  }
  if (optMap.A && optMap.B) {
    return {
      question: qLines.join(' ') || 'Choose the correct option:',
      options: {
        A: optMap.A || '',
        B: optMap.B || '',
        C: optMap.C || '',
        D: optMap.D || '',
      },
    };
  }
  return null;
}

const BN_TO_EN_KEY: Record<string, OptKey> = { 'ক': 'A', 'খ': 'B', 'গ': 'C', 'ঘ': 'D' };

function parseBulkMcqs(raw: string): QuizQuestionItem[] {
  const blocks = raw
    .replace(/\r/g, '')
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  // If single giant block with numbered questions, split before each "2. " / "Q2:"
  const chunks: string[] = [];
  for (const b of blocks) {
    const sub = b.split(/\n(?=(?:Q?\d+[.):\-]\s+))/).map((s) => s.trim()).filter(Boolean);
    chunks.push(...sub);
  }

  const parsed: QuizQuestionItem[] = [];
  for (const chunk of chunks) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    const qLines: string[] = [];
    const optMap: Partial<Record<OptKey, string>> = {};
    let correct: OptKey | '' = '';

    for (const line of lines) {
      const ansMatch = /^(?:Ans(?:wer)?|উত্তর)\s*[:=\-]\s*([A-Da-dকখগঘ])/i.exec(line);
      if (ansMatch) {
        correct = (BN_TO_EN_KEY[ansMatch[1]] || ansMatch[1].toUpperCase()) as OptKey;
        continue;
      }
      const optMatch = /^([A-Da-dকখগঘ])[).:\-]\s*(.+)$/.exec(line);
      if (optMatch) {
        const k = (BN_TO_EN_KEY[optMatch[1]] || optMatch[1].toUpperCase()) as OptKey;
        optMap[k] = optMatch[2].trim();
        continue;
      }
      if (Object.keys(optMap).length === 0) {
        qLines.push(line.replace(/^(?:Q?\d+[.):\-]\s*)/i, '').trim());
      }
    }

    if (qLines.length > 0 && optMap.A && optMap.B) {
      parsed.push({
        question: qLines.join(' '),
        options: {
          A: optMap.A || '',
          B: optMap.B || '',
          C: optMap.C || '—',
          D: optMap.D || '—',
        },
        correct,
      });
    }
  }
  return parsed;
}

export const McqBoardModal: React.FC<McqBoardModalProps> = ({
  pageText,
  onInsertStamp,
  onLiveRoomChange,
  onShareToBatch,
  initialView = 'bulk',
  onClose,
}) => {
  const [view, setView] = useState<'edit' | 'bulk' | 'test' | 'qr' | 'live'>(
    initialView === 'edit' ? 'bulk' : initialView === 'present' ? 'qr' : initialView
  );
  const [question, setQuestion] = useState('Which gate outputs 1 only when BOTH inputs are 1?');
  const [options, setOptions] = useState<Record<OptKey, string>>({
    A: 'OR Gate',
    B: 'AND Gate',
    C: 'NOR Gate',
    D: 'XOR Gate',
  });
  const [correct, setCorrect] = useState<OptKey>('B');
  const [showAnswer, setShowAnswer] = useState(false);

  // Bulk / AI Quiz Builder state
  const [bulkText, setBulkText] = useState(
    `1. Which gate outputs 1 only when all inputs are 1?\nA) OR\nB) AND\nC) XOR\nD) NOR\nAns: B\n\n2. HTML এর পূর্ণরূপ কী?\nক) Hyper Text Markup Language\nখ) High Text Machine Language\nগ) Hyperlink Text Mode\nঘ) Home Tool Markup\nউত্তর: ক`
  );
  const [quizList, setQuizList] = useState<QuizQuestionItem[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [bulkMsg, setBulkMsg] = useState('');

  // Live QR Polling state
  const [roomCode, setRoomCode] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [liveState, setLiveState] = useState<McqLivePayload | null>(null);
  const [liveError, setLiveError] = useState('');
  const [liveSubTab, setLiveSubTab] = useState<'responses' | 'leaderboard' | 'answerkey'>('leaderboard');
  const [copied, setCopied] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [draftAnswerKey, setDraftAnswerKey] = useState<Record<number, OptKey>>({});
  const [quickKeyText, setQuickKeyText] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keyStatusMsg, setKeyStatusMsg] = useState('');
  const [waPanelOpen, setWaPanelOpen] = useState(false);
  const [waTargetRole, setWaTargetRole] = useState<'student' | 'parent' | 'both'>('student');
  const [waSendingAll, setWaSendingAll] = useState(false);
  const [waBroadcastMsg, setWaBroadcastMsg] = useState('');
  const [waSentIds, setWaSentIds] = useState<Record<string, boolean>>({});
  const [manualPhones, setManualPhones] = useState<Record<string, string>>({});
  const [groupCopied, setGroupCopied] = useState(false);
  const [quizTitle, setQuizTitle] = useState('MCQ Test');
  const [qrLinkMode, setQrLinkMode] = useState<'auto' | 'preview'>('auto');
  const [customOriginSaved, setCustomOriginSaved] = useState(() => getCustomPublicOrigin());
  const [customOriginDraft, setCustomOriginDraft] = useState(() => getCustomPublicOrigin());
  const [showUrlEditor, setShowUrlEditor] = useState(false);
  const [urlSaveNote, setUrlSaveNote] = useState('');
  const [showPaperExport, setShowPaperExport] = useState(false);
  const [teacherLeftSec, setTeacherLeftSec] = useState<number | null>(null);
  const [selectedTimerMin, setSelectedTimerMin] = useState<number>(10);
  const bottomCardRef = useRef<HTMLDivElement>(null);
  const tutorStudents = useMemo(() => loadLocalTutorData().students.filter((s) => !s.deletedAt), []);

  // Keep live timer countdown synced on teacher view
  useEffect(() => {
    const endsAt = liveState?.timerEndsAt || 0;
    if (!endsAt) {
      setTeacherLeftSec(null);
      return;
    }
    const tick = () => setTeacherLeftSec(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [liveState?.timerEndsAt]);

  // Persist latest live MCQ results & room backup locally so Report Card & restore work after refresh/restart
  useEffect(() => {
    if (!liveState || !liveState.code) return;
    try {
      const questionsForBackup =
        liveState.studentQuiz && liveState.studentQuiz.length > 0
          ? liveState.studentQuiz.map((q, i) => ({
              question: q.question,
              options: q.options,
              correct: draftAnswerKey[i] || liveState.answerKey?.[i] || q.correct || '',
            }))
          : [];
      if (questionsForBackup.length > 0) {
        localStorage.setItem(
          'mw_saved_mcq_room',
          JSON.stringify({
            code: liveState.code,
            title: liveState.title || quizTitle,
            mode: liveState.mode || 'self',
            negativeMark: liveState.negativeMark || 0,
            durationMinutes: liveState.durationMinutes || 0,
            questions: questionsForBackup,
            savedAt: Date.now(),
          })
        );
      }
      if (liveState.leaderboard && liveState.leaderboard.length > 0) {
        localStorage.setItem(
          'mw_last_mcq_results',
          JSON.stringify({
            code: liveState.code,
            title: liveState.title || quizTitle,
            updatedAt: Date.now(),
            rows: liveState.leaderboard.map((r) => ({
              name: r.name,
              roll: r.roll,
              right: r.right ?? r.score,
              wrong: r.wrong ?? 0,
              skipped: r.skipped ?? 0,
              netScore: r.netScore ?? r.right ?? r.score,
              totalQuestions: r.totalQuestions,
            })),
          })
        );
      }
    } catch {
      // ignore storage errors
    }
  }, [liveState, draftAnswerKey, quizTitle]);

  const isDevPreview = checkDevPreviewOrigin();
  const activeShareOrigin =
    qrLinkMode === 'preview' ? getPublicShareOrigin('preview') : customOriginSaved || getPublicShareOrigin('auto');
  const pollUrl = roomCode ? `${activeShareOrigin}/?mcq=${roomCode}` : '';

  const jumpToLiveTab = (tab: 'leaderboard' | 'answerkey' | 'responses') => {
    setLiveSubTab(tab);
    window.setTimeout(() => {
      bottomCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  // Re-generate high-contrast QR whenever room URL changes (mode switch or custom URL save)
  useEffect(() => {
    if (!pollUrl) {
      setQrUrl('');
      return;
    }
    let cancelled = false;
    buildScannableQr(pollUrl, 280)
      .then((u) => {
        if (!cancelled) setQrUrl(u);
      })
      .catch(() => {
        if (!cancelled) setQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [pollUrl]);

  // Connect SSE when Live QR room is active
  useEffect(() => {
    if (!roomCode) return;
    const es = new EventSource(`/api/mcq/session/${encodeURIComponent(roomCode)}/stream?teacher=1`);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as McqLivePayload;
        setLiveState(data);
        if (data.answerKey && data.answerKey.length > 0) {
          setDraftAnswerKey((prev) => {
            if (Object.keys(prev).length === data.answerKey!.length) return prev;
            const next: Record<number, OptKey> = {};
            data.answerKey!.forEach((k, i) => {
              next[i] = prev[i] || k;
            });
            return next;
          });
        }
      } catch {
        // ignore bad chunk
      }
    };
    es.onerror = () => {
      setLiveError('Live stream disconnected — retrying…');
    };
    es.onopen = () => setLiveError('');
    return () => es.close();
  }, [roomCode]);

  const handleAutoParsePage = () => {
    const parsed = parseMcqBlock(pageText);
    if (parsed) {
      setQuestion(parsed.question);
      setOptions(parsed.options);
    }
  };

  const startOrPushLivePoll = async (resetVotes = false, targetView: 'qr' | 'live' = 'qr') => {
    setPushing(true);
    setLiveError('');
    try {
      const resp = await fetch('/api/mcq/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: roomCode || undefined,
          question,
          options,
          correct,
          resetVotes,
        }),
      });
      const data = (await resp.json()) as McqLivePayload & { error?: string };
      if (!resp.ok || !data.code) throw new Error(data.error || 'Could not start live room');
      setRoomCode(data.code);
      setLiveState(data);
      const url = `${activeShareOrigin}/?mcq=${data.code}`;
      const qr = await buildScannableQr(url, 320);
      setQrUrl(qr);
      onLiveRoomChange?.(url, data.question || question);
      setView(targetView);
    } catch {
      setLiveError('Could not launch Live QR Poll. Check server connection.');
    } finally {
      setPushing(false);
    }
  };

  const sendLiveControl = async (
    action:
      | 'reveal'
      | 'hide'
      | 'reset'
      | 'publishResults'
      | 'hideResults'
      | 'modeSelf'
      | 'modeLive'
      | 'instantResultOn'
      | 'instantResultOff'
      | 'setNegative'
      | 'setTimer'
      | 'startTimer'
      | 'stopTimer',
    extra?: { negativeMark?: number; durationMinutes?: number }
  ) => {
    if (!roomCode) return;
    try {
      const resp = await fetch(`/api/mcq/session/${encodeURIComponent(roomCode)}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...(extra || {}) }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as McqLivePayload;
        setLiveState(data);
      }
    } catch {
      setLiveError('Failed to send control command.');
    }
  };

  const restoreSavedRoom = async () => {
    try {
      const raw = localStorage.getItem('mw_saved_mcq_room');
      if (!raw) {
        setLiveError('No backed-up MCQ room found yet.');
        return;
      }
      const saved = JSON.parse(raw) as {
        code?: string;
        title?: string;
        mode?: 'live' | 'self';
        negativeMark?: number;
        durationMinutes?: number;
        questions?: QuizQuestionItem[];
      };
      const resp = await fetch('/api/mcq/session/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saved),
      });
      const data = (await resp.json()) as McqLivePayload & { error?: string };
      if (!resp.ok || !data.code) throw new Error(data.error || 'Restore failed');
      setRoomCode(data.code);
      setLiveState(data);
      setLiveError('');
      setView('live');
    } catch {
      setLiveError('Could not restore saved room backup.');
    }
  };

  const applyQuickAnswerKey = () => {
    const raw = quickKeyText.trim();
    if (!raw) return;
    const bnMap: Record<string, OptKey> = { ক: 'A', খ: 'B', গ: 'C', ঘ: 'D' };
    const totalQ = liveState?.studentQuiz?.length || quizList.length || 0;
    const next: Record<number, OptKey> = { ...draftAnswerKey };
    const numbered = [...raw.matchAll(/(\d+)\s*[.):\-=]?\s*([A-Da-dকখগঘ])/g)];
    let updated = 0;
    if (numbered.length >= 2) {
      for (const m of numbered) {
        const idx = Number(m[1]) - 1;
        const key = (bnMap[m[2]] || m[2].toUpperCase()) as OptKey;
        if (idx >= 0 && (totalQ === 0 || idx < totalQ)) {
          next[idx] = key;
          updated += 1;
        }
      }
    } else {
      const letters = [...raw.matchAll(/([A-Da-dকখগঘ])/g)];
      letters.forEach((m, idx) => {
        if (totalQ === 0 || idx < totalQ) {
          next[idx] = (bnMap[m[1]] || m[1].toUpperCase()) as OptKey;
          updated += 1;
        }
      });
    }
    if (updated === 0) {
      setKeyStatusMsg('Use format like: 1A 2C 3B 4D or A B C D or ক খ গ ঘ');
      return;
    }
    setDraftAnswerKey(next);
    setKeyStatusMsg(`Loaded ${updated} answer${updated > 1 ? 's' : ''} — click Save & Publish!`);
  };

  const saveAnswerKey = async (publish: boolean) => {
    if (!roomCode) return;
    setSavingKey(true);
    setKeyStatusMsg('');
    try {
      const resp = await fetch(`/api/mcq/session/${encodeURIComponent(roomCode)}/answer-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: draftAnswerKey, publish }),
      });
      if (!resp.ok) throw new Error('Failed');
      const data = (await resp.json()) as McqLivePayload;
      setLiveState(data);
      if (data.correct) setCorrect(data.correct);
      setKeyStatusMsg(
        publish
          ? 'Answer Key saved & published! All student scores updated live.'
          : 'Answer Key saved. Scores recalculated here.'
      );
      if (publish) {
        setLiveSubTab('leaderboard');
      }
    } catch {
      setKeyStatusMsg('Could not save Answer Key. Check server connection.');
    } finally {
      setSavingKey(false);
    }
  };

  const navigateQuiz = async (action: 'prev' | 'next' | 'goto', index?: number) => {
    if (!roomCode) return;
    try {
      const resp = await fetch(`/api/mcq/session/${encodeURIComponent(roomCode)}/quiz`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, index }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as McqLivePayload;
        setLiveState(data);
        setQuestion(data.question);
        setOptions(data.options);
        if (data.correct) setCorrect(data.correct);
      }
    } catch {
      setLiveError('Could not switch quiz question.');
    }
  };

  const handleBulkParse = () => {
    const parsed = parseBulkMcqs(bulkText);
    if (!parsed.length) {
      setBulkMsg('Could not detect MCQ format. Use A)/B)/C)/D) or ক)/খ)/গ)/ঘ) and Ans:/উত্তর:, or try AI Convert.');
      return;
    }
    setQuizList(parsed);
    setBulkMsg(`Parsed ${parsed.length} question${parsed.length > 1 ? 's' : ''}! Ready to launch QR Quiz.`);
  };

  const handleAiConvert = async () => {
    if (!bulkText.trim()) return;
    setAiBusy(true);
    setBulkMsg('Converting with AI…');
    try {
      const resp = await fetch('/api/ai-parse-mcq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: bulkText }),
      });
      const data = (await resp.json()) as { questions?: QuizQuestionItem[]; error?: string };
      if (!resp.ok || !Array.isArray(data.questions) || !data.questions.length) {
        setBulkMsg(data.error || 'AI could not extract MCQs — try Format & Parse (offline).');
        return;
      }
      setQuizList(data.questions);
      setBulkMsg(`AI extracted ${data.questions.length} MCQ question${data.questions.length > 1 ? 's' : ''}!`);
    } catch {
      setBulkMsg('Server unavailable for AI Convert — use Format & Parse instead.');
    } finally {
      setAiBusy(false);
    }
  };

  const launchQuizList = async (itemsToLoad?: QuizQuestionItem[], titleOverride?: string) => {
    const list = itemsToLoad && itemsToLoad.length ? itemsToLoad : quizList.length ? quizList : parseBulkMcqs(bulkText);
    if (!list.length) {
      setBulkMsg('Add at least 1 formatted question first.');
      return;
    }
    setPushing(true);
    setLiveError('');
    try {
      const nextTitle = (titleOverride || quizTitle || 'MCQ Test').trim().slice(0, 80);
      setQuizTitle(nextTitle);
      let targetCode = roomCode;
      const createFreshRoom = async (): Promise<string> => {
        const initResp = await fetch('/api/mcq/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: nextTitle,
            question: list[0].question,
            options: list[0].options,
            correct: list[0].correct,
          }),
        });
        const initData = (await initResp.json()) as McqLivePayload;
        if (!initResp.ok || !initData.code) throw new Error('Could not create room');
        setRoomCode(initData.code);
        return initData.code;
      };

      if (!targetCode) {
        targetCode = await createFreshRoom();
      }

      const loadQuizInto = (codeToUse: string) =>
        fetch(`/api/mcq/session/${encodeURIComponent(codeToUse)}/quiz`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'load',
            title: nextTitle,
            mode: list.length > 1 ? 'self' : 'live',
            showResultOnSubmit: false,
            questions: list,
          }),
        });

      let resp = await loadQuizInto(targetCode);
      // If an older room code expired after server restart, automatically start a fresh room
      if (resp.status === 404) {
        targetCode = await createFreshRoom();
        resp = await loadQuizInto(targetCode);
      }
      if (!resp.ok) throw new Error('Could not load quiz');
      const data = (await resp.json()) as McqLivePayload;
      setLiveState(data);
      const initialKey: Record<number, OptKey> = {};
      list.forEach((q, idx) => {
        if (q.correct) initialKey[idx] = q.correct;
      });
      setDraftAnswerKey(initialKey);
      setQuizList(list);
      setQuestion(data.question);
      setOptions(data.options);
      if (data.correct) setCorrect(data.correct);
      setWaSentIds({});
      setLiveSubTab('leaderboard');
      const nextUrl = `${activeShareOrigin}/?mcq=${targetCode}`;
      const qr = await buildScannableQr(nextUrl, 320);
      setQrUrl(qr);
      onLiveRoomChange?.(nextUrl, data.question);
      setView('qr');
    } catch {
      setBulkMsg('Could not launch Multi-Q QR Quiz. Check server connection.');
    } finally {
      setPushing(false);
    }
  };

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const stampMcqCard = () => {
    const optSvg = (['A', 'B', 'C', 'D'] as OptKey[])
      .map((k, i) => {
        const y = 110 + i * 44;
        const isRight = showAnswer && k === correct;
        return `<rect x="24" y="${y}" width="472" height="36" rx="8" fill="${isRight ? '#dcfce7' : '#f8fafc'}" stroke="${isRight ? '#15803d' : '#cbd5e1'}" stroke-width="1.8"/>
          <text x="40" y="${y + 23}" font-size="14" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="700" fill="${isRight ? '#14532d' : '#7c1627'}">${k}.</text>
          <text x="66" y="${y + 23}" font-size="14" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" fill="#0f172a">${esc(options[k].slice(0, 54))}</text>`;
      })
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="305" viewBox="0 0 520 305">
      <rect x="2" y="2" width="516" height="301" rx="14" fill="#ffffff" stroke="#7c1627" stroke-width="2.5"/>
      <text x="24" y="34" font-size="12" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" fill="#7c1627">MCQ QUIZ</text>
      <text x="24" y="68" font-size="17" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="700" fill="#14213d">${esc(question.slice(0, 52))}</text>
      <text x="24" y="90" font-size="15" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="600" fill="#334155">${esc(question.slice(52, 108))}</text>
      ${optSvg}
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), 520, 305, 'MCQ Question');
    onClose();
  };

  const stampAnalysisChart = () => {
    const counts = liveState?.counts || { A: 0, B: 0, C: 0, D: 0 };
    const total = liveState?.total || 0;
    const revealed = liveState ? liveState.revealed : showAnswer;
    const ans = (liveState?.correct || correct) as OptKey;
    const acc = total > 0 ? Math.round((counts[ans] / total) * 100) : 0;

    const bars = (['A', 'B', 'C', 'D'] as OptKey[])
      .map((k, i) => {
        const y = 98 + i * 48;
        const pct = total > 0 ? Math.round((counts[k] / total) * 100) : 0;
        const barW = Math.max(0, Math.round((pct / 100) * 330));
        const isRight = revealed && k === ans;
        return `
          <text x="24" y="${y + 22}" font-size="14" font-weight="800" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" fill="${isRight ? '#15803d' : '#7c1627'}">${k} (${BN_MAP[k]})</text>
          <rect x="88" y="${y + 4}" width="330" height="26" rx="7" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1"/>
          <rect x="88" y="${y + 4}" width="${barW}" height="26" rx="7" fill="${isRight ? '#16a34a' : '#7c1627'}"/>
          <text x="428" y="${y + 22}" font-size="13" font-weight="700" font-family="IBM Plex Mono, monospace" fill="#0f172a">${counts[k]} (${pct}%)</text>
        `;
      })
      .join('');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="330" viewBox="0 0 540 330">
      <rect x="2" y="2" width="536" height="326" rx="14" fill="#ffffff" stroke="#7c1627" stroke-width="2.5"/>
      <text x="24" y="34" font-size="12" font-family="Plus Jakarta Sans, sans-serif" font-weight="800" fill="#7c1627">MCQ LIVE POLL ANALYSIS ${roomCode ? `· ROOM ${roomCode}` : ''}</text>
      <text x="24" y="60" font-size="16" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="700" fill="#14213d">${esc(question.slice(0, 56))}</text>
      <text x="24" y="80" font-size="12" font-family="IBM Plex Mono, monospace" fill="#475569">Total Responses: ${total}${revealed ? `  |  Correct (${ans}): ${acc}%` : ''}</text>
      ${bars}
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), 540, 330, 'MCQ Poll Analysis');
    onClose();
  };

  const copyPollLink = async () => {
    if (!pollUrl) return;
    const ok = await copyLinkReliable(pollUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleSaveCustomOrigin = () => {
    const clean = setCustomPublicOrigin(customOriginDraft);
    if (customOriginDraft.trim() && !clean) {
      setUrlSaveNote('সঠিক https:// লিংক দিন');
      return;
    }
    setCustomOriginSaved(clean);
    setCustomOriginDraft(clean);
    if (clean) setQrLinkMode('auto');
    setUrlSaveNote(clean ? 'সেভ হয়েছে ✓ সব QR এখন এই লিংকে চলবে' : 'Default লিংকে ফিরে গেছে');
    window.setTimeout(() => setUrlSaveNote(''), 2500);
  };

  const exportCsv = () => {
    const rows = liveState?.responses || [];
    if (rows.length === 0) return;
    const ans = (liveState?.correct || correct) as OptKey;
    const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = 'Name,Student ID / Roll,Choice,Status\n';
    const body = rows
      .map((r) =>
        [
          csvEscape(r.name),
          csvEscape(r.roll || ''),
          r.choice,
          r.choice === ans ? 'Correct' : 'Wrong',
        ].join(',')
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mcq-results-${roomCode || 'quiz'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAttendanceCsv = () => {
    const people = liveState?.participants || [];
    if (people.length === 0) return;
    const answeredIds = new Set((liveState?.responses || []).map((r) => r.deviceId));
    const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = 'Name,Student ID / Roll,Joined At,Answered Current Q\n';
    const body = people
      .map((p) =>
        [
          csvEscape(p.name),
          csvEscape(p.roll || ''),
          csvEscape(new Date(p.joinedAt).toLocaleString()),
          answeredIds.has(p.deviceId) ? 'Yes' : 'No',
        ].join(',')
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${roomCode || 'class'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const matchTutorStudent = (name: string) => {
    const clean = name.trim().toLowerCase();
    if (!clean) return null;
    return (
      tutorStudents.find((s) => s.name.trim().toLowerCase() === clean) ||
      tutorStudents.find((s) => s.name.trim().toLowerCase().includes(clean) || clean.includes(s.name.trim().toLowerCase())) ||
      null
    );
  };

  const getStudentPhone = (row: LeaderboardEntry): { studentPhone: string; parentPhone: string } => {
    const manual = manualPhones[row.deviceId];
    const matched = matchTutorStudent(row.name);
    const st = manual || row.phone || matched?.studentPhone || '';
    const pa = matched?.parentPhone || '';
    return { studentPhone: st, parentPhone: pa };
  };

  const activeAnswerKeyList: Array<OptKey | ''> = useMemo(() => {
    const total = liveState?.studentQuiz?.length || liveState?.quizTotal || 0;
    const out: Array<OptKey | ''> = [];
    for (let i = 0; i < total; i++) {
      out.push(draftAnswerKey[i] || liveState?.answerKey?.[i] || liveState?.studentQuiz?.[i]?.correct || '');
    }
    return out;
  }, [draftAnswerKey, liveState]);

  const buildAnswerKeySummaryText = () =>
    activeAnswerKeyList
      .map((k, idx) => (k ? `${idx + 1}-${k}(${BN_MAP[k]})` : `${idx + 1}-?`))
      .join(', ');

  const buildStudentResultWaMessage = (row: LeaderboardEntry) => {
    const right = row.right ?? row.score;
    const wrong = row.wrong ?? Math.max(0, row.answered - right);
    const skip = row.skipped ?? Math.max(0, row.totalQuestions - row.answered);
    const title = liveState?.title || quizTitle || 'MCQ Test';
    const wrongList = (row.wrongItems || [])
      .slice(0, 12)
      .map((w) => `Q${w.qNum}: তোমার ${w.picked}, সঠিক ${w.correct}(${BN_MAP[w.correct]})`)
      .join('\n');
    const keyText = buildAnswerKeySummaryText();
    const hasNeg = (row.negativeMark || liveState?.negativeMark || 0) > 0;
    const netScore = row.netScore ?? right;
    return [
      `আসসালামু আলাইকুম ${row.name} (Roll: ${row.roll || '-'})!`,
      `📝 ${title} — তোমার রেজাল্ট:`,
      `✅ ঠিক: ${right} টি`,
      `❌ ভুল: ${wrong} টি`,
      `⏭ স্কিপ: ${skip} টি`,
      hasNeg ? `➖ নেগেটিভ কাটা: -${row.deducted ?? 0} (-${row.negativeMark || liveState?.negativeMark}/ভুল)` : '',
      `📊 স্কোর: ${netScore}/${row.totalQuestions} (${row.accuracyPct}%)`,
      wrongList ? `\nভুল হওয়া প্রশ্ন ও সঠিক উত্তর:\n${wrongList}` : `\nঅসাধারণ! কোনো ভুল নেই!`,
      keyText ? `\n🔑 সম্পূর্ণ Answer Key:\n${keyText}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const buildGroupSummaryWaMessage = () => {
    const rows = liveState?.leaderboard || [];
    const title = liveState?.title || quizTitle || 'MCQ Test';
    const roomNeg = liveState?.negativeMark || 0;
    const rankLines = rows
      .slice(0, 30)
      .map((r) => {
        const right = r.right ?? r.score;
        const wrong = r.wrong ?? Math.max(0, r.answered - right);
        const skip = r.skipped ?? Math.max(0, r.totalQuestions - r.answered);
        const hasNeg = (r.negativeMark || roomNeg) > 0;
        const net = r.netScore ?? right;
        const negPart = hasNeg && (r.deducted || 0) > 0 ? ` [-${r.deducted}]` : '';
        return `${r.rank}. ${r.name} (${r.roll || '-'}) — ✅${right} ❌${wrong} ⏭${skip}${negPart} → ${net}/${r.totalQuestions}`;
      })
      .join('\n');
    return [
      `📊 ${title} — ফলাফল ও Answer Key`,
      roomNeg > 0 ? `➖ নেগেটিভ মার্কিং: -${roomNeg}/ভুল` : '',
      rankLines ? `\n${rankLines}` : '\n(এখনো কেউ উত্তর জমা দেয়নি)',
      activeAnswerKeyList.length ? `\n🔑 Answer Key:\n${buildAnswerKeySummaryText()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleBroadcastResultsWhatsApp = async () => {
    const rows = liveState?.leaderboard || [];
    if (rows.length === 0) {
      setWaBroadcastMsg('No student results yet.');
      return;
    }
    setWaPanelOpen(true);
    setWaSendingAll(true);
    setWaBroadcastMsg('');

    // Build payload for server-side auto WhatsApp API (if configured)
    const items: Array<{ studentId: string; name: string; parentPhone: string; subject: string; message: string; eventType: 'mcq_link' }> = [];
    for (const row of rows) {
      const phones = getStudentPhone(row);
      const inlinePhone = (manualPhones[row.deviceId] || '').trim();
      const msg = buildStudentResultWaMessage(row);
      const targets: string[] = [];
      if (inlinePhone) {
        targets.push(inlinePhone);
      } else {
        if (waTargetRole === 'student' || waTargetRole === 'both') {
          if (phones.studentPhone) targets.push(phones.studentPhone);
        }
        if (waTargetRole === 'parent' || waTargetRole === 'both') {
          if (phones.parentPhone && phones.parentPhone !== phones.studentPhone) targets.push(phones.parentPhone);
        }
      }
      for (const p of targets) {
        items.push({
          studentId: row.deviceId,
          name: row.name,
          parentPhone: p,
          subject: `${liveState?.title || 'MCQ'} Result`,
          message: msg,
          eventType: 'mcq_link',
        });
      }
    }

    if (items.length === 0) {
      setWaSendingAll(false);
      setWaBroadcastMsg(
        'Phone numbers missing — add student/parent WhatsApp numbers below or tap Copy Group Summary!'
      );
      return;
    }

    try {
      const resp = await fetch('/api/tutor/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'whatsapp', items }),
      });
      const resJson = (await resp.json()) as {
        ok?: boolean;
        fallback?: string;
        summary?: { sent?: number; failed?: number };
      };
      if (resp.ok && resJson.ok && (resJson.summary?.sent || 0) > 0) {
        const sentMap: Record<string, boolean> = {};
        items.forEach((it) => {
          sentMap[it.studentId] = true;
        });
        setWaSentIds((prev) => ({ ...prev, ...sentMap }));
        setWaBroadcastMsg(`Auto-sent results to ${resJson.summary?.sent} WhatsApp number(s)!`);
      } else {
        setWaBroadcastMsg(
          'Auto WhatsApp API not configured on server — use the 1-Click Send buttons below or Copy Group Summary!'
        );
      }
    } catch {
      setWaBroadcastMsg('Use the 1-Click WhatsApp buttons below to send results & answer key.');
    } finally {
      setWaSendingAll(false);
    }
  };

  const openOneClickWa = (deviceId: string, phone: string, text: string) => {
    const url = buildWhatsAppUrl(phone, text);
    setWaSentIds((prev) => ({ ...prev, [deviceId]: true }));
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const exportLeaderboardCsv = () => {
    const rows = liveState?.leaderboard || [];
    if (rows.length === 0) return;
    const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = 'Rank,Name,Student ID / Roll,Right,Wrong,Skipped,Negative Deducted,Net Score,Total Questions,Accuracy %\n';
    const body = rows
      .map((r) => {
        const right = r.right ?? r.score;
        const wrong = r.wrong ?? Math.max(0, r.answered - right);
        const skip = r.skipped ?? Math.max(0, r.totalQuestions - r.answered);
        const deducted = r.deducted ?? 0;
        const net = r.netScore ?? right;
        return [
          r.rank,
          csvEscape(r.name),
          csvEscape(r.roll || ''),
          right,
          wrong,
          skip,
          deducted,
          net,
          r.totalQuestions,
          `${r.accuracyPct}%`,
        ].join(',');
      })
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leaderboard-${roomCode || 'quiz'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const waitingStudents = (liveState?.participants || []).filter(
    (p) => !(liveState?.responses || []).some((r) => r.deviceId === p.deviceId)
  );

  return (
    <div
      className={`no-print fixed inset-3 z-[65] m-auto flex max-h-[92vh] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl transition-all dark:border-slate-700 dark:bg-slate-900 ${
        view === 'test' || view === 'live' ? 'max-w-[980px]' : 'max-w-[780px]'
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Dynamic MCQ &amp; Live Student QR Poll
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-0.5 text-[11px] font-bold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setView('bulk')}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${view === 'bulk' ? 'bg-white text-[#7c1627] shadow-sm dark:bg-slate-900 dark:text-[#f1a7b3]' : 'text-slate-600 dark:text-slate-300'}`}
          >
            <Sparkles className="h-3 w-3" />
            Bulk / AI Quiz
          </button>
          <button
            type="button"
            onClick={() => setView('test')}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${view === 'test' ? 'bg-white text-[#7c1627] shadow-sm dark:bg-slate-900 dark:text-[#f1a7b3]' : 'text-slate-600 dark:text-slate-300'}`}
          >
            <FileUp className="h-3 w-3" />
            PDF / Word Test
          </button>
          <button
            type="button"
            onClick={() => (roomCode ? setView('qr') : startOrPushLivePoll(false, 'qr'))}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${view === 'qr' ? 'bg-[#7c1627] text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'}`}
          >
            <QrCode className="h-3.5 w-3.5" />
            QR Scan
          </button>
          <button
            type="button"
            onClick={() => (roomCode ? setView('live') : startOrPushLivePoll(false, 'live'))}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${view === 'live' ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'}`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Results &amp; WA
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {view === 'edit' && (
        <div className="thin-scroll flex-1 space-y-3 overflow-y-auto text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Question
            </span>
            {parseMcqBlock(pageText) && (
              <button
                type="button"
                onClick={handleAutoParsePage}
                className="font-semibold text-[#7c1627] underline dark:text-[#f1a7b3]"
              >
                Import MCQ from Active Page
              </button>
            )}
          </div>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm font-medium outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
          />

          <div className="space-y-2">
            {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => (
              <div key={k} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCorrect(k)}
                  className={`flex h-9 w-11 shrink-0 flex-col items-center justify-center rounded-lg border font-bold ${
                    correct === k
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800'
                  }`}
                  title="Mark as correct answer"
                >
                  <span className="text-xs leading-none">{k}</span>
                  <span className="text-[9px] leading-tight opacity-85">{BN_MAP[k]}</span>
                </button>
                <input
                  type="text"
                  value={options[k]}
                  onChange={(e) => setOptions((o) => ({ ...o, [k]: e.target.value }))}
                  placeholder={`Option ${k}…`}
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            Green letter marks the hidden correct answer. Supports English (A/B/C/D) &amp; Bangla (ক/খ/গ/ঘ).
          </p>

          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => startOrPushLivePoll(Boolean(roomCode), 'qr')}
              disabled={pushing}
              className="col-span-3 flex items-center justify-center gap-1.5 rounded-lg bg-[#7c1627] py-2.5 font-bold text-white shadow hover:bg-[#61111e] disabled:opacity-60"
            >
              <QrCode className="h-4 w-4" />
              {roomCode ? 'Push New Q to QR Scan' : 'Launch QR Scan'}
            </button>
          </div>
          <button
            type="button"
            onClick={stampMcqCard}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 font-medium hover:border-[#7c1627] dark:border-slate-700"
          >
            <Stamp className="h-3.5 w-3.5" />
            Stamp MCQ Card onto Board
          </button>
        </div>
      )}

      {view === 'bulk' && (
        <div className="thin-scroll flex-1 space-y-3 overflow-y-auto text-xs">
          <div className="rounded-xl border border-[#7c1627]/20 bg-[#fcf3f5] p-3 text-[11px] leading-relaxed text-slate-700 dark:bg-[#2c1419] dark:text-slate-200">
            Paste multiple English or বাংলা questions below — then click <strong>Format &amp; Parse</strong> (works offline) or <strong>AI Convert</strong> (converts even messy/raw notes into MCQs). Run the whole quiz on ONE QR code with live Leaderboard!
          </div>

          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={8}
            placeholder="Paste questions with A)/B)/C)/D) or ক)/খ)/গ)/ঘ) and Ans:/উত্তর:, OR paste raw class notes and hit AI Convert…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={handleBulkParse}
              className="rounded-lg border border-slate-300 bg-white py-2 font-bold text-slate-800 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              Format &amp; Parse (Offline)
            </button>
            <button
              type="button"
              onClick={handleAiConvert}
              disabled={aiBusy}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#7c1627]/40 bg-[#fcf3f5] py-2 font-bold text-[#7c1627] hover:bg-[#f8e4e8] disabled:opacity-60 dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiBusy ? 'Converting…' : 'AI Convert → MCQs'}
            </button>
            <button
              type="button"
              onClick={() => launchQuizList()}
              disabled={pushing}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-[#7c1627] py-2 font-bold text-white hover:bg-[#61111e] disabled:opacity-60"
            >
              <QrCode className="h-3.5 w-3.5" />
              Launch Multi-Q QR
            </button>
          </div>

          {bulkMsg && (
            <div className="rounded-lg bg-slate-100 px-3 py-2 text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              {bulkMsg}
            </div>
          )}

          {quizList.length > 0 && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                <span>
                  Quiz Queue ({quizList.length} Questions)
                  {quizList.some((q) => !q.correct) && (
                    <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                      {quizList.filter((q) => !q.correct).length} উত্তর বাকি — নিচে A/B/C/D ট্যাপ করুন
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setQuizList([])}
                  className="text-slate-400 hover:text-red-600"
                >
                  Clear
                </button>
              </div>
              {quizList.map((q, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-2.5 ${
                    !q.correct
                      ? 'border-amber-300 bg-amber-50/40 dark:border-amber-700/60 dark:bg-amber-950/20'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {q.question}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                      {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() =>
                            setQuizList((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, correct: k } : item))
                            )
                          }
                          title={`Set correct answer: ${k} (${BN_MAP[k]})`}
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold transition ${
                            q.correct === k
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700'
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-1.5 grid grid-cols-1 gap-1 text-[10.5px] sm:grid-cols-2">
                    {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() =>
                          setQuizList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, correct: k } : item))
                          )
                        }
                        className={`rounded-md border px-2 py-1 text-left transition ${
                          q.correct === k
                            ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#7c1627]/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {k} ({BN_MAP[k]}) {q.options[k]} {q.correct === k ? '✓' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'test' && (
        <McqTestRunner
          pushing={pushing}
          onPushToLiveQuiz={(qs, title) => {
            void launchQuizList(
              qs.map((q) => ({
                question: q.question,
                options: q.options,
                correct: q.correct,
              })),
              title
            );
          }}
        />
      )}

      {view === 'qr' && (
        <div className="thin-scroll flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto py-2 text-xs">
          {liveError && (
            <div className="w-full max-w-md rounded-lg bg-red-50 px-3 py-2 text-center font-semibold text-red-700">
              {liveError}
            </div>
          )}

          {/* Dedicated 100% Spoiler-Free QR Scan Card */}
          <div className="flex w-full max-w-lg flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 px-6 py-5 shadow-sm dark:border-slate-700 dark:bg-slate-950">
            <div className="flex w-full flex-wrap items-center justify-between gap-2 pb-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                  {liveState?.title || quizTitle || 'MCQ Test'}
                </div>
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  স্ক্যান পেজ — কোনো উত্তর দেখানো হয় না
                </div>
              </div>
              <span className="rounded-full bg-[#7c1627]/10 px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#7c1627] dark:bg-[#f1a7b3]/15 dark:text-[#f1a7b3]">
                {liveState?.joinedCount ?? 0} জন জয়েন · {liveState?.submittedCount ?? 0} সাবমিট
              </span>
            </div>

            {qrUrl ? (
              <img
                src={qrUrl}
                alt="Scan to answer MCQ"
                className="h-64 w-64 rounded-2xl border-2 border-slate-200 bg-white p-2.5 shadow-md"
              />
            ) : (
              <div className="flex h-64 w-64 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-slate-400">
                Generating QR…
              </div>
            )}

            <div className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Room Code
            </div>
            <div className="font-mono text-2xl font-black tracking-[0.25em] text-[#7c1627] dark:text-[#f1a7b3]">
              {roomCode || '------'}
            </div>

            {/* Minus Mark & Timer Quick Setup on QR Page */}
            <div className="mt-3 flex w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center gap-1">
                <span className="font-bold text-slate-600 dark:text-slate-300">Minus Mark:</span>
                <select
                  value={liveState?.negativeMark ?? 0}
                  onChange={(e) =>
                    void sendLiveControl('setNegative', { negativeMark: Number(e.target.value) })
                  }
                  className="rounded-md border border-slate-300 bg-slate-50 px-1.5 py-1 font-mono font-bold outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={0}>OFF (নেই)</option>
                  <option value={0.25}>-0.25</option>
                  <option value={0.5}>-0.50</option>
                  <option value={1}>-1.00</option>
                </select>
              </div>
              <div className="flex items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-700">
                <Clock className="h-3.5 w-3.5 text-[#7c1627] dark:text-[#f1a7b3]" />
                <select
                  value={selectedTimerMin}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    setSelectedTimerMin(m);
                    void sendLiveControl('setTimer', { durationMinutes: m });
                  }}
                  className="rounded-md border border-slate-300 bg-slate-50 px-1.5 py-1 font-mono font-bold outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                >
                  {[5, 10, 15, 20, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
                {teacherLeftSec !== null ? (
                  <>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono font-extrabold ${
                        teacherLeftSec <= 60 ? 'animate-pulse bg-red-600 text-white' : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {String(Math.floor(teacherLeftSec / 60)).padStart(2, '0')}:
                      {String(teacherLeftSec % 60).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() => void sendLiveControl('stopTimer')}
                      className="rounded-md border border-slate-300 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                    >
                      Stop
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void sendLiveControl('startTimer', { durationMinutes: selectedTimerMin })
                    }
                    className="rounded-md bg-amber-600 px-2 py-0.5 font-bold text-white hover:bg-amber-700"
                  >
                    Start
                  </button>
                )}
              </div>
            </div>

            {isDevPreview && (
              <div className="mt-2.5 grid w-full grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-0.5 text-[10px] font-bold dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setQrLinkMode('auto')}
                  className={`rounded-md py-1 transition ${
                    qrLinkMode === 'auto'
                      ? 'bg-white text-[#7c1627] shadow-xs dark:bg-slate-900 dark:text-[#f1a7b3]'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {customOriginSaved ? 'Published URL' : 'Shared Link'}
                </button>
                <button
                  type="button"
                  onClick={() => setQrLinkMode('preview')}
                  className={`rounded-md py-1 transition ${
                    qrLinkMode === 'preview'
                      ? 'bg-white text-[#7c1627] shadow-xs dark:bg-slate-900 dark:text-[#f1a7b3]'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                  title="Uses exact current preview server so same-account test phones join this room"
                >
                  Same Server
                </button>
              </div>
            )}

            <div className="mt-2.5 flex w-full flex-wrap gap-1.5">
              <button
                type="button"
                onClick={copyPollLink}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
              {pollUrl && (
                <a
                  href={pollUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  title="Test open student link in new tab"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Test Open
                </a>
              )}
              {qrUrl && (
                <button
                  type="button"
                  onClick={() => downloadDataUrl(qrUrl, `mcq-qr-${roomCode || 'room'}.png`)}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  title="Download QR PNG"
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </button>
              )}
              <button
                type="button"
                onClick={() => startOrPushLivePoll(true, 'qr')}
                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                title="Refresh / Push Current Question"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            {onShareToBatch && roomCode && (
              <button
                type="button"
                onClick={() => onShareToBatch(pollUrl, liveState?.question || question)}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-emerald-700"
              >
                <Users className="h-3.5 w-3.5" />
                Send QR Link to Batch (WA)
              </button>
            )}

            <button
              type="button"
              onClick={() => setView('live')}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#7c1627] px-4 py-2.5 text-xs font-extrabold text-white shadow hover:bg-[#61111e]"
            >
              <Trophy className="h-4 w-4" />
              সবার উত্তর ও WhatsApp দেখুন ({liveState?.submittedCount ?? 0}/{liveState?.joinedCount ?? 0}) →
            </button>

            <button
              type="button"
              onClick={() => setShowUrlEditor((v) => !v)}
              className="mt-2 flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 py-1 text-[10px] font-semibold text-slate-600 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-400"
            >
              <Globe className="h-3 w-3" />
              {customOriginSaved ? 'Published URL বদলান' : 'Custom Published URL সেট করুন'}
            </button>

            {showUrlEditor && (
              <div className="mt-1.5 w-full space-y-1 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                <input
                  type="url"
                  value={customOriginDraft}
                  onChange={(e) => setCustomOriginDraft(e.target.value)}
                  placeholder="https://master-whiteboard-1.onrender.com"
                  className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-[10px] outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={handleSaveCustomOrigin}
                    className="flex-1 rounded bg-[#7c1627] py-1 text-[10px] font-bold text-white hover:bg-[#61111e]"
                  >
                    Save URL
                  </button>
                  {customOriginSaved && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomPublicOrigin('');
                        setCustomOriginSaved('');
                        setCustomOriginDraft('');
                        setUrlSaveNote('রিসেট হয়েছে');
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                    >
                      Reset
                    </button>
                  )}
                </div>
                {urlSaveNote && (
                  <div className="text-center text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {urlSaveNote}
                  </div>
                )}
              </div>
            )}

            <div className="mt-2 text-center text-[10px] leading-snug text-slate-500">
              স্টুডেন্টরা QR স্ক্যান করে নাম ও রোল দিয়ে উত্তর দিবে। সবার সাবমিট শেষে উপরের বাটনে ক্লিক করে রেজাল্ট ও WhatsApp পাঠান।
            </div>
          </div>
        </div>
      )}

      {view === 'live' && (
        <div className="thin-scroll flex flex-1 flex-col gap-3 overflow-y-auto text-xs">
          {liveError && (
            <div className="rounded-lg bg-red-50 px-3 py-2 font-semibold text-red-700">
              {liveError}
            </div>
          )}

          {/* Crystal-Clear 3-Step Guide Strip (Bangla + English) */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setView('qr')}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800/70"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7c1627] text-[11px] font-extrabold text-white">
                ১
              </span>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-extrabold text-slate-900 dark:text-white">
                  ← QR Scan পেজ ({roomCode || '------'})
                </div>
                <div className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {liveState?.joinedCount ?? 0} জন জয়েন করেছে
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => jumpToLiveTab('answerkey')}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                liveSubTab === 'answerkey'
                  ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-500/40 dark:bg-emerald-950/40'
                  : 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-500 dark:border-emerald-900/70 dark:bg-emerald-950/20'
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-[11px] font-extrabold text-white">
                ২
              </span>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-extrabold text-emerald-900 dark:text-emerald-200">
                  সঠিক উত্তর দিন (Answer Key)
                </div>
                <div className="truncate text-[10px] text-emerald-700 dark:text-emerald-300">
                  {liveState?.quizTotal ?? 1} টি প্রশ্ন · ক্লিক করে ঠিক করুন
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => jumpToLiveTab('leaderboard')}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                liveSubTab === 'leaderboard'
                  ? 'border-[#7c1627] bg-[#fcf3f5] ring-1 ring-[#7c1627]/30 dark:bg-[#2c1419]'
                  : 'border-[#7c1627]/25 bg-[#fcf3f5]/60 hover:border-[#7c1627] dark:border-[#f1a7b3]/20 dark:bg-[#2c1419]/40'
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-600 text-[11px] font-extrabold text-white">
                ৩
              </span>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-extrabold text-[#7c1627] dark:text-[#f1c4cb]">
                  কে কয়টা ঠিক করেছে ও WhatsApp
                </div>
                <div className="truncate font-mono text-[10px] text-slate-600 dark:text-slate-300">
                  {liveState?.submittedCount ?? 0}/{liveState?.joinedCount ?? 0} সাবমিট · ঠিক/ভুল দেখুন
                </div>
              </div>
            </button>
          </div>

          {/* Live Percentage Analysis (Full Width) */}
          <div className="flex flex-col gap-2.5">
              <div className="rounded-xl border border-[#7c1627]/20 bg-[#fcf3f5] px-3.5 py-2.5 dark:bg-[#2c1419]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                  <span className="flex items-center gap-1">
                    <BarChart3 className="h-3.5 w-3.5" />
                    Auto Live Analysis
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono">
                    {(liveState?.quizTotal ?? 1) > 1 && (
                      <span className="flex items-center gap-1 rounded-full bg-white px-1.5 py-0.5 text-[#7c1627] shadow-xs dark:bg-slate-900 dark:text-[#f1a7b3]">
                        <button
                          type="button"
                          disabled={(liveState?.quizIndex ?? 0) <= 0}
                          onClick={() => navigateQuiz('prev')}
                          className="rounded hover:bg-slate-100 disabled:opacity-35 dark:hover:bg-slate-800"
                          title="Previous Question"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        Q{(liveState?.quizIndex ?? 0) + 1}/{liveState?.quizTotal}
                        <button
                          type="button"
                          disabled={(liveState?.quizIndex ?? 0) >= (liveState?.quizTotal ?? 1) - 1}
                          onClick={() => navigateQuiz('next')}
                          className="rounded hover:bg-slate-100 disabled:opacity-35 dark:hover:bg-slate-800"
                          title="Next Question"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    )}
                    <span className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-slate-800 shadow-xs dark:bg-slate-900 dark:text-slate-100">
                      <Users className="h-3 w-3 text-[#7c1627]" />
                      {liveState?.joinedCount ?? 0} joined
                    </span>
                    <span className="rounded-full bg-[#7c1627] px-2 py-0.5 text-white">
                      {liveState?.total ?? 0} answered
                    </span>
                    {(liveState?.pendingCount ?? 0) > 0 && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                        {liveState?.pendingCount} waiting
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {liveState?.question || question}
                </div>
              </div>

              {/* Auto Summary Insight Cards */}
              {liveState && liveState.total > 0 && (
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800">
                    <div className="text-[9px] font-bold uppercase text-slate-500">Top Pick</div>
                    <div className="font-mono text-sm font-extrabold text-[#7c1627] dark:text-[#f1a7b3]">
                      {liveState.topChoice} ({liveState.topChoice ? liveState.percentages[liveState.topChoice] : 0}%)
                    </div>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 dark:border-emerald-900 dark:bg-emerald-950/40">
                    <div className="text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Accuracy</div>
                    <div className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                      {liveState.accuracyPct ?? 0}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900">
                    <div className="text-[9px] font-bold uppercase text-slate-500">Right</div>
                    <div className="font-mono text-sm font-extrabold text-emerald-600">
                      {liveState.correctCount ?? 0}
                    </div>
                  </div>
                  <div className="rounded-lg border border-red-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900">
                    <div className="text-[9px] font-bold uppercase text-slate-500">Wrong</div>
                    <div className="font-mono text-sm font-extrabold text-red-600">
                      {liveState.wrongCount ?? 0}
                    </div>
                  </div>
                </div>
              )}

              {/* Live Bars */}
              <div className="space-y-2">
                {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => {
                  const count = liveState?.counts[k] ?? 0;
                  const pct = liveState?.percentages[k] ?? 0;
                  const isRight = k === (liveState?.correct || correct);
                  const showRight = Boolean(liveState?.revealed) && isRight;
                  return (
                    <div
                      key={k}
                      className={`relative overflow-hidden rounded-xl border px-3 py-2 ${
                        showRight
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30'
                          : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/70'
                      }`}
                    >
                      <div
                        className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                          showRight ? 'bg-emerald-500/25' : 'bg-[#7c1627]/12'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-extrabold text-white ${
                              showRight ? 'bg-emerald-600' : isRight ? 'bg-emerald-700/80' : 'bg-[#7c1627]'
                            }`}
                          >
                            {k}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">{BN_MAP[k]}</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {liveState?.options[k] || options[k] || '—'}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100">
                          {pct}% ({count})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Student Quiz Mode Switch + Publish Right Answers */}
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center gap-1 rounded-lg bg-white p-0.5 text-[10px] font-bold shadow-xs dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => sendLiveControl('modeSelf')}
                    className={`rounded-md px-2 py-1 transition ${
                      liveState?.mode === 'self'
                        ? 'bg-[#7c1627] text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
                    }`}
                  >
                    1-by-1 All Qs (Self)
                  </button>
                  <button
                    type="button"
                    onClick={() => sendLiveControl('modeLive')}
                    className={`rounded-md px-2 py-1 transition ${
                      liveState?.mode !== 'self'
                        ? 'bg-[#7c1627] text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
                    }`}
                  >
                    Teacher-Led (1 Q)
                  </button>
                </div>
                {liveState?.mode === 'self' && (
                  <button
                    type="button"
                    onClick={() =>
                      sendLiveControl(liveState.showResultOnSubmit ? 'instantResultOff' : 'instantResultOn')
                    }
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                      liveState.showResultOnSubmit
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    Instant Score: {liveState.showResultOnSubmit ? 'ON' : 'OFF'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    sendLiveControl(liveState?.resultsPublished ? 'hideResults' : 'publishResults')
                  }
                  className={`ml-auto flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs transition ${
                    liveState?.resultsPublished
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-[#7c1627] hover:bg-[#61111e]'
                  }`}
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  {liveState?.resultsPublished ? 'Results Published ✓' : 'Publish Right Answers'}
                </button>
              </div>

              {/* Optional Negative Marking & Exam Countdown Timer Bar */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[10px] dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-slate-600 dark:text-slate-300">Minus Mark (Optional):</span>
                  <select
                    value={liveState?.negativeMark ?? 0}
                    onChange={(e) =>
                      void sendLiveControl('setNegative', { negativeMark: Number(e.target.value) })
                    }
                    className="rounded-md border border-slate-300 bg-slate-50 px-1.5 py-1 font-mono font-bold outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value={0}>OFF (নেই)</option>
                    <option value={0.25}>-0.25</option>
                    <option value={0.5}>-0.50</option>
                    <option value={1}>-1.00</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-700">
                  <Clock className="h-3.5 w-3.5 text-[#7c1627] dark:text-[#f1a7b3]" />
                  <span className="font-bold text-slate-600 dark:text-slate-300">Timer:</span>
                  <select
                    value={selectedTimerMin}
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      setSelectedTimerMin(m);
                      void sendLiveControl('setTimer', { durationMinutes: m });
                    }}
                    className="rounded-md border border-slate-300 bg-slate-50 px-1.5 py-1 font-mono font-bold outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                  >
                    {[5, 10, 15, 20, 30, 45, 60].map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                  {teacherLeftSec !== null ? (
                    <>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono font-extrabold ${
                          teacherLeftSec <= 60 ? 'animate-pulse bg-red-600 text-white' : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {String(Math.floor(teacherLeftSec / 60)).padStart(2, '0')}:
                        {String(teacherLeftSec % 60).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() => void sendLiveControl('stopTimer')}
                        className="rounded-md border border-slate-300 px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                      >
                        Stop
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void sendLiveControl('startTimer', { durationMinutes: selectedTimerMin })
                      }
                      className="rounded-md bg-amber-600 px-2 py-0.5 font-bold text-white hover:bg-amber-700"
                    >
                      Start Timer
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void restoreSavedRoom()}
                  className="ml-auto rounded-md border border-slate-300 px-2 py-0.5 font-bold text-slate-600 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-300"
                  title="Restore backed-up MCQ room if server restarted"
                >
                  Restore Backup
                </button>
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => sendLiveControl(liveState?.revealed ? 'hide' : 'reveal')}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 font-bold text-white hover:bg-emerald-800"
                >
                  {liveState?.revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {liveState?.revealed ? 'Hide Current Q' : 'Reveal Current Q'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLiveSubTab('leaderboard');
                    void handleBroadcastResultsWhatsApp();
                  }}
                  disabled={!liveState?.leaderboard?.length}
                  className="flex items-center gap-1.5 rounded-lg bg-[#16a34a] px-3 py-2 font-bold text-white hover:bg-[#15803d] disabled:opacity-40"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Send Results + Key (WA)
                </button>
                <button
                  type="button"
                  onClick={() => sendLiveControl('reset')}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Q
                </button>
                <button
                  type="button"
                  onClick={stampAnalysisChart}
                  className="ml-auto flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-3 py-2 font-bold text-white hover:bg-[#61111e]"
                >
                  <Stamp className="h-3.5 w-3.5" />
                  Stamp Chart
                </button>
                <button
                  type="button"
                  onClick={exportAttendanceCsv}
                  disabled={!liveState?.participants?.length}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 font-semibold hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
                  title="Download Class Attendance CSV"
                >
                  <Users className="h-3.5 w-3.5" />
                  Attendance
                </button>
                <button
                  type="button"
                  onClick={liveSubTab === 'leaderboard' ? exportLeaderboardCsv : exportCsv}
                  disabled={
                    liveSubTab === 'leaderboard'
                      ? !liveState?.leaderboard?.length
                      : !liveState?.responses?.length
                  }
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 font-semibold hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
                  title="Download CSV result / leaderboard sheet"
                >
                  <Download className="h-3.5 w-3.5" />
                  {liveSubTab === 'leaderboard' ? 'Result CSV' : 'CSV'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaperExport(true)}
                  className="flex items-center gap-1 rounded-lg border border-[#7c1627]/40 bg-[#fcf3f5] px-2.5 py-2 font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                  title="Export Question Paper + OMR Bubble Sheet + Separate Answer Key PDF"
                >
                  <Printer className="h-3.5 w-3.5" />
                  OMR / Paper PDF
                </button>
              </div>
            </div>

          {waitingStudents.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <span className="font-bold">Joined &amp; waiting to answer ({waitingStudents.length}): </span>
              {waitingStudents.map((p) => `${p.name} (${p.roll})`).join(', ')}
            </div>
          )}

          {/* Switchable Student Results / Answer Key / Current Q Responses */}
          <div ref={bottomCardRef} className="rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLiveSubTab('leaderboard')}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 ${
                    liveSubTab === 'leaderboard'
                      ? 'bg-[#7c1627] text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <Trophy className="h-3 w-3" />
                  Results ({liveState?.leaderboard?.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setLiveSubTab('answerkey')}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 ${
                    liveSubTab === 'answerkey'
                      ? 'bg-[#7c1627] text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <KeyRound className="h-3 w-3" />
                  Answer Key ({liveState?.quizTotal ?? 1})
                </button>
                <button
                  type="button"
                  onClick={() => setLiveSubTab('responses')}
                  className={`rounded-md px-2 py-1 ${
                    liveSubTab === 'responses'
                      ? 'bg-[#7c1627] text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  Current Q ({liveState?.responses?.length ?? 0})
                </button>
              </div>
              <span className="font-mono text-[10px] text-slate-500">
                {liveState?.participants?.length ?? 0} joined · {liveState?.submittedCount ?? 0} submitted
              </span>
            </div>

            {/* 1-Click WhatsApp Broadcast Panel inside Results */}
            {liveSubTab === 'leaderboard' && (waPanelOpen || (liveState?.leaderboard?.length ?? 0) > 0) && (
              <div className="space-y-2 border-b border-emerald-200/80 bg-emerald-50/60 px-3 py-2.5 text-[11px] dark:border-emerald-900/60 dark:bg-emerald-950/25">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-900 dark:text-emerald-200">
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                    Send Right/Wrong &amp; Answer Key to WhatsApp
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['student', 'parent', 'both'] as const).map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setWaTargetRole(role)}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold capitalize ${
                          waTargetRole === role
                            ? 'bg-emerald-700 text-white'
                            : 'bg-white text-emerald-800 dark:bg-slate-800 dark:text-emerald-300'
                        }`}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={waSendingAll || !liveState?.leaderboard?.length}
                    onClick={() => void handleBroadcastResultsWhatsApp()}
                    className="flex items-center gap-1 rounded-lg bg-[#16a34a] px-2.5 py-1.5 font-bold text-white hover:bg-[#15803d] disabled:opacity-50"
                  >
                    <Send className="h-3 w-3" />
                    {waSendingAll ? 'Sending…' : '1-Click Auto Send All'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyLinkReliable(buildGroupSummaryWaMessage());
                      if (ok) {
                        setGroupCopied(true);
                        window.setTimeout(() => setGroupCopied(false), 1800);
                      }
                    }}
                    className="flex items-center gap-1 rounded-lg border border-emerald-400 bg-white px-2.5 py-1.5 font-bold text-emerald-800 hover:bg-emerald-50 dark:bg-slate-900 dark:text-emerald-300"
                  >
                    {groupCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {groupCopied ? 'Group Summary Copied!' : 'Copy Group Summary'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openOneClickWa('__group__', '', buildGroupSummaryWaMessage())}
                    className="flex items-center gap-1 rounded-lg border border-emerald-400 bg-white px-2.5 py-1.5 font-bold text-emerald-800 hover:bg-emerald-50 dark:bg-slate-900 dark:text-emerald-300"
                  >
                    <MessageCircle className="h-3 w-3" />
                    Share to WA Group
                  </button>
                  {(() => {
                    const nextPending = (liveState?.leaderboard || []).find(
                      (r) => !waSentIds[r.deviceId]
                    );
                    if (!nextPending) return null;
                    const ph = getStudentPhone(nextPending);
                    const inlinePhone = (manualPhones[nextPending.deviceId] || '').trim();
                    const targetPhone =
                      inlinePhone ||
                      (waTargetRole === 'parent'
                        ? ph.parentPhone || ph.studentPhone
                        : ph.studentPhone || ph.parentPhone);
                    return (
                      <button
                        type="button"
                        onClick={() =>
                          openOneClickWa(
                            nextPending.deviceId,
                            targetPhone,
                            buildStudentResultWaMessage(nextPending)
                          )
                        }
                        className="ml-auto flex items-center gap-1 rounded-lg bg-[#7c1627] px-2.5 py-1.5 font-bold text-white hover:bg-[#61111e]"
                      >
                        <Send className="h-3 w-3" />
                        Next WA: {nextPending.name}
                      </button>
                    );
                  })()}
                </div>
                {waBroadcastMsg && (
                  <div className="rounded-md bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-emerald-900 dark:bg-slate-900 dark:text-emerald-200">
                    {waBroadcastMsg}
                  </div>
                )}
              </div>
            )}

            {liveSubTab === 'leaderboard' && (
              <div className="grid grid-cols-2 gap-1.5 border-b border-slate-200 bg-white px-3 py-2 text-center sm:grid-cols-4 dark:border-slate-700 dark:bg-slate-900">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800">
                  <div className="text-[9px] font-bold text-slate-500">মোট জয়েন</div>
                  <div className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                    {liveState?.joinedCount ?? liveState?.participants?.length ?? 0} জন
                  </div>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1.5 dark:border-indigo-900 dark:bg-indigo-950/40">
                  <div className="text-[9px] font-bold text-indigo-700 dark:text-indigo-300">সাবমিট করেছে</div>
                  <div className="font-mono text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
                    {liveState?.submittedCount ?? 0} জন
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 dark:border-emerald-900 dark:bg-emerald-950/40">
                  <div className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300">গড় ঠিক উত্তর</div>
                  <div className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                    {liveState?.leaderboard && liveState.leaderboard.length > 0
                      ? (
                          liveState.leaderboard.reduce((acc, r) => acc + (r.right ?? r.score), 0) /
                          liveState.leaderboard.length
                        ).toFixed(1)
                      : '0'}{' '}
                    / {liveState?.quizTotal ?? 1}
                  </div>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 dark:border-amber-900 dark:bg-amber-950/40">
                  <div className="text-[9px] font-bold text-amber-800 dark:text-amber-300">উত্তর প্রকাশ</div>
                  <div className="text-xs font-extrabold text-amber-800 dark:text-amber-200">
                    {liveState?.resultsPublished ? 'প্রকাশিত ✓' : 'গোপন (Hidden)'}
                  </div>
                </div>
              </div>
            )}

            <div className="thin-scroll max-h-60 overflow-y-auto">
              {liveSubTab === 'answerkey' ? (
                <div className="space-y-2.5 p-3">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-[11px] leading-relaxed text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200">
                    <strong>উত্তর দেওয়ার সহজ নিয়ম:</strong> নিচে প্রতিটি প্রশ্নের <strong>A / B / C / D</strong> সিলেক্ট করুন — অথবা একসাথে <code>1A 2C 3B</code> / <code>ক খ গ ঘ</code> পেস্ট করে <strong>Apply Paste</strong> দিন। শেষে সবুজ <strong>Save &amp; Publish Right Answers</strong> বাটনে চাপলেই সব স্টুডেন্টের ঠিক/ভুল অটো হিসাব হয়ে যাবে!
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={quickKeyText}
                      onChange={(e) => setQuickKeyText(e.target.value)}
                      placeholder="Quick paste: 1A 2C 3B 4D  or  A B C D  or  ক খ গ ঘ"
                      className="min-w-[210px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={applyQuickAnswerKey}
                      className="rounded-lg border border-[#7c1627]/40 bg-[#fcf3f5] px-2.5 py-1.5 text-[11px] font-bold text-[#7c1627] hover:bg-[#f8e4e8]"
                    >
                      Apply Paste
                    </button>
                    <button
                      type="button"
                      disabled={savingKey}
                      onClick={() => void saveAnswerKey(true)}
                      className="flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      {savingKey ? 'Saving…' : 'Save & Publish Right Answers'}
                    </button>
                  </div>
                  {keyStatusMsg && (
                    <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                      {keyStatusMsg}
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {(liveState?.studentQuiz && liveState.studentQuiz.length > 0
                      ? liveState.studentQuiz
                      : [{ question: liveState?.question || question, options: liveState?.options || options, correct: liveState?.correct || correct }]
                    ).map((q, idx) => {
                      const picked = draftAnswerKey[idx] || liveState?.answerKey?.[idx] || q.correct || '';
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800/70"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-mono font-extrabold text-[#7c1627] dark:text-[#f1a7b3]">
                              Q{idx + 1}.
                            </span>{' '}
                            <span className="truncate text-[11px] text-slate-700 dark:text-slate-200">
                              {q.question}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {(['A', 'B', 'C', 'D'] as OptKey[]).map((k) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setDraftAnswerKey((prev) => ({ ...prev, [idx]: k }))}
                                className={`h-6 w-6 rounded font-mono text-[10px] font-extrabold transition ${
                                  picked === k
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'border border-slate-300 bg-white text-slate-600 hover:border-emerald-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                                title={`Set Q${idx + 1} correct answer to ${k} (${BN_MAP[k]})`}
                              >
                                {k}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : liveSubTab === 'leaderboard' ? (
                !liveState?.leaderboard || liveState.leaderboard.length === 0 ? (
                  <div className="p-4 text-center text-[11px] text-slate-400">
                    স্টুডেন্টরা QR স্ক্যান করে উত্তর দিলেই এখানে প্রতিজনের <strong>ঠিক · ভুল · স্কিপ · Score %</strong> সাথে সাথে দেখা যাবে!
                  </div>
                ) : (
                  <table className="w-full text-left text-[11px]">
                    <thead className="sticky top-0 bg-white text-[10px] uppercase text-slate-500 dark:bg-slate-900">
                      <tr className="border-b border-slate-100 dark:border-slate-800">
                        <th className="px-2.5 py-1.5">#</th>
                        <th className="px-2.5 py-1.5">Name / Roll</th>
                        <th className="px-2 py-1.5 text-center text-emerald-700">ঠিক</th>
                        <th className="px-2 py-1.5 text-center text-red-600">ভুল</th>
                        <th className="px-2 py-1.5 text-center text-slate-500">স্কিপ</th>
                        <th className="px-2 py-1.5 text-right">Score</th>
                        <th className="px-2.5 py-1.5 text-right">WhatsApp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liveState.leaderboard.map((row) => {
                        const right = row.right ?? row.score;
                        const wrong = row.wrong ?? Math.max(0, row.answered - right);
                        const skip = row.skipped ?? Math.max(0, row.totalQuestions - row.answered);
                        const ph = getStudentPhone(row);
                        const targetPhone =
                          waTargetRole === 'parent'
                            ? ph.parentPhone || ph.studentPhone
                            : ph.studentPhone || ph.parentPhone;
                        const sent = Boolean(waSentIds[row.deviceId]);
                        return (
                          <tr
                            key={row.deviceId}
                            className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                          >
                            <td className="px-2.5 py-1.5 font-mono font-extrabold text-[#7c1627] dark:text-[#f1a7b3]">
                              #{row.rank}
                            </td>
                            <td className="px-2.5 py-1.5">
                              <div className="font-semibold text-slate-800 dark:text-slate-100">
                                {row.name}{' '}
                                <span className="font-mono text-[10px] font-normal text-slate-500">
                                  ({row.roll || '—'})
                                </span>
                              </div>
                              <input
                                type="tel"
                                value={manualPhones[row.deviceId] ?? targetPhone}
                                onChange={(e) =>
                                  setManualPhones((prev) => ({ ...prev, [row.deviceId]: e.target.value }))
                                }
                                placeholder="WA: 01XXXXXXXXX"
                                className="mt-0.5 w-28 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
                              />
                            </td>
                            <td className="px-2 py-1.5 text-center font-mono font-extrabold text-emerald-600">
                              {right}
                            </td>
                            <td className="px-2 py-1.5 text-center font-mono font-extrabold text-red-600">
                              {wrong}
                            </td>
                            <td className="px-2 py-1.5 text-center font-mono text-slate-500">
                              {skip}
                            </td>
                            <td className="px-2 py-1.5 text-right font-mono font-bold text-slate-800 dark:text-slate-100">
                              {(row.negativeMark || liveState?.negativeMark || 0) > 0
                                ? `${row.netScore ?? right}/${row.totalQuestions}`
                                : `${right}/${row.totalQuestions}`}{' '}
                              <span className="text-[10px] text-emerald-600">({row.accuracyPct}%)</span>
                              {(row.negativeMark || liveState?.negativeMark || 0) > 0 && (row.deducted || 0) > 0 && (
                                <div className="text-[9px] font-semibold text-rose-600">
                                  -{row.deducted} neg
                                </div>
                              )}
                            </td>
                            <td className="px-2.5 py-1.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  openOneClickWa(
                                    row.deviceId,
                                    manualPhones[row.deviceId] ?? targetPhone,
                                    buildStudentResultWaMessage(row)
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold text-white transition ${
                                  sent ? 'bg-slate-500 hover:bg-slate-600' : 'bg-[#16a34a] hover:bg-[#15803d]'
                                }`}
                                title={
                                  normalizeBdPhone(manualPhones[row.deviceId] ?? targetPhone)
                                    ? 'Open WhatsApp with pre-filled Right/Wrong & Answer Key'
                                    : 'Opens WhatsApp contact picker with pre-filled result'
                                }
                              >
                                {sent ? <Check className="h-3 w-3" /> : <MessageCircle className="h-3 w-3" />}
                                {sent ? 'Sent' : 'Send WA'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )
              ) : !liveState?.responses || liveState.responses.length === 0 ? (
                <div className="p-4 text-center text-[11px] text-slate-400">
                  Waiting for students to join with Name &amp; ID and submit answers…
                </div>
              ) : (
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-white text-[10px] uppercase text-slate-500 dark:bg-slate-900">
                    <tr className="border-b border-slate-100 dark:border-slate-800">
                      <th className="px-3 py-1.5">Name</th>
                      <th className="px-3 py-1.5">ID / Roll</th>
                      <th className="px-3 py-1.5">Choice</th>
                      <th className="px-3 py-1.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveState.responses.map((r) => {
                      const ok = r.choice === (liveState.correct || correct);
                      return (
                        <tr
                          key={r.deviceId}
                          className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                        >
                          <td className="px-3 py-1.5 font-semibold text-slate-800 dark:text-slate-100">
                            {r.name}
                          </td>
                          <td className="px-3 py-1.5 font-mono text-slate-500">
                            {r.roll || '—'}
                          </td>
                          <td className="px-3 py-1.5 font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                            {r.choice} ({BN_MAP[r.choice]})
                          </td>
                          <td className="px-3 py-1.5 text-right">
                            {ok ? (
                              <span className="inline-flex items-center gap-0.5 font-bold text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Right
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 font-bold text-red-600">
                                <XCircle className="h-3.5 w-3.5" /> Wrong
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {showPaperExport && (
        <McqPaperExportModal
          open={showPaperExport}
          defaultTitle={liveState?.title || quizTitle || 'MCQ Model Test'}
          defaultNegativeMark={liveState?.negativeMark || 0}
          questions={
            liveState?.studentQuiz && liveState.studentQuiz.length > 0
              ? liveState.studentQuiz.map((q, i) => ({
                  question: q.question,
                  options: q.options,
                  correct: (draftAnswerKey[i] || liveState.answerKey?.[i] || q.correct || '') as OptKey | '',
                }))
              : quizList.length > 0
              ? quizList
              : [{ question, options, correct }]
          }
          onClose={() => setShowPaperExport(false)}
        />
      )}
    </div>
  );
};
