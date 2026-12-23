import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  ListChecks,
  RefreshCw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';

interface QuizMcq {
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correct: string;
  explanation: string;
}

interface SummaryQuizPayload {
  title: string;
  summaryBullets: string[];
  keyFormulas: string[];
  mcqs: QuizMcq[];
}

interface AiSummaryQuizModalProps {
  open: boolean;
  pageText: string;
  subject: string;
  lang: 'en' | 'bn';
  onInsertSummary: (text: string) => void;
  onClose: () => void;
}

export const AiSummaryQuizModal: React.FC<AiSummaryQuizModalProps> = ({
  open,
  pageText,
  subject,
  lang,
  onInsertSummary,
  onClose,
}) => {
  const [tab, setTab] = useState<'summary' | 'quiz'>('summary');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SummaryQuizPayload | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});

  if (!open) return null;

  const generate = async () => {
    if (!pageText.trim()) {
      setError('Type notes (or run OCR first) on this page so AI can summarize it.');
      return;
    }
    setError(null);
    setLoading(true);
    setAnswers({});
    try {
      const res = await fetch('/api/ai-summary-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: pageText,
          subject,
          lang,
          count: 5,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `Server error ${res.status}`);
      setData(json as SummaryQuizPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate revision pack.');
    } finally {
      setLoading(false);
    }
  };

  const correctCount = data
    ? data.mcqs.filter((q, idx) => answers[idx] && answers[idx] === q.correct).length
    : 0;
  const answeredCount = Object.keys(answers).length;

  const buildSummaryText = () => {
    if (!data) return '';
    return [
      `📌 Summary: ${data.title}`,
      ...data.summaryBullets.map((b) => `• ${b}`),
      data.keyFormulas.length ? `\nKey Formulas:\n${data.keyFormulas.map((f) => `→ ${f}`).join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#e6dcd5] bg-white shadow-2xl dark:border-[#2a3140] dark:bg-[#161b24]">
        <div className="flex items-center justify-between border-b border-[#ece3dc] px-4 py-3 dark:border-[#2a3140]">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7c1627]/10 text-[#7c1627] dark:bg-[#f28496]/15 dark:text-[#f28496]">
              <BookOpen className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#181617] dark:text-[#f5f3f0]">
                AI Note Summary &amp; Auto MCQ Quiz
              </h3>
              <p className="text-[11px] text-[#6d6265] dark:text-[#98a0b0]">
                Turn your active note page into revision bullets &amp; practice MCQs.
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

        <div className="flex items-center justify-between gap-2 border-b border-[#ece3dc] bg-[#faf6f3] px-4 py-2 dark:border-[#2a3140] dark:bg-[#121620]">
          <div className="flex gap-1 rounded-lg bg-[#ede4de] p-0.5 text-xs font-semibold dark:bg-[#1f2633]">
            <button
              type="button"
              onClick={() => setTab('summary')}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 ${
                tab === 'summary' ? 'bg-white text-[#7c1627] shadow-xs dark:bg-[#161b24] dark:text-[#f28496]' : 'text-[#5b5053] dark:text-[#98a0b0]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Revision Summary
            </button>
            <button
              type="button"
              onClick={() => setTab('quiz')}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 ${
                tab === 'quiz' ? 'bg-white text-[#7c1627] shadow-xs dark:bg-[#161b24] dark:text-[#f28496]' : 'text-[#5b5053] dark:text-[#98a0b0]'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              Practice Quiz {data ? `(${data.mcqs.length})` : ''}
            </button>
          </div>

          <button
            type="button"
            onClick={generate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#64111f] disabled:opacity-45"
          >
            {data ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
            {data ? 'Regenerate' : 'Generate from Page'}
          </button>
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#7c1627]/20 border-t-[#7c1627]" />
              <p className="text-sm font-medium text-[#181617] dark:text-[#f5f3f0]">
                Building revision summary &amp; MCQ questions...
              </p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          ) : !data ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#dfd3cb] py-12 text-center dark:border-[#2e3646]">
              <Sparkles className="h-8 w-8 text-[#7c1627]/60 dark:text-[#f28496]/60" />
              <div className="max-w-sm space-y-1">
                <p className="text-sm font-semibold text-[#181617] dark:text-[#f5f3f0]">
                  Ready to summarize your active note page
                </p>
                <p className="text-xs text-[#6d6265] dark:text-[#98a0b0]">
                  Click <strong>Generate from Page</strong> above to create bullet summaries, key formulas, and an interactive MCQ quiz.
                </p>
              </div>
            </div>
          ) : tab === 'summary' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-base font-bold text-[#181617] dark:text-[#f5f3f0]">
                  {data.title}
                </h4>
                <button
                  type="button"
                  onClick={() => onInsertSummary(buildSummaryText())}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#7c1627]/35 bg-[#7c1627]/8 px-3 py-1.5 text-xs font-semibold text-[#7c1627] hover:bg-[#7c1627]/15 dark:border-[#f28496]/35 dark:text-[#f28496]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Add Summary to Board
                </button>
              </div>

              <ul className="space-y-2 text-sm text-[#2c2527] dark:text-[#e3e7ee]">
                {data.summaryBullets.map((b, i) => (
                  <li
                    key={i}
                    className="flex gap-2 rounded-lg border border-[#ece3dc] bg-[#fcfaf8] px-3 py-2 dark:border-[#2a3140] dark:bg-[#11161f]"
                  >
                    <span className="font-bold text-[#7c1627] dark:text-[#f28496]">•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              {data.keyFormulas.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6d6265] dark:text-[#98a0b0]">
                    Key Formulas / Terms
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.keyFormulas.map((f, i) => (
                      <span
                        key={i}
                        className="rounded-lg border border-[#7c1627]/25 bg-[#7c1627]/6 px-2.5 py-1 font-mono text-xs font-semibold text-[#7c1627] dark:border-[#f28496]/30 dark:bg-[#f28496]/10 dark:text-[#f28496]"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {answeredCount > 0 && (
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-300">
                  <span>
                    Score: {correctCount} / {answeredCount} answered (out of {data.mcqs.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setAnswers({})}
                    className="underline hover:opacity-80"
                  >
                    Reset Quiz
                  </button>
                </div>
              )}
              {data.mcqs.map((q, idx) => {
                const picked = answers[idx];
                const opts: Array<[string, string]> = [
                  ['A', q.optionA],
                  ['B', q.optionB],
                  ['C', q.optionC],
                  ['D', q.optionD],
                ];
                return (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-[#e6dcd5] bg-[#fcfaf8] p-3.5 dark:border-[#2a3140] dark:bg-[#11161f]"
                  >
                    <p className="text-sm font-semibold text-[#181617] dark:text-[#f5f3f0]">
                      {idx + 1}. {q.question}
                    </p>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {opts.map(([key, label]) => {
                        const isPicked = picked === key;
                        const isRight = q.correct === key;
                        let cls =
                          'border-[#e0d5cd] bg-white hover:border-[#7c1627] dark:border-[#2c3445] dark:bg-[#161b24]';
                        if (picked) {
                          if (isRight) {
                            cls =
                              'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200';
                          } else if (isPicked) {
                            cls =
                              'border-red-400 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300';
                          }
                        }
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={Boolean(picked)}
                            onClick={() => setAnswers((prev) => ({ ...prev, [idx]: key }))}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition ${cls}`}
                          >
                            <span>
                              <strong className="mr-1.5 font-mono">{key}.</strong>
                              {label}
                            </span>
                            {picked && isRight && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                            {picked && isPicked && !isRight && <XCircle className="h-4 w-4 shrink-0 text-red-500" />}
                          </button>
                        );
                      })}
                    </div>
                    {picked && q.explanation && (
                      <p className="rounded-md bg-white/80 px-2.5 py-1.5 text-[11px] text-[#4e4447] dark:bg-[#161b24] dark:text-[#a8b0bf]">
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
