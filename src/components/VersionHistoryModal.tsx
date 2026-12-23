import React, { useState } from 'react';
import { History, Keyboard, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { PageSnapshot } from '../lib/db';

interface VersionHistoryModalProps {
  open: boolean;
  initialTab?: 'history' | 'shortcuts';
  activeTitle?: string;
  canSnapshot: boolean;
  snapshots: PageSnapshot[];
  onTakeSnapshot: () => void;
  onRestoreSnapshot: (snap: PageSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string; desc: string }> = [
  { keys: 'P', desc: 'Pen tool' },
  { keys: 'H', desc: 'Highlighter' },
  { keys: 'G', desc: 'Neon Glow pen' },
  { keys: 'E', desc: 'Eraser' },
  { keys: 'S', desc: 'Shape tool' },
  { keys: 'V', desc: 'Select / Move / Resize' },
  { keys: 'L', desc: 'Laser pointer' },
  { keys: 'Ctrl + Z', desc: 'Undo last stroke' },
  { keys: 'Ctrl + Y / Shift + Z', desc: 'Redo' },
  { keys: 'Ctrl + C / X / V', desc: 'Copy, cut, or paste object / image' },
  { keys: 'Ctrl + D', desc: 'Duplicate selected object' },
  { keys: 'Delete / Backspace', desc: 'Delete selected object' },
];

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  open,
  initialTab = 'history',
  activeTitle,
  canSnapshot,
  snapshots,
  onTakeSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onClose,
}) => {
  const [tab, setTab] = useState<'history' | 'shortcuts'>(initialTab);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'history'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Version History
            </button>
            <button
              type="button"
              onClick={() => setTab('shortcuts')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'shortcuts'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Keyboard className="h-3.5 w-3.5" />
              Shortcuts
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto p-5">
          {tab === 'history' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Autosave &amp; Recovery Snapshots
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeTitle
                      ? `Save restore points for "${activeTitle}" or recover a previous version.`
                      : 'Open a whiteboard note page to capture snapshots.'}
                  </p>
                </div>
                {canSnapshot && (
                  <button
                    type="button"
                    onClick={onTakeSnapshot}
                    className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7c1627] px-3.5 text-xs font-semibold text-white hover:bg-[#61111e]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Snapshot
                  </button>
                )}
              </div>

              {snapshots.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 px-4 py-10 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  No snapshots saved yet. Click Save Snapshot before major edits to create a restore point.
                </div>
              ) : (
                <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {snapshots.map((snap) => (
                    <li
                      key={snap.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {snap.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {snap.subj} · <span className="tabular-nums">{snap.inkCount}</span> strokes ·{' '}
                          <span className="tabular-nums">
                            {new Date(snap.savedAt).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRestoreSnapshot(snap)}
                          className="flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[11px] font-medium text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-200"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSnapshot(snap.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                          title="Delete snapshot"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {SHORTCUTS.map((sc) => (
                <div
                  key={sc.keys}
                  className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs"
                >
                  <span className="text-slate-700 dark:text-slate-200">{sc.desc}</span>
                  <kbd className="whitespace-nowrap rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {sc.keys}
                  </kbd>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
