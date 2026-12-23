import React, { useMemo } from 'react';
import { FileText, Image as ImageIcon, PlaySquare, Plus, Trash2, X } from 'lucide-react';
import { InkStroke, LessonItem, Subject } from '../types';

interface PresentPageRailProps {
  open: boolean;
  onToggle: () => void;
  items: LessonItem[];
  subjectItems: LessonItem[];
  subject: Subject;
  activeId?: string;
  allSubjects: boolean;
  onToggleAllSubjects: (all: boolean) => void;
  confirmDeleteId: string | null;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (item: LessonItem) => void;
  onJump: (item: LessonItem) => void;
  onNewPage: () => void;
  boardW: number;
  boardH: number;
}

function renderMiniStrokePaths(ink: InkStroke[] | undefined): React.ReactNode {
  if (!ink || ink.length === 0) return null;
  return ink.slice(0, 28).map((s) => {
    if (s.kind === 'stamp' && s.x != null && s.y != null && s.w && s.h) {
      return (
        <rect
          key={s.id}
          x={s.x}
          y={s.y}
          width={s.w}
          height={s.h}
          rx={8}
          fill={s.textBox ? 'rgba(124,22,39,0.12)' : 'rgba(56,189,248,0.22)'}
          stroke={s.textBox ? '#7c1627' : '#0284c7'}
          strokeWidth={8}
        />
      );
    }
    if (!s.points || s.points.length < 2) return null;
    const step = Math.max(1, Math.floor(s.points.length / 18));
    let d = `M ${Math.round(s.points[0][0])} ${Math.round(s.points[0][1])}`;
    for (let i = step; i < s.points.length; i += step) {
      d += ` L ${Math.round(s.points[i][0])} ${Math.round(s.points[i][1])}`;
    }
    const last = s.points[s.points.length - 1];
    d += ` L ${Math.round(last[0])} ${Math.round(last[1])}`;
    return (
      <path
        key={s.id}
        d={d}
        fill="none"
        stroke={s.color || '#14213d'}
        strokeWidth={Math.max(8, (s.width || 3) * 2.5)}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={s.highlight ? 0.45 : 0.9}
      />
    );
  });
}

const PageThumbCard: React.FC<{
  item: LessonItem;
  index: number;
  isCurrent: boolean;
  isConfirming: boolean;
  showSubject: boolean;
  boardW: number;
  boardH: number;
  onJump: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}> = ({
  item,
  index,
  isCurrent,
  isConfirming,
  showSubject,
  boardW,
  boardH,
  onJump,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}) => {
  const miniInk = useMemo(() => renderMiniStrokePaths(item.ink), [item.ink]);
  const textPreview = (item.text || '').trim().slice(0, 65);
  const strokeCount = item.ink?.length || 0;

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border-2 transition ${
        isCurrent
          ? 'border-[#7c1627] bg-[#fcf3f5] shadow-md dark:bg-[#2a151b]'
          : 'border-slate-200 bg-white hover:border-[#7c1627]/60 dark:border-slate-700 dark:bg-slate-800/80'
      }`}
    >
      <button
        type="button"
        onClick={onJump}
        className="block w-full text-left"
        title={`Go to Page ${index + 1}: ${item.title || item.type}`}
      >
        {/* Visual Miniature Canvas Preview */}
        <div
          className="relative h-[68px] w-full overflow-hidden border-b border-slate-100 dark:border-slate-700/70"
          style={{
            backgroundColor: item.type === 'note' ? item.bgColor || '#ffffff' : '#f8fafc',
            backgroundImage:
              item.type === 'note' && item.bgImage
                ? `url(${item.bgImage})`
                : item.type === 'note' && item.bgKind === 'gradient'
                ? item.bgColor
                : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {item.type === 'img' && item.url ? (
            <img src={item.url} alt="" className="h-full w-full object-cover" />
          ) : item.type === 'pdf' || item.type === 'pptx' ? (
            <div className="flex h-full flex-col items-center justify-center gap-0.5 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              <FileText className="h-5 w-5" />
              <span className="font-mono text-[9px] font-bold uppercase">{item.type}</span>
            </div>
          ) : item.type === 'yt' ? (
            <div className="flex h-full flex-col items-center justify-center gap-0.5 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300">
              <PlaySquare className="h-5 w-5" />
              <span className="font-mono text-[9px] font-bold uppercase">VIDEO</span>
            </div>
          ) : (
            <>
              {textPreview && (
                <div
                  className={`pointer-events-none line-clamp-3 px-1.5 pt-1 text-[8px] leading-[1.25] ${
                    item.darkInkBg ? 'text-slate-100/85' : 'text-slate-700/85'
                  }`}
                >
                  {textPreview}
                </div>
              )}
              {miniInk ? (
                <svg
                  viewBox={`0 0 ${boardW} ${boardH}`}
                  preserveAspectRatio="xMidYMid meet"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {miniInk}
                </svg>
              ) : !textPreview ? (
                <div className="flex h-full items-center justify-center text-[9px] font-medium text-slate-400">
                  Blank page
                </div>
              ) : null}
            </>
          )}

          {/* Page Number Badge */}
          <span
            className={`absolute left-1 top-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold shadow-xs ${
              isCurrent
                ? 'bg-[#7c1627] text-white'
                : 'bg-slate-900/75 text-white'
            }`}
          >
            {index + 1}
          </span>

          {/* Tiny content indicator */}
          {strokeCount > 0 && item.type === 'note' && (
            <span className="absolute bottom-1 right-1 rounded bg-white/85 px-1 font-mono text-[8px] font-semibold text-slate-600 dark:bg-slate-900/80 dark:text-slate-300">
              {strokeCount}✦
            </span>
          )}
          {item.type === 'img' && (
            <span className="absolute bottom-1 right-1 rounded bg-slate-900/70 p-0.5 text-white">
              <ImageIcon className="h-2.5 w-2.5" />
            </span>
          )}
        </div>

        {/* Title Row */}
        <div className="px-1.5 py-1">
          <div className="truncate text-[10px] font-semibold text-slate-800 dark:text-slate-100">
            {item.title || `Page ${index + 1}`}
          </div>
          {showSubject && (
            <div className="truncate text-[8.5px] font-medium text-slate-400">
              {item.subj}
            </div>
          )}
        </div>
      </button>

      {/* Safe 2-tap inline Delete */}
      {isConfirming ? (
        <div className="flex items-center justify-between gap-1 border-t border-red-200 bg-red-50 px-1.5 py-1 dark:border-red-900 dark:bg-red-950/60">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onConfirmDelete();
            }}
            className="flex-1 rounded bg-red-600 py-0.5 text-[9px] font-bold text-white hover:bg-red-700"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCancelDelete();
            }}
            className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200"
          >
            No
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRequestDelete();
          }}
          title="Delete this page"
          className="absolute right-1 top-1 rounded bg-white/90 p-1 text-slate-500 opacity-0 shadow-xs transition hover:bg-red-600 hover:text-white group-hover:opacity-100 focus:opacity-100 dark:bg-slate-900/90 dark:text-slate-300"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      )}
    </div>
  );
};

export const PresentPageRail: React.FC<PresentPageRailProps> = ({
  open,
  onToggle,
  items,
  subjectItems,
  subject,
  activeId,
  allSubjects,
  onToggleAllSubjects,
  confirmDeleteId,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onJump,
  onNewPage,
  boardW,
  boardH,
}) => {
  const list = allSubjects ? items : subjectItems;

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        title="Show Page Previews"
        className="no-print fixed left-2 top-1/2 z-[56] flex -translate-y-1/2 flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white/95 px-1.5 py-2.5 text-[10px] font-bold text-[#7c1627] shadow-lg backdrop-blur transition hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-900/95 dark:text-[#f1a7b3]"
      >
        <FileText className="h-4 w-4" />
        <span className="font-mono">{list.length}</span>
      </button>
    );
  }

  return (
    <aside className="no-print fixed bottom-16 left-2 top-2 z-[56] flex w-[148px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="flex items-center justify-between border-b border-slate-100 px-2 py-1.5 dark:border-slate-800">
        <span className="truncate text-[10.5px] font-extrabold text-slate-800 dark:text-white">
          {allSubjects ? `All (${list.length})` : `${subject} (${list.length})`}
        </span>
        <button
          type="button"
          onClick={onToggle}
          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          title="Collapse page previews"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1 border-b border-slate-100 px-1.5 py-1 text-[9.5px] font-bold dark:border-slate-800">
        <button
          type="button"
          onClick={() => onToggleAllSubjects(false)}
          className={`flex-1 rounded py-0.5 ${
            !allSubjects ? 'bg-[#7c1627] text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          Subject
        </button>
        <button
          type="button"
          onClick={() => onToggleAllSubjects(true)}
          className={`flex-1 rounded py-0.5 ${
            allSubjects ? 'bg-[#7c1627] text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          All
        </button>
      </div>

      <div className="thin-scroll flex-1 space-y-1.5 overflow-y-auto p-1.5">
        {list.map((it, idx) => (
          <PageThumbCard
            key={it.id}
            item={it}
            index={idx}
            isCurrent={it.id === activeId}
            isConfirming={confirmDeleteId === it.id}
            showSubject={allSubjects}
            boardW={boardW}
            boardH={boardH}
            onJump={() => onJump(it)}
            onRequestDelete={() => onRequestDelete(it.id)}
            onCancelDelete={onCancelDelete}
            onConfirmDelete={() => onConfirmDelete(it)}
          />
        ))}
      </div>

      <div className="border-t border-slate-100 p-1.5 dark:border-slate-800">
        <button
          type="button"
          onClick={onNewPage}
          className="flex w-full items-center justify-center gap-1 rounded-lg bg-[#7c1627] py-1.5 text-[10.5px] font-bold text-white hover:bg-[#61111e]"
        >
          <Plus className="h-3.5 w-3.5" />
          New Page
        </button>
      </div>
    </aside>
  );
};
