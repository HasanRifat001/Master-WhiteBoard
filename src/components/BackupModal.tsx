import React, { useRef, useState } from 'react';
import { Check, CloudDownload, CloudUpload, Database, FileJson, X } from 'lucide-react';
import { AppSettings, LessonItem } from '../types';

interface BackupPayload {
  app: 'MasterWhiteboardBackup';
  version: 1;
  exportedAt: string;
  items: LessonItem[];
  settings?: AppSettings;
}

interface BackupModalProps {
  open: boolean;
  items: LessonItem[];
  settings: AppSettings;
  onRestore: (items: LessonItem[], settings?: AppSettings) => Promise<void>;
  onClose: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  open,
  items,
  settings,
  onRestore,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const serializableCount = items.filter((i) => !i.blob).length;
  const skippedBinaryCount = items.length - serializableCount;

  const handleExport = () => {
    setErr(null);
    try {
      const exportable = items
        .filter((i) => !i.blob)
        .map((i) => ({ ...i }));
      const payload: BackupPayload = {
        app: 'MasterWhiteboardBackup',
        version: 1,
        exportedAt: new Date().toISOString(),
        items: exportable,
        settings,
      };
      const json = JSON.stringify(payload);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `master-whiteboard-backup-${stamp}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatus(
        `Backed up ${exportable.length} notes/pages${skippedBinaryCount > 0 ? ` (${skippedBinaryCount} large PDF/PPTX files skipped — re-import those separately)` : ''}!`
      );
    } catch {
      setErr('Backup failed — your notes may be too large for one JSON file.');
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setErr(null);
    setStatus(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;
      if (parsed.app !== 'MasterWhiteboardBackup' || !Array.isArray(parsed.items)) {
        throw new Error('Invalid backup file.');
      }
      await onRestore(parsed.items, parsed.settings);
      setStatus(`Restored ${parsed.items.length} notes/pages onto this device!`);
    } catch {
      setErr('Could not restore backup. Please choose a valid Master Whiteboard .json backup file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[85] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Full Backup &amp; Transfer Notes
              </h3>
              <p className="text-[11px] text-slate-500">
                Save all notes &amp; move them to any PC or phone
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <FileJson className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
            <span>{serializableCount} notes, drawings, mind-maps &amp; voice memos ready</span>
          </div>
          {skippedBinaryCount > 0 && (
            <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
              Note: {skippedBinaryCount} uploaded PDF/PPTX file(s) are kept locally and skipped from JSON export.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-[#7c1627] px-4 py-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#61111e]"
          >
            <CloudDownload className="h-5 w-5" />
            Download Backup (.json)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#7c1627]/40 bg-[#fcf3f5] px-4 py-3.5 text-xs font-bold text-[#7c1627] transition hover:border-[#7c1627] disabled:opacity-60 dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
          >
            <CloudUpload className="h-5 w-5" />
            {busy ? 'Restoring…' : 'Restore Backup File'}
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFile}
        />

        {status && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            <Check className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{status}</span>
          </div>
        )}
        {err && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {err}
          </div>
        )}

        <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          অন্য PC বা ফোনে একই অ্যাপ খুলে <strong>Restore Backup File</strong> দিলেই সব নোট, লেখা, আঁকা ও সেটিংস সেখানে চলে আসবে।
        </p>
      </div>
    </div>
  );
};
