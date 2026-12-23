import React, { useState } from 'react';
import { Check, Copy, FileText, RefreshCw, ScanText, Sparkles, X } from 'lucide-react';

export type OcrLangMode = 'auto' | 'bn' | 'en';

interface OcrResultModalProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  text: string;
  hasSelection: boolean;
  langMode?: OcrLangMode;
  onChangeLangMode?: (next: OcrLangMode) => void;
  onChangeText: (next: string) => void;
  onInsertToNote: () => void;
  onReplaceWithTextStamp: () => void;
  onRetry: (langOverride?: OcrLangMode) => void;
  onClose: () => void;
}

export const OcrResultModal: React.FC<OcrResultModalProps> = ({
  open,
  loading,
  error,
  text,
  hasSelection,
  langMode = 'auto',
  onChangeLangMode,
  onChangeText,
  onInsertToNote,
  onReplaceWithTextStamp,
  onRetry,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const handleCopy = async () => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[#e6dcd5] bg-white shadow-2xl dark:border-[#2a3140] dark:bg-[#161b24]">
        <div className="flex items-center justify-between border-b border-[#ece3dc] px-4 py-3 dark:border-[#2a3140]">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7c1627]/10 text-[#7c1627] dark:bg-[#f28496]/15 dark:text-[#f28496]">
              <ScanText className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#181617] dark:text-[#f5f3f0]">
                Handwriting-to-Text &amp; Math OCR
              </h3>
              <p className="text-[11px] text-[#6d6265] dark:text-[#98a0b0]">
                {hasSelection
                  ? 'Reading your lassoed selection (Bangla, English & Math).'
                  : 'Reading handwriting from the active board page.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6d6265] hover:bg-[#f4eeea] dark:text-[#98a0b0] dark:hover:bg-[#232a36]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#7c1627]/20 border-t-[#7c1627] dark:border-[#f28496]/20 dark:border-t-[#f28496]" />
              <p className="text-sm font-medium text-[#181617] dark:text-[#f5f3f0]">
                Converting handwriting to typed text &amp; formulas...
              </p>
              <p className="text-[11px] text-[#6d6265] dark:text-[#98a0b0]">
                Supports Bangla, English &amp; math equations
              </p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              <p className="font-medium">Could not convert handwriting</p>
              <p className="mt-1 text-xs opacity-90">{error}</p>
              <button
                type="button"
                onClick={() => onRetry()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Try Again
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-[11px] font-medium uppercase tracking-wide text-[#6d6265] dark:text-[#98a0b0]">
                  Recognized Text &amp; Formula (Editable)
                </label>
                {onChangeLangMode && (
                  <div className="inline-flex rounded-lg border border-[#dfd3cb] bg-[#fbf8f6] p-0.5 text-[10.5px] font-semibold dark:border-[#2e3646] dark:bg-[#0f131a]">
                    {(
                      [
                        ['auto', 'Auto (BN+EN)'],
                        ['bn', 'বাংলা'],
                        ['en', 'English'],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          onChangeLangMode(m);
                          onRetry(m);
                        }}
                        className={`rounded-md px-2 py-0.5 transition ${
                          langMode === m
                            ? 'bg-[#7c1627] text-white'
                            : 'text-[#6d6265] hover:text-[#181617] dark:text-[#98a0b0] dark:hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <textarea
                value={text}
                onChange={(e) => onChangeText(e.target.value)}
                rows={7}
                placeholder="No handwriting detected. Write clearly on the board or select a region with Lasso first."
                className="w-full resize-y rounded-xl border border-[#e3d7cf] bg-[#fbf8f6] p-3 font-sans text-sm leading-relaxed text-[#181617] outline-none focus:border-[#7c1627] focus:ring-2 focus:ring-[#7c1627]/15 dark:border-[#2e3646] dark:bg-[#0f131a] dark:text-[#f5f3f0]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    disabled={!text.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd3cb] px-3 py-1.5 text-xs font-medium text-[#3b3335] hover:bg-[#f4eeea] disabled:opacity-45 dark:border-[#2e3646] dark:text-[#d7dce5] dark:hover:bg-[#222936]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRetry()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd3cb] px-2.5 py-1.5 text-xs font-medium text-[#3b3335] hover:bg-[#f4eeea] dark:border-[#2e3646] dark:text-[#d7dce5] dark:hover:bg-[#222936]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-scan
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onInsertToNote}
                    disabled={!text.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#7c1627]/30 bg-[#7c1627]/8 px-3 py-1.5 text-xs font-semibold text-[#7c1627] hover:bg-[#7c1627]/15 disabled:opacity-45 dark:border-[#f28496]/35 dark:bg-[#f28496]/10 dark:text-[#f28496]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Add to Note
                  </button>
                  {hasSelection && (
                    <button
                      type="button"
                      onClick={onReplaceWithTextStamp}
                      disabled={!text.trim()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#64111f] disabled:opacity-45"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Replace with Editable Text
                    </button>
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
