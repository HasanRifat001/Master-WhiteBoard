import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  FilePlus2,
  FileText,
  GraduationCap,
  Layers,
  Network,
  Palette,
  Presentation,
  Search,
  Sparkles,
  Upload,
  UserPlus,
  Video,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import {
  DEFAULT_NOTEBOOK_COVERS,
  LessonItem,
  NOTEBOOK_COVER_PRESETS,
  SUBJECTS,
  Subject,
} from '../types';
import { SUBJECT_LABELS } from '../i18n';

interface NoteStudioHomeProps {
  items: LessonItem[];
  activeSubject: Subject;
  lang: 'en' | 'bn';
  brandName?: string;
  notebookCovers?: Partial<Record<Subject, string>>;
  onChangeNotebookCover: (subj: Subject, css: string) => void;
  onOpenItem: (item: LessonItem) => void;
  onOpenSubject: (subj: Subject) => void;
  onCreateNote: (subj: Subject) => void;
  onTriggerUpload: () => void;
  onToggleBookmark: (item: LessonItem) => void;
  onCloseToWhiteboard: () => void;
  onOpenTutorTracker?: () => void;
  onQuickAddStudent?: () => void;
  activeBatchName?: string;
}

type HomeTab = 'overview' | 'notebooks' | 'pdfs' | 'bookmarks';

function formatRelativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Edited just now';
  if (mins < 60) return `Edited ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Edited ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Edited yesterday';
  if (days < 30) return `Edited ${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export const NoteStudioHome: React.FC<NoteStudioHomeProps> = ({
  items,
  activeSubject,
  lang,
  brandName,
  notebookCovers,
  onChangeNotebookCover,
  onOpenItem,
  onOpenSubject,
  onCreateNote,
  onTriggerUpload,
  onToggleBookmark,
  onCloseToWhiteboard,
  onOpenTutorTracker,
  onQuickAddStudent,
  activeBatchName,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<HomeTab>('overview');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editingCoverFor, setEditingCoverFor] = useState<Subject | null>(null);

  const notebookStats = useMemo(() => {
    return SUBJECTS.map((subj) => {
      const list = items.filter((i) => i.subj === subj);
      const lastUpdated = list.reduce((max, i) => Math.max(max, i.updatedAt || 0), 0);
      const pdfCount = list.filter((i) => i.type === 'pdf' || i.type === 'pptx').length;
      const bookmarkedCount = list.filter((i) => i.bookmarked).length;
      const cover = notebookCovers?.[subj] || DEFAULT_NOTEBOOK_COVERS[subj];
      return {
        subj,
        label: SUBJECT_LABELS[lang][subj],
        count: list.length,
        pdfCount,
        bookmarkedCount,
        lastUpdated,
        cover,
      };
    });
  }, [items, lang, notebookCovers]);

  const allTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      for (const t of it.tags || []) {
        const clean = t.trim();
        if (clean) map.set(clean, (map.get(clean) || 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [items]);

  const pdfItems = useMemo(
    () =>
      items
        .filter((i) => i.type === 'pdf' || i.type === 'pptx')
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [items]
  );

  const bookmarkedItems = useMemo(
    () =>
      items
        .filter((i) => i.bookmarked)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [items]
  );

  const recentItems = useMemo(
    () => [...items].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [items]
  );

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base =
      tab === 'pdfs'
        ? pdfItems
        : tab === 'bookmarks'
        ? bookmarkedItems
        : recentItems;
    return base.filter((it) => {
      if (selectedTag && !(it.tags || []).includes(selectedTag)) return false;
      if (!q) return true;
      return (
        (it.title || '').toLowerCase().includes(q) ||
        (it.text || '').toLowerCase().includes(q) ||
        it.subj.toLowerCase().includes(q) ||
        (it.tags || []).some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [query, tab, selectedTag, pdfItems, bookmarkedItems, recentItems]);

  const itemIcon = (type: LessonItem['type']) => {
    switch (type) {
      case 'pdf':
        return FileText;
      case 'pptx':
        return Presentation;
      case 'img':
        return ImageIcon;
      case 'yt':
        return Video;
      case 'mindmap':
        return Network;
      default:
        return Layers;
    }
  };

  return (
    <div className="thin-scroll flex-1 overflow-y-auto bg-[#f6f7f9] px-6 py-8 dark:bg-slate-950 md:px-10">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Hero / Search Header */}
        <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {brandName ? `${brandName} · ` : ''}Digital Notebook &amp; Teaching Studio
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn' ? 'নোট স্টুডিও' : 'Note Studio'}
            </h1>
          </div>

          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center md:w-auto">
            <div className="relative flex-1 sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'নোট, পেজ বা ডকুমেন্ট খুঁজুন...'
                    : 'Search notes, pages and documents...'
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm text-slate-900 outline-none transition focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onCloseToWhiteboard}
              className="flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7c1627] px-4 text-xs font-semibold text-white transition hover:bg-[#61111e]"
            >
              <span>{lang === 'bn' ? 'বোর্ডে ফিরুন' : 'Open Whiteboard'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* Quick Workspace Entry Cards */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => setTab('notebooks')}
            className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition ${
              tab === 'notebooks'
                ? 'border-[#7c1627] bg-white shadow-sm dark:border-[#e9909c] dark:bg-slate-900'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
            }`}
          >
            <BookOpen className="h-5 w-5 text-[#7c1627] dark:text-[#f1a7b3]" />
            <div className="mt-4">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'আমার নোটবুক' : 'My Notebooks'}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">{SUBJECTS.length}</span> notebooks · Organize notes
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onCloseToWhiteboard}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-[#7c1627] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#e9909c]"
          >
            <Sparkles className="h-5 w-5 text-[#7c1627] dark:text-[#f1a7b3]" />
            <div className="mt-4">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'হোয়াইটবোর্ড' : 'Whiteboard'}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Draw, solve &amp; teach live
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('pdfs')}
            className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition ${
              tab === 'pdfs'
                ? 'border-[#7c1627] bg-white shadow-sm dark:border-[#e9909c] dark:bg-slate-900'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
            }`}
          >
            <FileText className="h-5 w-5 text-[#7c1627] dark:text-[#f1a7b3]" />
            <div className="mt-4">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'PDF লাইব্রেরি' : 'PDF Library'}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">{pdfItems.length}</span> documents · Read &amp; annotate
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab(tab === 'bookmarks' ? 'overview' : 'bookmarks')}
            className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition ${
              tab === 'bookmarks'
                ? 'border-[#7c1627] bg-white shadow-sm dark:border-[#e9909c] dark:bg-slate-900'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
            }`}
          >
            <Bookmark className="h-5 w-5 text-[#7c1627] dark:text-[#f1a7b3]" />
            <div className="mt-4">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'বুকমার্ক ও রিসেন্ট' : 'Saved & Bookmarks'}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">{bookmarkedItems.length}</span> pinned · Continue work
              </div>
            </div>
          </button>

          {onOpenTutorTracker && (
            <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-left transition hover:border-emerald-400 dark:border-emerald-900/70 dark:bg-emerald-950/30">
              <div className="flex items-start justify-between gap-2">
                <GraduationCap className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                {onQuickAddStudent && (
                  <button
                    type="button"
                    onClick={onQuickAddStudent}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                    title="Add New Student"
                  >
                    <UserPlus className="h-3 w-3" />
                    Add
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenTutorTracker}
                className="mt-3 text-left"
              >
                <div className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  {lang === 'bn' ? 'টিউটর ট্র্যাকার' : 'Tutor Tracker'}
                </div>
                <div className="mt-0.5 truncate text-xs text-emerald-700/80 dark:text-emerald-300/80">
                  {activeBatchName
                    ? `Batch: ${activeBatchName}`
                    : 'Batches · Attendance · Fees'}
                </div>
              </button>
            </div>
          )}
        </section>

        {/* Segmented Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-900">
            {(
              [
                ['overview', lang === 'bn' ? 'সকল নোট' : 'Overview'],
                ['notebooks', lang === 'bn' ? 'নোটবুক' : 'Notebooks'],
                ['pdfs', lang === 'bn' ? 'PDF ও স্লাইড' : 'PDF & Slides'],
                ['bookmarks', lang === 'bn' ? 'বুকমার্ক' : 'Bookmarks'],
              ] as Array<[HomeTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setSelectedTag(null);
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  tab === id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCreateNote(activeSubject)}
              className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন পেজ' : 'New Page'}</span>
            </button>
            <button
              type="button"
              onClick={onTriggerUpload}
              className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import PDF / PPTX</span>
            </button>
          </div>
        </div>

        {/* Notebooks Shelf (visible on overview & notebooks tabs when not filtering heavily) */}
        {(tab === 'overview' || tab === 'notebooks') && !query.trim() && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'রিসেন্ট নোটবুক' : 'Recent Notebooks'}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Click cover palette icon to customize
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {notebookStats.map((nb) => {
                const isEditing = editingCoverFor === nb.subj;
                return (
                  <div
                    key={nb.subj}
                    className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSubject(nb.subj)}
                      className="relative flex h-32 w-full flex-col justify-between p-4 text-left text-white transition hover:opacity-95"
                      style={{ background: nb.cover }}
                    >
                      <div className="text-[11px] font-medium text-white/75">
                        Notebook
                      </div>
                      <div>
                        <div className="text-base font-bold leading-tight">
                          {nb.label}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingCoverFor(isEditing ? null : nb.subj);
                      }}
                      className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md bg-black/25 text-white/90 transition hover:bg-black/45"
                      title="Change notebook cover"
                    >
                      <Palette className="h-3.5 w-3.5" />
                    </button>

                    {isEditing && (
                      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
                        {NOTEBOOK_COVER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              onChangeNotebookCover(nb.subj, preset.css);
                              setEditingCoverFor(null);
                            }}
                            className="h-5 w-5 rounded border border-white/60 shadow-xs transition hover:scale-110"
                            style={{ background: preset.css }}
                            title={preset.label}
                          />
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
                          {nb.count}
                        </span>{' '}
                        {nb.count === 1 ? 'page' : 'pages'}
                        {nb.pdfCount > 0 ? ` · ${nb.pdfCount} doc` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => onCreateNote(nb.subj)}
                        className="font-medium text-[#7c1627] hover:underline dark:text-[#f1a7b3]"
                      >
                        + Page
                      </button>
                    </div>
                    <div className="border-t border-slate-100 px-3.5 py-1.5 text-[11px] text-slate-400 dark:border-slate-800">
                      {nb.lastUpdated ? formatRelativeTime(nb.lastUpdated) : 'Empty notebook'}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Interactive Tag Filter Bar (only when user has created tags) */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Filter by tag:
            </span>
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                selectedTag === null
                  ? 'bg-[#7c1627] text-white'
                  : 'bg-white text-slate-600 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              All
            </button>
            {allTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  selectedTag === tag
                    ? 'bg-[#7c1627] text-white'
                    : 'bg-white text-slate-600 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {tag} · <span className="tabular-nums">{count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Recent Files / Search Results / PDF Library List */}
        {tab !== 'notebooks' || query.trim() || selectedTag ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {query.trim()
                  ? `Search results (${filteredResults.length})`
                  : tab === 'pdfs'
                  ? `PDF & Slide Library (${filteredResults.length})`
                  : tab === 'bookmarks'
                  ? `Bookmarked Pages (${filteredResults.length})`
                  : 'Recent Files'}
              </h2>
            </div>

            {filteredResults.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {tab === 'pdfs'
                    ? 'No PDFs or PPTX decks imported yet'
                    : tab === 'bookmarks'
                    ? 'No bookmarked pages yet'
                    : 'No matching notes found'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {tab === 'pdfs'
                    ? 'Import a PDF or PowerPoint file to read, annotate, or split-screen with notes.'
                    : tab === 'bookmarks'
                    ? 'Click the bookmark icon on any page header to pin it here for quick access.'
                    : 'Try another search term or create a new page.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {filteredResults.slice(0, 30).map((it) => {
                  const Icon = itemIcon(it.type);
                  return (
                    <div
                      key={it.id}
                      className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenItem(it)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#7c1627] dark:bg-slate-800 dark:text-[#f1a7b3]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {it.title || 'Untitled'}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                            <span>{SUBJECT_LABELS[lang][it.subj]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{it.type}</span>
                            {it.tags?.length ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{it.tags.join(', ')}</span>
                              </>
                            ) : null}
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatRelativeTime(it.updatedAt || Date.now())}
                            </span>
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(it)}
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition ${
                          it.bookmarked
                            ? 'text-[#7c1627] dark:text-[#f1a7b3]'
                            : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-600 dark:hover:bg-slate-800'
                        }`}
                        title={it.bookmarked ? 'Remove bookmark' : 'Bookmark page'}
                      >
                        <Bookmark
                          className="h-4 w-4"
                          fill={it.bookmarked ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
};
