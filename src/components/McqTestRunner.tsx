import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  History,
  Loader2,
  Pause,
  Play,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { McqPaperExportModal } from './McqPaperExportModal';
import {
  OptKey,
  ParsedMcq,
  extractMcqsFromImages,
  extractTextFromFile,
  isImageFile,
  parseMcqTextLocal,
  parseMcqTextWithAi,
} from '../lib/docMcqExtractor';

interface McqTestRunnerProps {
  onPushToLiveQuiz: (questions: ParsedMcq[], title?: string) => void;
  pushing?: boolean;
}

interface SavedMcqTest {
  id: string;
  title: string;
  savedAt: number;
  questions: ParsedMcq[];
}

type PerPageMode = 1 | 2 | 3 | 4 | 5 | 'all';
const BN_MAP: Record<OptKey, string> = { A: 'ক', B: 'খ', C: 'গ', D: 'ঘ' };
const OPT_KEYS: OptKey[] = ['A', 'B', 'C', 'D'];
const PER_PAGE_OPTIONS: PerPageMode[] = [1, 2, 3, 4, 5, 'all'];
const TIMER_PRESETS = [5, 10, 15, 20, 30] as const;
const SAVED_TESTS_KEY = 'mw_saved_mcq_tests_v1';
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

function normalizeBnDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

/**
 * Parses question numbers like "15", "8 3 4", "8, 3, 4", "5-10", "১৫ ৮ ৩ ৪"
 * Returns 0-based indices preserving user's exact typed order (deduplicated).
 */
function parseQuestionNumberFilter(
  raw: string,
  total: number
): { indices: number[]; invalid: number[] } | null {
  const cleaned = normalizeBnDigits(raw).trim();
  if (!cleaned) return null;

  const tokens = cleaned
    .replace(/[–—]/g, '-')
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (!tokens.length) return null;

  const indices: number[] = [];
  const invalid: number[] = [];
  const seen = new Set<number>();

  for (const tok of tokens) {
    const rangeMatch = /^(\d+)-(\d+)$/.exec(tok);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      const step = a <= b ? 1 : -1;
      let count = 0;
      for (let n = a; step > 0 ? n <= b : n >= b; n += step) {
        if (++count > 500) break;
        if (n >= 1 && n <= total) {
          if (!seen.has(n - 1)) {
            seen.add(n - 1);
            indices.push(n - 1);
          }
        } else if (n > 0) {
          invalid.push(n);
        }
      }
      continue;
    }

    const numMatch = /^q?(\d+)$/i.exec(tok);
    if (numMatch) {
      const n = Number(numMatch[1]);
      if (n >= 1 && n <= total) {
        if (!seen.has(n - 1)) {
          seen.add(n - 1);
          indices.push(n - 1);
        }
      } else if (n > 0) {
        invalid.push(n);
      }
    }
  }

  // If user typed letters only with no digits, return null so we don't accidentally hide everything
  if (!indices.length && !invalid.length) return null;
  return { indices, invalid };
}

function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function loadSavedTests(): SavedMcqTest[] {
  try {
    const raw = localStorage.getItem(SAVED_TESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedMcqTest[];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function persistSavedTests(list: SavedMcqTest[]) {
  try {
    localStorage.setItem(SAVED_TESTS_KEY, JSON.stringify(list.slice(0, 6)));
  } catch {
    // ignore storage quota errors
  }
}

export const McqTestRunner: React.FC<McqTestRunnerProps> = ({
  onPushToLiveQuiz,
  pushing = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Import phase state
  const [stage, setStage] = useState<'import' | 'test' | 'result'>('import');
  const [dragOver, setDragOver] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgress, setAiProgress] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [docTitle, setDocTitle] = useState('');
  const [docMeta, setDocMeta] = useState<{ kind: string; pages?: number; chars: number } | null>(null);
  const [rawText, setRawText] = useState('');
  const [showRawBox, setShowRawBox] = useState(false);
  const [savedTests, setSavedTests] = useState<SavedMcqTest[]>(() => loadSavedTests());

  // Quiz & runner state
  const [questions, setQuestions] = useState<ParsedMcq[]>([]);
  const [answers, setAnswers] = useState<Record<number, OptKey>>({});
  const [perPage, setPerPage] = useState<PerPageMode>(1);
  const [pageIdx, setPageIdx] = useState(0);
  const [numFilterInput, setNumFilterInput] = useState('');
  const [showPaperExport, setShowPaperExport] = useState(false);
  const [showTeacherKey, setShowTeacherKey] = useState(false);
  const [revealedIndices, setRevealedIndices] = useState<Record<number, boolean>>({});
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'skipped' | 'correct'>('all');

  // Countdown timer state
  const [durationMin, setDurationMin] = useState(10);
  const [customMinInput, setCustomMinInput] = useState('10');
  const [remainingSec, setRemainingSec] = useState(600);
  const [timerRunning, setTimerRunning] = useState(false);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [timeUsedSec, setTimeUsedSec] = useState(0);

  const parsedNumFilter = useMemo(
    () => parseQuestionNumberFilter(numFilterInput, questions.length),
    [numFilterInput, questions.length]
  );

  // Full list of active entries (either all MCQs or only specific searched numbers like 15 / 8 3 4)
  const activeEntries = useMemo(() => {
    if (parsedNumFilter) {
      return parsedNumFilter.indices.map((origIdx) => ({
        q: questions[origIdx],
        origIdx,
      }));
    }
    return questions.map((q, origIdx) => ({ q, origIdx }));
  }, [questions, parsedNumFilter]);

  const effectivePerPage = perPage === 'all' ? Math.max(1, activeEntries.length) : perPage;
  const totalPages = Math.max(1, Math.ceil(activeEntries.length / effectivePerPage));
  const safePageIdx = Math.min(pageIdx, totalPages - 1);
  const startIdx = safePageIdx * effectivePerPage;
  const visibleEntries = useMemo(
    () =>
      perPage === 'all'
        ? activeEntries
        : activeEntries.slice(startIdx, startIdx + effectivePerPage),
    [activeEntries, startIdx, effectivePerPage, perPage]
  );

  const answeredCount = Object.keys(answers).length;
  const missingKeyCount = useMemo(
    () => questions.filter((q) => q.hasExplicitAnswer === false).length,
    [questions]
  );

  // Tick timer
  useEffect(() => {
    if (!timerRunning || stage !== 'test') return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          setAutoSubmitted(true);
          setTimeUsedSec(durationMin * 60);
          setStage('result');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, stage, durationMin]);

  const saveToHistory = (title: string, qs: ParsedMcq[]) => {
    const cleanTitle = title.trim() || `MCQ Test (${qs.length} Qs)`;
    const next: SavedMcqTest[] = [
      { id: `${Date.now()}`, title: cleanTitle, savedAt: Date.now(), questions: qs },
      ...savedTests.filter((t) => t.title !== cleanTitle),
    ].slice(0, 6);
    setSavedTests(next);
    persistSavedTests(next);
  };

  const deleteSavedTest = (id: string) => {
    const next = savedTests.filter((t) => t.id !== id);
    setSavedTests(next);
    persistSavedTests(next);
  };

  const startTestWithQuestions = (
    qs: ParsedMcq[],
    title: string,
    autoStartTimer = false,
    suggestedMinutes?: number
  ) => {
    const mins = suggestedMinutes ?? Math.max(2, Math.min(60, Math.ceil(qs.length * 1)));
    setQuestions(qs);
    setDocTitle(title);
    setAnswers({});
    setPageIdx(0);
    setNumFilterInput('');
    setShowTeacherKey(false);
    setAutoSubmitted(false);
    setReviewFilter('all');
    setDurationMin(mins);
    setCustomMinInput(String(mins));
    setRemainingSec(mins * 60);
    setTimerRunning(autoStartTimer);
    setTimeUsedSec(0);
    saveToHistory(title, qs);
    setStage('test');
  };

  const handleFiles = async (fileList: File[]) => {
    if (!fileList.length) return;
    setErrorMsg('');
    setStatusMsg('');

    const imageFiles = fileList.filter((f) => isImageFile(f));
    if (imageFiles.length > 0) {
      setExtracting(true);
      setAiProgress(`Reading image 1/${imageFiles.length}…`);
      try {
        const extracted = await extractMcqsFromImages(imageFiles, (done, total) => {
          if (done < total) setAiProgress(`Extracting MCQs from image ${done + 1}/${total}…`);
        });
        if (!extracted.length) {
          setErrorMsg('No clear MCQs found in the selected photo(s). Try a brighter, sharper image.');
          return;
        }
        const baseTitle =
          imageFiles.length === 1
            ? imageFiles[0].name.replace(/\.(png|jpe?g|webp|bmp)$/i, '')
            : `Image MCQ Set (${imageFiles.length} photos)`;
        setStatusMsg(`Extracted ${extracted.length} MCQs from ${imageFiles.length} image(s)!`);
        startTestWithQuestions(extracted, baseTitle, false);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not extract MCQs from image.');
      } finally {
        setExtracting(false);
        setAiProgress('');
      }
      return;
    }

    const file = fileList[0];
    setExtracting(true);
    try {
      const res = await extractTextFromFile(file);
      const baseTitle = res.fileName.replace(/\.(pdf|docx|txt|md)$/i, '');
      setDocTitle(baseTitle);
      setDocMeta({ kind: res.kind.toUpperCase(), pages: res.pages, chars: res.text.length });
      setRawText(res.text);

      // Immediately attempt offline MCQ parsing for zero-friction UX
      const localQs = parseMcqTextLocal(res.text);
      if (localQs.length > 0) {
        setStatusMsg(
          `Extracted ${localQs.length} MCQ${localQs.length > 1 ? 's' : ''} from ${res.fileName}! Ready to start.`
        );
        startTestWithQuestions(localQs, baseTitle, false);
      } else {
        setShowRawBox(true);
        setStatusMsg(
          `Text extracted from ${res.fileName} (${res.text.length.toLocaleString()} chars). Click "Smart AI Organize" to structure messy PDF/Word questions.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read that file.');
    } finally {
      setExtracting(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length) void handleFiles(files);
  };

  const handleOfflineOrganize = () => {
    setErrorMsg('');
    if (!rawText.trim()) {
      setErrorMsg('Upload a PDF/Word file or paste questions first.');
      return;
    }
    const parsed = parseMcqTextLocal(rawText);
    if (!parsed.length) {
      setErrorMsg(
        'Offline parser could not detect A/B/C/D or ক/খ/গ/ঘ format. Try "Smart AI Organize" instead.'
      );
      return;
    }
    startTestWithQuestions(parsed, docTitle || 'Uploaded MCQ Test', false);
  };

  const handleAiOrganize = async () => {
    setErrorMsg('');
    if (!rawText.trim()) {
      setErrorMsg('Upload a PDF/Word file or paste questions first.');
      return;
    }
    setAiBusy(true);
    setAiProgress('Organizing with AI…');
    try {
      const parsed = await parseMcqTextWithAi(rawText, (done, total) => {
        if (total > 1) setAiProgress(`Organizing part ${Math.min(done + 1, total)}/${total}…`);
      });
      if (!parsed.length) {
        setErrorMsg('AI could not find MCQ questions in this text. Try editing the extracted text.');
        return;
      }
      startTestWithQuestions(parsed, docTitle || 'AI Organized MCQ Test', false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI organize failed — try Offline Organize.');
    } finally {
      setAiBusy(false);
      setAiProgress('');
    }
  };

  const changePerPage = (n: PerPageMode) => {
    const firstVisibleIndex = safePageIdx * effectivePerPage;
    setPerPage(n);
    setPageIdx(n === 'all' ? 0 : Math.floor(firstVisibleIndex / n));
  };

  const applyDurationMinutes = (mins: number) => {
    const clamped = Math.max(1, Math.min(180, Math.round(mins)));
    setDurationMin(clamped);
    setCustomMinInput(String(clamped));
    setRemainingSec(clamped * 60);
    setTimerRunning(false);
  };

  const handleSubmitTest = () => {
    setTimerRunning(false);
    setAutoSubmitted(false);
    setTimeUsedSec(Math.max(0, durationMin * 60 - remainingSec));
    setReviewFilter('all');
    setStage('result');
  };

  const handleRetake = () => {
    setAnswers({});
    setPageIdx(0);
    setShowTeacherKey(false);
    setAutoSubmitted(false);
    setRemainingSec(durationMin * 60);
    setTimerRunning(false);
    setTimeUsedSec(0);
    setStage('test');
  };

  const updateQuestionCorrectKey = (qIdx: number, key: OptKey) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === qIdx ? { ...q, correct: key, hasExplicitAnswer: true } : q))
    );
  };

  // Summary stats
  const scoreStats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    questions.forEach((q, idx) => {
      const pick = answers[idx];
      if (!pick) skipped++;
      else if (pick === q.correct) correct++;
      else wrong++;
    });
    const pct = questions.length ? Math.round((correct / questions.length) * 100) : 0;
    return { correct, wrong, skipped, total: questions.length, pct };
  }, [questions, answers]);

  const filteredReview = useMemo(() => {
    return questions
      .map((q, idx) => ({ q, idx, pick: answers[idx] }))
      .filter(({ q, pick }) => {
        if (reviewFilter === 'wrong') return Boolean(pick) && pick !== q.correct;
        if (reviewFilter === 'skipped') return !pick;
        if (reviewFilter === 'correct') return pick === q.correct;
        return true;
      });
  }, [questions, answers, reviewFilter]);

  const isLowTime = remainingSec <= 60 && remainingSec > 0;
  const isWarnTime = remainingSec <= 120 && remainingSec > 60;

  /* ---------------- STAGE 1: IMPORT ---------------- */
  if (stage === 'import') {
    return (
      <div className="thin-scroll flex-1 space-y-3.5 overflow-y-auto text-xs">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
            dragOver
              ? 'border-[#7c1627] bg-[#fcf3f5] dark:bg-[#2f151b]'
              : 'border-slate-300 bg-slate-50 hover:border-[#7c1627]/70 hover:bg-[#fcf3f5]/60 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              if (files.length) void handleFiles(files);
              e.target.value = '';
            }}
          />
          <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7c1627] text-white shadow-md">
            {extracting ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <FileUp className="h-6 w-6" />
            )}
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {extracting
              ? aiProgress || 'Reading your file…'
              : 'Upload PDF, Word (.docx) or Question Images (JPG/PNG)'}
          </p>
          <p className="mt-1 max-w-md text-[11px] text-slate-500 dark:text-slate-400">
            Supports English (A/B/C/D) &amp; Bangla (ক/খ/গ/ঘ). Select multiple photos too! Show{' '}
            <strong className="text-slate-700 dark:text-slate-200">1, 2, 3, 4, 5 or All MCQs</strong>{' '}
            per screen, search specific Q# (e.g. <strong>15</strong> or <strong>8 3 4</strong>), countdown timer &amp; Live QR push.
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-[#7c1627] shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:text-[#f1a7b3] dark:ring-slate-700">
            <Upload className="h-3.5 w-3.5" />
            Choose File or Drag &amp; Drop
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && !errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={() => setShowRawBox((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span className="flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-[#7c1627] dark:text-[#f1a7b3]" />
              {docMeta
                ? `Extracted Text (${docMeta.kind}${docMeta.pages ? ` · ${docMeta.pages}p` : ''})`
                : 'Or Paste Questions Manually'}
            </span>
            <span className="text-[10px] font-bold uppercase text-slate-400">
              {showRawBox ? 'Hide' : 'Open'}
            </span>
          </button>
          {showRawBox && (
            <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-700">
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Test Title (e.g., Physics Chapter 3 Model Test)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={6}
                placeholder="Extracted PDF/Word text appears here, or paste MCQs directly…"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] leading-relaxed outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleOfflineOrganize}
                  disabled={!rawText.trim() || aiBusy}
                  className="rounded-lg border border-slate-300 bg-white py-2 font-bold text-slate-800 hover:border-[#7c1627] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  Organize Instantly (Offline)
                </button>
                <button
                  type="button"
                  onClick={() => void handleAiOrganize()}
                  disabled={!rawText.trim() || aiBusy}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[#7c1627] py-2 font-bold text-white shadow hover:bg-[#61111e] disabled:opacity-60"
                >
                  {aiBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {aiBusy ? aiProgress || 'Organizing…' : 'Smart AI Organize'}
                </button>
              </div>
            </div>
          )}
        </div>

        {savedTests.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <History className="h-3.5 w-3.5" />
              Recent Uploaded Tests
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {savedTests.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <button
                    type="button"
                    onClick={() => startTestWithQuestions(t.questions, t.title, false)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate font-bold text-slate-800 dark:text-slate-100">
                      {t.title}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {t.questions.length} MCQs · {new Date(t.savedAt).toLocaleDateString()}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavedTest(t.id)}
                    title="Remove saved test"
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------------- STAGE 3: RESULT & REVIEW ---------------- */
  if (stage === 'result') {
    return (
      <div className="thin-scroll flex-1 space-y-3 overflow-y-auto text-xs">
        <div className="rounded-2xl border border-[#7c1627]/20 bg-gradient-to-br from-[#fcf3f5] to-white p-4 dark:from-[#2c1419] dark:to-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7c1627] text-white shadow">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#7c1627] dark:text-[#f1a7b3]">
                  {autoSubmitted ? 'Time Up — Auto Submitted' : 'Test Completed'}
                </p>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {docTitle || 'MCQ Test'}
                </h4>
              </div>
            </div>
            <div className="text-right">
              <p className="font-mono text-3xl font-extrabold text-[#7c1627] dark:text-[#f1a7b3]">
                {scoreStats.correct}/{scoreStats.total}
              </p>
              <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {scoreStats.pct}% Score · Used {formatTimer(timeUsedSec)}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-emerald-50 p-2 dark:bg-emerald-950/40">
              <p className="font-mono text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                {scoreStats.correct}
              </p>
              <p className="text-[10px] font-bold uppercase text-emerald-600">Correct</p>
            </div>
            <div className="rounded-xl bg-rose-50 p-2 dark:bg-rose-950/40">
              <p className="font-mono text-lg font-extrabold text-rose-700 dark:text-rose-300">
                {scoreStats.wrong}
              </p>
              <p className="text-[10px] font-bold uppercase text-rose-600">Wrong</p>
            </div>
            <div className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
              <p className="font-mono text-lg font-extrabold text-slate-700 dark:text-slate-200">
                {scoreStats.skipped}
              </p>
              <p className="text-[10px] font-bold uppercase text-slate-500">Skipped</p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRetake}
              className="flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-3.5 py-2 font-bold text-white shadow hover:bg-[#61111e]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake Test
            </button>
            <button
              type="button"
              onClick={() => onPushToLiveQuiz(questions, docTitle || 'PDF MCQ Test')}
              disabled={pushing}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-60"
            >
              <QrCode className="h-3.5 w-3.5" />
              Send to Live QR &amp; Batch WA
            </button>
            <button
              type="button"
              onClick={() => setShowPaperExport(true)}
              className="flex items-center gap-1.5 rounded-lg border border-[#7c1627]/40 bg-[#fcf3f5] px-3.5 py-2 font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
            >
              <Printer className="h-3.5 w-3.5" />
              OMR / Paper PDF
            </button>
            <button
              type="button"
              onClick={() => setStage('import')}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Upload New File
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Answer Review
          </span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold dark:bg-slate-800">
            {(
              [
                ['all', `All (${scoreStats.total})`],
                ['wrong', `Wrong (${scoreStats.wrong})`],
                ['skipped', `Skipped (${scoreStats.skipped})`],
                ['correct', `Correct (${scoreStats.correct})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setReviewFilter(k)}
                className={`rounded-md px-2 py-1 ${
                  reviewFilter === k
                    ? 'bg-white text-[#7c1627] shadow-sm dark:bg-slate-900 dark:text-[#f1a7b3]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filteredReview.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-slate-500 dark:border-slate-700 dark:bg-slate-800/40">
              No questions in this filter.
            </p>
          ) : (
            filteredReview.map(({ q, idx, pick }) => {
              const isRight = pick === q.correct;
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/50"
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900 dark:text-white">
                      <span className="mr-1.5 font-mono text-[#7c1627] dark:text-[#f1a7b3]">
                        Q{idx + 1}.
                      </span>
                      {q.question}
                    </p>
                    {pick ? (
                      isRight ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      )
                    ) : (
                      <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        Skipped
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {OPT_KEYS.map((k) => {
                      const isCorrectOpt = k === q.correct;
                      const isWrongPick = pick === k && k !== q.correct;
                      return (
                        <div
                          key={k}
                          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                            isCorrectOpt
                              ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                              : isWrongPick
                                ? 'border-rose-400 bg-rose-50 font-semibold text-rose-900 line-through dark:bg-rose-950/50 dark:text-rose-200'
                                : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span className="font-mono font-bold">
                            {k}/{BN_MAP[k]}:
                          </span>
                          <span className="min-w-0 flex-1">{q.options[k]}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  /* ---------------- STAGE 2: ACTIVE TEST RUNNER ---------------- */
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 text-xs">
      {/* Control Bar: 1/2/3/4/5/All Layout + Timer + Teacher Key + Live QR */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/70">
        {/* Per-screen selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Show:
          </span>
          <div className="flex rounded-lg bg-white p-0.5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
            {PER_PAGE_OPTIONS.map((n) => (
              <button
                key={String(n)}
                type="button"
                onClick={() => changePerPage(n)}
                className={`rounded-md px-2 py-1 text-[11px] font-extrabold transition ${
                  perPage === n
                    ? 'bg-[#7c1627] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
                title={n === 'all' ? `Show all ${questions.length} questions` : `Show ${n} question${n > 1 ? 's' : ''} at once`}
              >
                {n === 'all' ? `All (${questions.length})` : n}
              </button>
            ))}
          </div>
        </div>

        {/* Countdown Timer */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-sm font-extrabold ring-1 ${
              isLowTime
                ? 'animate-pulse bg-rose-600 text-white ring-rose-700'
                : isWarnTime
                  ? 'bg-amber-100 text-amber-900 ring-amber-400 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'bg-white text-slate-900 ring-slate-200 dark:bg-slate-900 dark:text-white dark:ring-slate-700'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {formatTimer(remainingSec)}
          </div>
          <button
            type="button"
            onClick={() => setTimerRunning((r) => !r)}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7c1627] text-white shadow-sm hover:bg-[#61111e]"
            title={timerRunning ? 'Pause Timer' : 'Start Timer'}
          >
            {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => applyDurationMinutes(durationMin)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:border-[#7c1627] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"
            title="Reset Timer"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <div className="hidden items-center gap-0.5 md:flex">
            {TIMER_PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => applyDurationMinutes(m)}
                className={`rounded px-1.5 py-1 text-[10px] font-bold ${
                  durationMin === m
                    ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                    : 'bg-slate-200/70 text-slate-600 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
          <input
            type="number"
            min={1}
            max={180}
            value={customMinInput}
            onChange={(e) => {
              setCustomMinInput(e.target.value);
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n >= 1 && n <= 180) applyDurationMinutes(n);
            }}
            aria-label="Custom timer minutes"
            title="Custom minutes"
            className="w-12 rounded-md border border-slate-300 bg-white px-1.5 py-1 text-center font-mono text-[10px] font-bold outline-none focus:border-[#7c1627] dark:border-slate-600 dark:bg-slate-900"
          />
        </div>

        {/* Utility actions */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const allShown =
                visibleEntries.length > 0 &&
                visibleEntries.every((e) => revealedIndices[e.origIdx]);
              setRevealedIndices((prev) => {
                const next = { ...prev };
                visibleEntries.forEach((e) => {
                  if (allShown) delete next[e.origIdx];
                  else next[e.origIdx] = true;
                });
                return next;
              });
            }}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold ${
              visibleEntries.length > 0 && visibleEntries.every((e) => revealedIndices[e.origIdx])
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] hover:bg-[#f7e1e6] dark:bg-[#3a1a20] dark:text-[#f1a7b3]'
            }`}
            title={`Reveal or hide answers for the ${visibleEntries.length} visible MCQ(s)`}
          >
            {visibleEntries.length > 0 && visibleEntries.every((e) => revealedIndices[e.origIdx]) ? (
              <EyeOff className="h-3 w-3" />
            ) : (
              <Eye className="h-3 w-3" />
            )}
            {visibleEntries.length > 0 && visibleEntries.every((e) => revealedIndices[e.origIdx])
              ? `Hide (${visibleEntries.length})`
              : `Reveal (${visibleEntries.length})`}
          </button>
          <button
            type="button"
            onClick={() => setShowTeacherKey((v) => !v)}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold ${
              showTeacherKey
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-[#7c1627] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
            }`}
            title="Show/Edit Answer Key for all questions"
          >
            Key
          </button>
          <button
            type="button"
            onClick={() => onPushToLiveQuiz(activeEntries.map((e) => e.q), docTitle || 'PDF MCQ Test')}
            disabled={pushing || !activeEntries.length}
            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
            title={
              parsedNumFilter
                ? `Push filtered ${activeEntries.length} MCQ(s) to Live QR Poll`
                : 'Push all MCQs to Live QR Poll & share via WhatsApp'
            }
          >
            <QrCode className="h-3 w-3" />
            {parsedNumFilter ? `Live QR (${activeEntries.length})` : 'Live QR'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTimerRunning(false);
              setStage('import');
            }}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-[#7c1627] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"
          >
            New File
          </button>
        </div>
      </div>

      {/* Specific Question Number Search / Filter Bar (e.g. 15, 8 3 4, 5-10) */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[210px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={numFilterInput}
            onChange={(e) => {
              setNumFilterInput(e.target.value);
              setPageIdx(0);
            }}
            placeholder={`Search Q# (e.g. 15  or  8 3 4  or  5-10) — Total ${questions.length}`}
            className="h-8 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-7 text-[11px] font-semibold text-slate-800 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {numFilterInput && (
            <button
              type="button"
              onClick={() => {
                setNumFilterInput('');
                setPageIdx(0);
              }}
              className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              title="Clear number filter (show all MCQs)"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        {parsedNumFilter && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
            <span className="rounded-md bg-[#fcf3f5] px-2 py-1 text-[#7c1627] ring-1 ring-[#7c1627]/20 dark:bg-[#3a1a20] dark:text-[#f1a7b3]">
              Showing {activeEntries.length} of {questions.length}
              {parsedNumFilter.indices.length > 0 && parsedNumFilter.indices.length <= 8
                ? ` (Q${parsedNumFilter.indices.map((i) => i + 1).join(', Q')})`
                : ''}
            </span>
            {parsedNumFilter.invalid.length > 0 && (
              <span className="rounded-md bg-amber-100 px-2 py-1 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                Not found: #{parsedNumFilter.invalid.slice(0, 5).join(', #')} (max {questions.length})
              </span>
            )}
          </div>
        )}
      </div>

      {/* Thin progress strip */}
      <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-500">
        <span className="truncate font-bold text-slate-800 dark:text-slate-100">
          {docTitle || 'MCQ Test'}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="h-full bg-[#7c1627] transition-all"
            style={{ width: `${questions.length ? Math.round((answeredCount / questions.length) * 100) : 0}%` }}
          />
        </div>
        <span className="shrink-0 font-mono font-bold text-slate-700 dark:text-slate-200">
          {answeredCount}/{questions.length} answered
        </span>
        {missingKeyCount > 0 && (
          <span className="hidden shrink-0 text-amber-600 sm:inline">
            ({missingKeyCount} missing ans key — toggle Key to set)
          </span>
        )}
      </div>

      {/* Questions Viewport */}
      <div
        className={`thin-scroll min-h-0 flex-1 overflow-y-auto pr-0.5 ${
          visibleEntries.length === 0
            ? 'flex flex-col items-center justify-center'
            : perPage === 2 || perPage === 3 || perPage === 4
              ? 'grid grid-cols-1 content-start gap-3 md:grid-cols-2'
              : perPage === 5 || perPage === 'all'
                ? 'space-y-2'
                : 'flex flex-col justify-center'
        }`}
      >
        {visibleEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 px-6 py-8 text-center dark:border-slate-700">
            <p className="font-bold text-slate-700 dark:text-slate-200">
              No matching MCQ numbers found (file has 1–{questions.length}).
            </p>
            <button
              type="button"
              onClick={() => setNumFilterInput('')}
              className="mt-2 rounded-lg bg-[#7c1627] px-3 py-1.5 text-[11px] font-bold text-white"
            >
              Show All {questions.length} MCQs
            </button>
          </div>
        ) : (
          visibleEntries.map(({ q, origIdx }) => {
            const picked = answers[origIdx];
            const isSingle = perPage === 1 && visibleEntries.length === 1;
            const isCompact = perPage === 5 || perPage === 'all';
            const isRevealed = Boolean(showTeacherKey || revealedIndices[origIdx]);

            return (
              <div
                key={origIdx}
                className={`rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 ${
                  isSingle ? 'p-5' : isCompact ? 'p-3' : 'p-4'
                }`}
              >
                <div className={`flex items-start justify-between gap-2 ${isCompact ? 'mb-2' : 'mb-3'}`}>
                  <p
                    className={`font-bold leading-snug text-slate-900 dark:text-white ${
                      isSingle ? 'text-lg sm:text-xl' : isCompact ? 'text-[13px]' : 'text-sm'
                    }`}
                  >
                    <span className="mr-2 inline-flex items-center rounded-md bg-[#fcf3f5] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]">
                      Q{origIdx + 1}
                    </span>
                    {q.question}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    {!showTeacherKey && (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIndices((prev) => ({
                            ...prev,
                            [origIdx]: !prev[origIdx],
                          }))
                        }
                        className={`rounded-md px-2 py-0.5 text-[9.5px] font-bold transition ${
                          revealedIndices[origIdx]
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-300 bg-white text-slate-600 hover:border-[#7c1627] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {revealedIndices[origIdx] ? 'Hide' : 'Reveal'}
                      </button>
                    )}
                    {(showTeacherKey || revealedIndices[origIdx]) && (
                      <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                        {OPT_KEYS.map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => updateQuestionCorrectKey(origIdx, k)}
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-extrabold ${
                              q.correct === k
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                            title={`Set correct answer to ${k}`}
                          >
                            {k}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {q.imageDataUrl && (
                  <div className="mb-3 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5">
                    <img
                      src={q.imageDataUrl}
                      alt={`Question ${origIdx + 1} diagram`}
                      className="mx-auto block max-h-72 w-full rounded-lg object-contain"
                    />
                  </div>
                )}

                <div
                  className={`grid gap-2 ${
                    isCompact || isSingle ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {OPT_KEYS.map((k) => {
                    const selected = picked === k;
                    const isCorrectOpt = isRevealed && Boolean(q.correct) && k === q.correct;
                    const isWrongSelected = isRevealed && Boolean(q.correct) && selected && k !== q.correct;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [origIdx]: k,
                          }))
                        }
                        className={`flex items-center gap-2.5 rounded-xl border text-left transition ${
                          isSingle ? 'px-4 py-3.5 text-sm sm:text-base' : isCompact ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-2.5 text-xs'
                        } ${
                          isCorrectOpt
                            ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-950 ring-1 ring-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100'
                            : isWrongSelected
                              ? 'border-rose-500 bg-rose-50 font-bold text-rose-900 ring-1 ring-rose-500 dark:bg-rose-950/50 dark:text-rose-100'
                              : selected
                                ? 'border-[#7c1627] bg-[#fcf3f5] font-bold text-[#7c1627] ring-1 ring-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f8c4cd]'
                                : 'border-slate-200 bg-white font-medium text-slate-800 hover:border-[#7c1627]/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <span
                          className={`flex shrink-0 flex-col items-center justify-center rounded-lg font-extrabold ${
                            isSingle ? 'h-9 w-9 text-xs' : 'h-7 w-7 text-[10px]'
                          } ${
                            isCorrectOpt
                              ? 'bg-emerald-600 text-white'
                              : isWrongSelected
                                ? 'bg-rose-600 text-white'
                                : selected
                                  ? 'bg-[#7c1627] text-white'
                                  : 'bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-600'
                          }`}
                        >
                          <span className="leading-none">{k}</span>
                          <span className="text-[8px] leading-tight opacity-85">{BN_MAP[k]}</span>
                        </span>
                        <span className="min-w-0 flex-1 leading-snug">{q.options[k]}</span>
                      </button>
                    );
                  })}
                </div>
                {isRevealed && !q.correct && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1 text-[10.5px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    এই প্রশ্নের উত্তর এখনো সেট করা হয়নি — উপরে A/B/C/D থেকে সঠিক উত্তর সিলেক্ট করুন।
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Pagination & Submit Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
          disabled={safePageIdx === 0 || perPage === 'all'}
          className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:border-[#7c1627] disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>

        {perPage === 'all' ? (
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
            Showing all {activeEntries.length} MCQ{activeEntries.length !== 1 ? 's' : ''}
          </span>
        ) : (
          <div className="flex max-w-[340px] items-center gap-1 overflow-x-auto px-1">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageSlice = activeEntries.slice(
                idx * effectivePerPage,
                (idx + 1) * effectivePerPage
              );
              const allAnswered =
                pageSlice.length > 0 && pageSlice.every((e) => Boolean(answers[e.origIdx]));
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPageIdx(idx)}
                  className={`h-7 min-w-7 shrink-0 rounded-lg px-2 font-mono text-[11px] font-bold transition ${
                    safePageIdx === idx
                      ? 'bg-[#7c1627] text-white shadow-sm'
                      : allAnswered
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {perPage !== 'all' && safePageIdx < totalPages - 1 && (
            <button
              type="button"
              onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
              className="flex items-center gap-1 rounded-lg border border-[#7c1627]/40 bg-[#fcf3f5] px-3 py-1.5 font-bold text-[#7c1627] hover:bg-[#f8e4e8] dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleSubmitTest}
            className="rounded-lg bg-[#7c1627] px-3.5 py-1.5 font-bold text-white shadow hover:bg-[#61111e]"
          >
            Submit Test
          </button>
        </div>
      </div>

      {showPaperExport && (
        <McqPaperExportModal
          open={showPaperExport}
          defaultTitle={docTitle || 'PDF MCQ Test'}
          questions={questions.map((q) => ({
            question: q.question,
            options: q.options,
            correct: q.correct,
          }))}
          onClose={() => setShowPaperExport(false)}
        />
      )}
    </div>
  );
};
