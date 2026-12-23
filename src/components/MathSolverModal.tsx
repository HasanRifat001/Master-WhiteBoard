import React, { useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  LineChart,
  Sigma,
  Sparkles,
  X,
} from 'lucide-react';

export interface MathSolveResult {
  problem: string;
  steps: string[];
  finalAnswer: string;
  graphExpr?: string;
  tip?: string;
}

interface MathSolverModalProps {
  open: boolean;
  lang: 'en' | 'bn';
  hasHandwriting: boolean;
  hasSelection: boolean;
  captureHandwritingPng: () => string | null;
  onInsertToNote: (text: string) => void;
  onStampToBoard: (title: string, lines: string[]) => void;
  onPlotGraph: (expr: string) => void;
  onClose: () => void;
}

export const MathSolverModal: React.FC<MathSolverModalProps> = ({
  open,
  lang,
  hasHandwriting,
  hasSelection,
  captureHandwritingPng,
  onInsertToNote,
  onStampToBoard,
  onPlotGraph,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MathSolveResult | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const solve = async (useBoardImage: boolean) => {
    setError(null);
    setResult(null);
    const png = useBoardImage ? captureHandwritingPng() : null;
    if (useBoardImage && !png) {
      setError('Write or lasso a math equation on the board first.');
      return;
    }
    if (!useBoardImage && !input.trim()) {
      setError('Type a math or physics equation first.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/ai-math-solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: useBoardImage ? undefined : input.trim(),
          imageBase64: png || undefined,
          mimeType: png ? 'image/png' : undefined,
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Server error ${res.status}`);
      setResult(data as MathSolveResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not solve problem.');
    } finally {
      setLoading(false);
    }
  };

  const formattedText = result
    ? [
        `Problem: ${result.problem}`,
        '',
        ...result.steps.map((s, i) => `${i + 1}. ${s}`),
        '',
        `Answer: ${result.finalAnswer}`,
        result.tip ? `Tip: ${result.tip}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const handleCopy = async () => {
    if (!formattedText) return;
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#e6dcd5] bg-white shadow-2xl dark:border-[#2a3140] dark:bg-[#161b24]">
        <div className="flex items-center justify-between border-b border-[#ece3dc] px-4 py-3 dark:border-[#2a3140]">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7c1627]/10 text-[#7c1627] dark:bg-[#f28496]/15 dark:text-[#f28496]">
              <Sigma className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#181617] dark:text-[#f5f3f0]">
                AI Step-by-Step Math Solver
              </h3>
              <p className="text-[11px] text-[#6d6265] dark:text-[#98a0b0]">
                Solve typed equations or handwritten math from your board.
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

        <div className="thin-scroll flex-1 space-y-3 overflow-y-auto p-4">
          <div className="space-y-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={2}
              placeholder="e.g. Solve x^2 - 5x + 6 = 0   or   Integrate (2x + 3) dx"
              className="w-full resize-none rounded-xl border border-[#e3d7cf] bg-[#fbf8f6] p-3 text-sm text-[#181617] outline-none focus:border-[#7c1627] focus:ring-2 focus:ring-[#7c1627]/15 dark:border-[#2e3646] dark:bg-[#0f131a] dark:text-[#f5f3f0]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading || !input.trim()}
                onClick={() => solve(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#64111f] disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Solve Typed Equation
              </button>
              <button
                type="button"
                disabled={loading || !hasHandwriting}
                onClick={() => solve(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#7c1627]/35 bg-[#7c1627]/8 px-3.5 py-2 text-xs font-semibold text-[#7c1627] hover:bg-[#7c1627]/15 disabled:opacity-45 dark:border-[#f28496]/35 dark:bg-[#f28496]/10 dark:text-[#f28496]"
              >
                <Sigma className="h-3.5 w-3.5" />
                {hasSelection ? 'Solve Lassoed Math' : 'Solve Board Handwriting'}
              </button>
            </div>
          </div>

          {loading && (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#7c1627]/20 border-t-[#7c1627]" />
              <p className="text-xs font-medium text-[#6d6265] dark:text-[#98a0b0]">
                Working through the steps...
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {result && !loading && (
            <div className="space-y-3 rounded-xl border border-[#e5d9d1] bg-[#fcfaf8] p-3.5 dark:border-[#2a3140] dark:bg-[#11161f]">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6d6265] dark:text-[#98a0b0]">
                  Problem
                </div>
                <div className="mt-0.5 text-sm font-semibold text-[#181617] dark:text-[#f5f3f0]">
                  {result.problem}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6d6265] dark:text-[#98a0b0]">
                  Step-by-Step Solution
                </div>
                <ol className="space-y-1.5 text-xs leading-relaxed text-[#2c2527] dark:text-[#d7dce5]">
                  {result.steps.map((st, idx) => (
                    <li
                      key={idx}
                      className="flex gap-2 rounded-lg border border-[#ede4de] bg-white px-2.5 py-1.5 dark:border-[#252c3b] dark:bg-[#161b24]"
                    >
                      <span className="font-mono font-bold text-[#7c1627] dark:text-[#f28496]">
                        {idx + 1}.
                      </span>
                      <span>{st}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-300">
                Final Answer: {result.finalAnswer}
              </div>

              {result.tip && (
                <div className="text-[11px] italic text-[#5f5558] dark:text-[#98a0b0]">
                  Tip: {result.tip}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dfd3cb] px-2.5 py-1.5 text-xs font-medium hover:bg-[#f4eeea] dark:border-[#2e3646] dark:hover:bg-[#222936]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => onInsertToNote(formattedText)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#7c1627]/35 px-2.5 py-1.5 text-xs font-semibold text-[#7c1627] hover:bg-[#7c1627]/10 dark:border-[#f28496]/35 dark:text-[#f28496]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Add to Notes
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStampToBoard(result.problem, [
                      ...result.steps.map((s, i) => `${i + 1}. ${s}`),
                      `Ans: ${result.finalAnswer}`,
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#7c1627] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#64111f]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Stamp on Board
                </button>
                {result.graphExpr && result.graphExpr.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlotGraph(result.graphExpr!.trim());
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <LineChart className="h-3.5 w-3.5" />
                    Plot Graph
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
