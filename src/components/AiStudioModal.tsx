import React, { useState } from 'react';
import { Check, Languages, Loader2, ScanSearch, Sparkles, Stamp, X } from 'lucide-react';
import { AiCheckResult, AiIssue } from './AiCheckModal';
import { svgToDataUrl } from '../lib/inkEngine';

export interface AiDiagramResult {
  title: string;
  given: string;
  formula: string;
  steps: string[];
  answer: string;
  svg: string;
}

interface AiStudioModalProps {
  open: boolean;
  initialTab?: 'check' | 'translate' | 'diagram';
  subject: string;
  lang: 'en' | 'bn';
  pageText: string;
  // Check mistakes props (controlled from App)
  checkLoading: boolean;
  checkError: string | null;
  checkResult: AiCheckResult | null;
  onRunCheck: () => void;
  onApplySingle: (issue: AiIssue) => void;
  onApplyAll: (correctedText: string) => void;
  // Insert actions
  onReplaceText: (text: string) => void;
  onInsertText: (text: string) => void;
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onClose: () => void;
}

export const AiStudioModal: React.FC<AiStudioModalProps> = ({
  open,
  initialTab = 'check',
  subject,
  lang,
  pageText,
  checkLoading,
  checkError,
  checkResult,
  onRunCheck,
  onApplySingle,
  onApplyAll,
  onReplaceText,
  onInsertText,
  onInsertStamp,
  onClose,
}) => {
  const [tab, setTab] = useState<'check' | 'translate' | 'diagram'>(initialTab);

  // Sync tab when opened directly via specific shortcut
  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  // Translate state
  const [trInput, setTrInput] = useState('');
  const [trTarget, setTrTarget] = useState<'auto' | 'en' | 'bn'>('auto');
  const [trLoading, setTrLoading] = useState(false);
  const [trError, setTrError] = useState<string | null>(null);
  const [trResult, setTrResult] = useState<{
    detectedLang: string;
    targetLang: string;
    translatedText: string;
  } | null>(null);

  // Question -> Diagram state
  const [dqInput, setDqInput] = useState('');
  const [dqSubject, setDqSubject] = useState(
    ['Physics', 'Chemistry', 'Math'].includes(subject) ? subject : 'Physics'
  );
  const [dqLoading, setDqLoading] = useState(false);
  const [dqError, setDqError] = useState<string | null>(null);
  const [dqResult, setDqResult] = useState<AiDiagramResult | null>(null);

  if (!open) return null;

  const runTranslate = async (sourceOverride?: string) => {
    const text = (sourceOverride ?? (trInput || pageText)).trim();
    if (!text) {
      setTrError('Type a question or load the current page text first.');
      return;
    }
    setTrError(null);
    setTrLoading(true);
    try {
      const resp = await fetch('/api/ai-translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, target: trTarget }),
      });
      const data = await resp.json();
      if (!resp.ok) setTrError(data?.error || 'Translation failed.');
      else setTrResult(data);
    } catch {
      setTrError('Network error while translating.');
    } finally {
      setTrLoading(false);
    }
  };

  const runQuestionDiagram = async (qOverride?: string) => {
    const question = (qOverride ?? (dqInput || pageText)).trim();
    if (!question) {
      setDqError('Enter a Physics, Chemistry, or Math question first.');
      return;
    }
    setDqError(null);
    setDqLoading(true);
    try {
      const resp = await fetch('/api/ai-question-diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, subject: dqSubject, lang }),
      });
      const data = await resp.json();
      if (!resp.ok) setDqError(data?.error || 'Could not generate diagram.');
      else setDqResult(data as AiDiagramResult);
    } catch {
      setDqError('Network error while generating diagram.');
    } finally {
      setDqLoading(false);
    }
  };

  return (
    <div className="no-print fixed right-4 top-16 z-[60] flex max-h-[88vh] w-[440px] max-w-[calc(100vw-24px)] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            AI Teaching Studio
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

      {/* Mode Tabs */}
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab('check')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-semibold ${
            tab === 'check' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <ScanSearch className="h-3.5 w-3.5" />
          Check
        </button>
        <button
          type="button"
          onClick={() => setTab('translate')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-semibold ${
            tab === 'translate' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Languages className="h-3.5 w-3.5" />
          EN ↔ বাংলা
        </button>
        <button
          type="button"
          onClick={() => setTab('diagram')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 font-semibold ${
            tab === 'diagram' ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Q → Diagram
        </button>
      </div>

      <div className="thin-scroll flex min-h-0 flex-1 flex-col overflow-y-auto pr-1 text-xs">
        {tab === 'check' && (
          <div className="flex flex-1 flex-col gap-3">
            {checkLoading && (
              <div className="flex flex-col items-center justify-center gap-2 py-8 text-slate-500">
                <Loader2 className="h-6 w-6 animate-spin text-[#7c1627]" />
                <span>Checking formulas, spelling, logic, and code…</span>
              </div>
            )}
            {!checkLoading && checkError && (
              <div className="space-y-3">
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  {checkError}
                </div>
                <button
                  type="button"
                  onClick={onRunCheck}
                  className="w-full rounded-md bg-[#7c1627] py-2 font-semibold text-white"
                >
                  Run Mistake Check
                </button>
              </div>
            )}
            {!checkLoading && !checkError && !checkResult && (
              <div className="space-y-3 py-4 text-center text-slate-500">
                <p>Analyze the current page for spelling, formula, chemistry balancing, or code mistakes.</p>
                <button
                  type="button"
                  onClick={onRunCheck}
                  className="rounded-lg bg-[#7c1627] px-4 py-2 font-semibold text-white hover:bg-[#61111e]"
                >
                  Check Active Page
                </button>
              </div>
            )}
            {!checkLoading && !checkError && checkResult && (
              <>
                <p className="rounded-lg bg-slate-50 p-2.5 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {checkResult.summary}
                </p>
                <div className="space-y-2">
                  {checkResult.issues.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <Check className="h-4 w-4 shrink-0" />
                      No mistakes detected on this page.
                    </div>
                  ) : (
                    checkResult.issues.map((issue, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase text-amber-600">{issue.severity}</span>
                          <button
                            type="button"
                            onClick={() => onApplySingle(issue)}
                            className="rounded bg-[#7c1627] px-2 py-0.5 text-[10px] font-semibold text-white"
                          >
                            Apply Fix
                          </button>
                        </div>
                        <div className="font-mono text-[11px] text-red-600 line-through">{issue.original}</div>
                        <div className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          → {issue.correction}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{issue.reason}</p>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onRunCheck}
                    className="rounded-md border border-slate-200 px-3 py-2 font-medium dark:border-slate-700"
                  >
                    Re-check
                  </button>
                  {checkResult.issues.length > 0 && checkResult.correctedText && (
                    <button
                      type="button"
                      onClick={() => onApplyAll(checkResult.correctedText)}
                      className="flex-1 rounded-md bg-[#7c1627] py-2 font-semibold text-white"
                    >
                      Apply All Corrections
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'translate' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1">
                {(
                  [
                    ['auto', 'Auto Detect'],
                    ['en', '→ English'],
                    ['bn', '→ বাংলা'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTrTarget(id)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                      trTarget === id
                        ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTrInput(pageText)}
                className="text-[11px] font-medium text-[#7c1627] underline dark:text-[#f1a7b3]"
              >
                Use Page Text
              </button>
            </div>

            <textarea
              value={trInput}
              onChange={(e) => setTrInput(e.target.value)}
              rows={4}
              placeholder="Paste any English or বাংলা question (or leave blank to translate the active page)…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
            />

            <button
              type="button"
              disabled={trLoading}
              onClick={() => runTranslate()}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#7c1627] py-2 font-semibold text-white hover:bg-[#61111e] disabled:opacity-60"
            >
              {trLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}
              {trLoading ? 'Translating…' : 'Translate Automatically'}
            </button>

            {trError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {trError}
              </div>
            )}

            {trResult && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="text-[10px] font-semibold uppercase text-slate-500">
                  {trResult.detectedLang} → {trResult.targetLang}
                </div>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-900 dark:text-slate-100">
                  {trResult.translatedText}
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onInsertText('\n' + trResult.translatedText + '\n');
                      onClose();
                    }}
                    className="flex-1 rounded-md border border-slate-200 bg-white py-1.5 font-medium hover:border-[#7c1627] dark:border-slate-600 dark:bg-slate-900"
                  >
                    Insert Below
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReplaceText(trResult.translatedText);
                      onClose();
                    }}
                    className="flex-1 rounded-md bg-[#7c1627] py-1.5 font-semibold text-white"
                  >
                    Replace Page
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'diagram' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1">
                {(['Physics', 'Chemistry', 'Math'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setDqSubject(s)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                      dqSubject === s
                        ? 'border-[#7c1627] bg-[#7c1627] text-white'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDqInput(pageText)}
                className="text-[11px] font-medium text-[#7c1627] underline dark:text-[#f1a7b3]"
              >
                Use Page Text
              </button>
            </div>

            <textarea
              value={dqInput}
              onChange={(e) => setDqInput(e.target.value)}
              rows={3}
              placeholder="Paste a Physics/Chemistry/Math question (e.g. A 5 kg block slides down a 30° incline, find acceleration)…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
            />

            <button
              type="button"
              disabled={dqLoading}
              onClick={() => runQuestionDiagram()}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#7c1627] py-2 font-semibold text-white hover:bg-[#61111e] disabled:opacity-60"
            >
              {dqLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {dqLoading ? 'Analyzing & Drawing Diagram…' : 'Analyze Question → Diagram'}
            </button>

            {dqError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {dqError}
              </div>
            )}

            {dqResult && (
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="text-sm font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                  {dqResult.title}
                </div>
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <img
                    src={svgToDataUrl(dqResult.svg)}
                    alt={dqResult.title}
                    className="block h-auto w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onInsertStamp(svgToDataUrl(dqResult.svg), 560, 332, dqResult.title)
                    }
                    className="flex items-center justify-center gap-1 rounded-lg bg-[#7c1627] py-1.5 font-semibold text-white"
                  >
                    <Stamp className="h-3.5 w-3.5" />
                    Stamp Diagram
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onInsertText(
                        `\n${dqResult.title}\nGiven: ${dqResult.given}\nFormula: ${dqResult.formula}\n${dqResult.steps
                          .map((s, i) => `${i + 1}. ${s}`)
                          .join('\n')}\nAnswer: ${dqResult.answer}\n`
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white py-1.5 font-medium hover:border-[#7c1627] dark:border-slate-600 dark:bg-slate-900"
                  >
                    Insert Solution
                  </button>
                </div>
                <div className="space-y-1 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
                  <div><strong>Given:</strong> {dqResult.given}</div>
                  <div><strong>Formula:</strong> <span className="font-mono">{dqResult.formula}</span></div>
                  <ol className="list-decimal pl-4">
                    {dqResult.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                  <div className="rounded bg-emerald-50 px-2 py-1 font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    Answer: {dqResult.answer}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
