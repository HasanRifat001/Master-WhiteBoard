import React from 'react';
import { Image as ImageIcon, Layers, Maximize, X } from 'lucide-react';

interface ImageInsertDialogProps {
  previewUrl: string | null;
  fileName: string;
  onChooseForeground: () => void;
  onChooseBackground: () => void;
  onClose: () => void;
}

export const ImageInsertDialog: React.FC<ImageInsertDialogProps> = ({
  previewUrl,
  fileName,
  onChooseForeground,
  onChooseBackground,
  onClose,
}) => {
  if (!previewUrl) return null;

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#7c1627]" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Insert Image As…
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
          <img
            src={previewUrl}
            alt={fileName}
            className="mx-auto max-h-44 w-auto object-contain p-2"
          />
          <div className="truncate border-t border-slate-200 px-3 py-1.5 text-[11px] text-slate-500 dark:border-slate-800">
            {fileName}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onChooseForeground}
            className="flex flex-col items-start gap-1 rounded-xl border border-slate-200 p-3 text-left transition hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:hover:bg-[#3a1a20]"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <Layers className="h-4 w-4 text-[#7c1627]" />
              Foreground
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Drag corners to resize &amp; move freely on the board.
            </span>
          </button>

          <button
            type="button"
            onClick={onChooseBackground}
            className="flex flex-col items-start gap-1 rounded-xl border border-slate-200 p-3 text-left transition hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:hover:bg-[#3a1a20]"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <Maximize className="h-4 w-4 text-[#7c1627]" />
              Background
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Fill the entire page &amp; full-screen present view behind ink.
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
