import React from 'react';
import { Check, Loader2, X } from 'lucide-react';

export interface AiIssue {
  original: string;
  correction: string;
  reason: string;
  severity: string;
}

export interface AiCheckResult {
  summary: string;
  correctedText: string;
  issues: AiIssue[];
}

interface AiCheckModalProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  result: AiCheckResult | null;
  onApplySingle: (issue: AiIssue) => void;
  onApplyAll: (correctedText: string) => void;
  onRecheck: () => void;
  onClose: () => void;
}

export const AiCheckModal: React.FC<AiCheckModalProps> = ({
  open,
  loading,
  error,
  result,
  onApplySingle,
  onApplyAll,
  onRecheck,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="no-print fixed right-4 top-20 z-50 flex max-h-[80vh] w-[390px] max-w-[calc(100vw-28px)] flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          AI Mistake Checker
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-xs text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-[#7c1627]" />
          <span>Checking formulas, spelling, logic, and code…</span>
        </div>
      )}

      {!loading && error && (
        <div className="space-y-3">
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
          <button
            type="button"
            onClick={onRecheck}
            className="w-full rounded-md bg-[#7c1627] py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
          >
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && result && (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {result.summary}
          </p>

          <div className="thin-scroll flex-1 space-y-2 overflow-y-auto pr-1">
            {result.issues.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Check className="h-4 w-4 shrink-0" />
                No mistakes detected on this page.
              </div>
            ) : (
              result.issues.map((issue, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-800/70"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                        issue.severity === 'error'
                          ? 'text-red-600'
                          : issue.severity === 'warning'
                          ? 'text-amber-600'
                          : 'text-blue-600'
                      }`}
                    >
                      {issue.severity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplySingle(issue)}
                      className="rounded bg-[#7c1627] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#61111e]"
                    >
                      Apply Fix
                    </button>
                  </div>
                  <div className="mb-1 font-mono text-[11px] text-red-700 line-through dark:text-red-300">
                    {issue.original}
                  </div>
                  <div className="mb-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    → {issue.correction}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {issue.reason}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onRecheck}
              className="rounded-md border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Re-check
            </button>
            {result.issues.length > 0 && result.correctedText && (
              <button
                type="button"
                onClick={() => onApplyAll(result.correctedText)}
                className="flex-1 rounded-md bg-[#7c1627] py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
              >
                Apply All Corrections
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
