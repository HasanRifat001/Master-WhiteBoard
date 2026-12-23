import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  HelpCircle,
  LayoutGrid,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

export interface GuideItem {
  id: string;
  title: string;
  titleBn: string;
  keywords: string[];
  steps: string[];
  stepsBn: string[];
  actionLabel?: string;
  actionLabelBn?: string;
  targetAction?: () => void;
}

interface HelpTourModalProps {
  lang: 'en' | 'bn';
  guides: GuideItem[];
  onClose: () => void;
}

const QUICK_CHIPS: Array<{ key: string; en: string; bn: string }> = [
  { key: '', en: 'All', bn: 'সব' },
  { key: 'remote', en: 'Phone Remote', bn: 'ফোন রিমোট' },
  { key: '3d', en: '2D → 3D', bn: '২ডি → ৩ডি' },
  { key: 'formula', en: 'Formulas', bn: 'সূত্রসমূহ' },
  { key: 'calculator', en: 'fx-991EX', bn: 'ক্যালকুলেটর' },
  { key: 'ocr', en: 'OCR / AI', bn: 'OCR / AI' },
  { key: 'live', en: 'Live Board', bn: 'লাইভ বোর্ড' },
  { key: 'eraser', en: 'Eraser / Lasso', bn: 'ইরেজার / ল্যাসো' },
  { key: 'install', en: 'Install App', bn: 'অ্যাপ ইনস্টল' },
  { key: 'present', en: 'Present / Hide', bn: 'প্রেজেন্ট / হাইড' },
  { key: 'geometry', en: 'Geometry', bn: 'জ্যামিতি' },
  { key: 'curtain', en: 'Curtain', bn: 'পর্দা' },
  { key: 'circle', en: 'Circle % Game', bn: 'সার্কেল গেম' },
  { key: 'logic', en: 'ICT / Circuit', bn: 'ICT / সার্কিট' },
];

export const HelpTourModal: React.FC<HelpTourModalProps> = ({
  lang,
  guides,
  onClose,
}) => {
  const [viewLang, setViewLang] = useState<'bn' | 'en'>(lang === 'bn' ? 'bn' : 'bn');
  const [search, setSearch] = useState('');
  const [tourIndex, setTourIndex] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return guides;
    return guides.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.titleBn.toLowerCase().includes(q) ||
        g.keywords.some((k) => k.toLowerCase().includes(q)) ||
        g.steps.some((s) => s.toLowerCase().includes(q)) ||
        g.stepsBn.some((s) => s.toLowerCase().includes(q))
    );
  }, [guides, search]);

  const activeTour = tourIndex !== null ? guides[tourIndex] : null;
  const progressPct =
    tourIndex !== null && guides.length > 0
      ? Math.round(((tourIndex + 1) / guides.length) * 100)
      : 0;

  return (
    <>
      {/* Main searchable guide modal — auto-hides when interactive floating Tour is active so the board is unobstructed */}
      {tourIndex === null && (
        <div className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/35 p-3 backdrop-blur-[2px]">
          <div className="flex max-h-[88vh] w-full max-w-[740px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            {/* Header */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {viewLang === 'bn' ? 'সহজ গাইড ও অটো ট্যুর' : 'Easy Guide & Interactive Tour'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {viewLang === 'bn'
                      ? 'যেকোনো ফিচার খুঁজুন বা ধাপে ধাপে লাইভ ট্যুর শুরু করুন'
                      : 'Search any feature or follow the step-by-step live walkthrough'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setViewLang('bn')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      viewLang === 'bn'
                        ? 'bg-[#7c1627] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    বাংলা
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewLang('en')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      viewLang === 'en'
                        ? 'bg-[#7c1627] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    EN
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Search + Start Guided Tour */}
            <div className="mb-2.5 flex flex-wrap gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    viewLang === 'bn'
                      ? 'লিখুন: desktop, undo, hide, split, bangla, geometry, curtain, logic...'
                      : 'Type: desktop, undo, hide, split, bangla, geometry, curtain, logic…'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="button"
                onClick={() => setTourIndex(0)}
                className="flex items-center gap-1.5 rounded-xl bg-[#7c1627] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#61111e] active:scale-95"
              >
                <Play className="h-3.5 w-3.5 fill-white" />
                {viewLang === 'bn' ? 'লাইভ ট্যুর শুরু করুন' : 'Start Guided Tour'}
              </button>
            </div>

            {/* Quick filter chips */}
            <div className="mb-3 flex flex-wrap gap-1.5">
              {QUICK_CHIPS.map((c) => {
                const active = search.trim().toLowerCase() === c.key.toLowerCase();
                return (
                  <button
                    key={c.en}
                    type="button"
                    onClick={() => setSearch(c.key)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'border-[#7c1627] bg-[#7c1627] text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-[#7c1627]/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {viewLang === 'bn' ? c.bn : c.en}
                  </button>
                );
              })}
            </div>

            {/* Guide Cards */}
            <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {filtered.length === 0 ? (
                <div className="col-span-full flex flex-col items-center justify-center gap-2 py-12 text-center text-xs text-slate-500">
                  <Compass className="h-8 w-8 text-slate-300" />
                  <p>
                    {viewLang === 'bn'
                      ? `"${search}" এর জন্য কোনো গাইড পাওয়া যায়নি। উপরের বাটনগুলো ক্লিক করুন।`
                      : `No guide matched "${search}". Try tapping one of the quick topic buttons above.`}
                  </p>
                </div>
              ) : (
                filtered.map((g, idx) => (
                  <div
                    key={g.id}
                    className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs transition hover:border-[#7c1627]/40 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div className="font-bold leading-snug text-[#7c1627] dark:text-[#f1a7b3]">
                        {viewLang === 'bn' ? g.titleBn : g.title}
                      </div>
                      <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-400 dark:bg-slate-900">
                        #{idx + 1}
                      </span>
                    </div>
                    <ol className="mb-3 space-y-1.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
                      {(viewLang === 'bn' ? g.stepsBn : g.steps).map((s, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#7c1627]/10 text-[10px] font-bold text-[#7c1627] dark:bg-[#f1a7b3]/15 dark:text-[#f1a7b3]">
                            {i + 1}
                          </span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-auto flex gap-1.5 pt-1">
                      {g.targetAction && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            g.targetAction?.();
                          }}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#7c1627] py-1.5 text-[11px] font-bold text-white transition hover:bg-[#61111e]"
                        >
                          <Sparkles className="h-3 w-3" />
                          {viewLang === 'bn'
                            ? g.actionLabelBn || g.actionLabel || 'এখনই চালান'
                            : g.actionLabel || 'Try Now'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const realIdx = guides.findIndex((x) => x.id === g.id);
                          if (realIdx >= 0) setTourIndex(realIdx);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#7c1627] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {viewLang === 'bn' ? 'ট্যুর' : 'Tour'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Unobstructed Live Step-by-Step Floating Tour Card */}
      {activeTour && tourIndex !== null && (
        <div className="no-print fixed bottom-6 left-1/2 z-[80] w-[min(94vw,470px)] -translate-x-1/2 overflow-hidden rounded-2xl border-2 border-[#7c1627] bg-white shadow-2xl dark:bg-slate-900">
          {/* Progress Bar */}
          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-[#7c1627] to-[#c92a2a] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#fcf3f5] px-2 py-0.5 text-[11px] font-bold text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]">
                  {viewLang === 'bn'
                    ? `ধাপ ${tourIndex + 1} / ${guides.length}`
                    : `Step ${tourIndex + 1} / ${guides.length}`}
                </span>
                <button
                  type="button"
                  onClick={() => setViewLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                  className="rounded-md border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300"
                >
                  {viewLang === 'bn' ? 'EN' : 'বাংলা'}
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTourIndex(null)}
                  className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <LayoutGrid className="h-3 w-3" />
                  {viewLang === 'bn' ? 'সব গাইড' : 'All'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Close Tour"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
              {viewLang === 'bn' ? activeTour.titleBn : activeTour.title}
            </h4>
            <ol className="mb-3.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
              {(viewLang === 'bn' ? activeTour.stepsBn : activeTour.steps).map((s, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#7c1627] text-[10px] font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{s}</span>
                </li>
              ))}
            </ol>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={tourIndex <= 0}
                onClick={() => setTourIndex((i) => (i !== null && i > 0 ? i - 1 : 0))}
                className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {viewLang === 'bn' ? 'আগে' : 'Back'}
              </button>

              {activeTour.targetAction && (
                <button
                  type="button"
                  onClick={() => activeTour.targetAction?.()}
                  className="flex items-center gap-1 rounded-xl bg-[#fcf3f5] px-3 py-1.5 text-xs font-bold text-[#7c1627] hover:bg-[#f8e4e8] dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {viewLang === 'bn'
                    ? activeTour.actionLabelBn || activeTour.actionLabel || 'চালান'
                    : activeTour.actionLabel || 'Try It'}
                </button>
              )}

              {tourIndex < guides.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setTourIndex((i) => (i !== null ? i + 1 : 0))}
                  className="flex items-center gap-1 rounded-xl bg-[#7c1627] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#61111e]"
                >
                  {viewLang === 'bn' ? 'পরবর্তী' : 'Next'}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  {viewLang === 'bn' ? 'শেষ করুন' : 'Finish'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
