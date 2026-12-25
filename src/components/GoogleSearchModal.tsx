import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Globe,
  History,
  Image as ImageIcon,
  Loader2,
  Search,
  Sigma,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { Subject } from '../types';
import { svgToDataUrl } from '../lib/inkEngine';

interface SourceLink {
  title: string;
  url: string;
}

interface WebSearchEntry {
  query: string;
  title: string;
  answer: string;
  bullets: string[];
  sources: SourceLink[];
  savedAt: number;
}

interface FormulaSearchEntry {
  query: string;
  title: string;
  subj: 'Physics' | 'Chemistry' | 'Math';
  formula: string;
  variables?: string;
  note?: string;
  sources?: SourceLink[];
  savedAt: number;
}

interface ImageSearchEntry {
  id: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  license: string;
}

interface GoogleSearchCache {
  web: WebSearchEntry[];
  formulas: FormulaSearchEntry[];
  images: Array<{ query: string; results: ImageSearchEntry[]; savedAt: number }>;
}

const CACHE_KEY = 'mw_google_cache_v1';
const MAX_CACHE = 15;

function loadCache(): GoogleSearchCache {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { web: [], formulas: [], images: [] };
    const parsed = JSON.parse(raw) as Partial<GoogleSearchCache>;
    return {
      web: Array.isArray(parsed.web) ? parsed.web : [],
      formulas: Array.isArray(parsed.formulas) ? parsed.formulas : [],
      images: Array.isArray(parsed.images) ? parsed.images : [],
    };
  } catch {
    return { web: [], formulas: [], images: [] };
  }
}

function saveCache(next: GoogleSearchCache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function escXml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length <= maxChars) {
      current = (current + ' ' + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

interface GoogleSearchModalProps {
  subject: Subject;
  initialTab?: 'web' | 'formulas' | 'images';
  onInsertText: (text: string) => void;
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onSelectImage: (url: string, title: string) => void;
  onClose: () => void;
}

export const GoogleSearchModal: React.FC<GoogleSearchModalProps> = ({
  subject,
  initialTab = 'web',
  onInsertText,
  onInsertStamp,
  onSelectImage,
  onClose,
}) => {
  const [tab, setTab] = useState<'web' | 'formulas' | 'images'>(initialTab);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cache, setCache] = useState<GoogleSearchCache>(() => loadCache());

  const [webResult, setWebResult] = useState<WebSearchEntry | null>(null);
  const [formulaResult, setFormulaResult] = useState<FormulaSearchEntry | null>(null);
  const [imageResults, setImageResults] = useState<ImageSearchEntry[]>([]);
  const [imageSearched, setImageSearched] = useState(false);

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  const updateCache = (next: GoogleSearchCache) => {
    setCache(next);
    saveCache(next);
  };

  const runSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q) return;
    if (overrideQuery) setQuery(overrideQuery);
    setError(null);

    // Offline cache fallback lookup
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const ql = q.toLowerCase();
      if (tab === 'web') {
        const hit = cache.web.find((item) => item.query.toLowerCase().includes(ql) || item.title.toLowerCase().includes(ql));
        if (hit) {
          setWebResult(hit);
          return;
        }
      } else if (tab === 'formulas') {
        const hit = cache.formulas.find((item) => item.query.toLowerCase().includes(ql) || item.title.toLowerCase().includes(ql));
        if (hit) {
          setFormulaResult(hit);
          return;
        }
      } else {
        const hit = cache.images.find((item) => item.query.toLowerCase().includes(ql));
        if (hit) {
          setImageResults(hit.results);
          setImageSearched(true);
          return;
        }
      }
      setError('You are offline. Showing saved searches below — connect to internet for live Google search.');
      return;
    }

    setLoading(true);
    try {
      if (tab === 'web') {
        const resp = await fetch('/api/google-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, subject }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setError(data?.error || 'Google search failed.');
          return;
        }
        const entry: WebSearchEntry = {
          query: q,
          title: data.title || q,
          answer: data.answer || '',
          bullets: Array.isArray(data.bullets) ? data.bullets : [],
          sources: Array.isArray(data.sources) ? data.sources : [],
          savedAt: Date.now(),
        };
        setWebResult(entry);
        const nextWeb = [entry, ...cache.web.filter((w) => w.query.toLowerCase() !== q.toLowerCase())].slice(0, MAX_CACHE);
        updateCache({ ...cache, web: nextWeb });
      } else if (tab === 'formulas') {
        const subjHint = subject === 'Chemistry' || subject === 'Math' ? subject : 'Physics';
        const resp = await fetch('/api/ai-formula-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, subject: subjHint }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setError(data?.error || 'Formula search failed.');
          return;
        }
        const entry: FormulaSearchEntry = {
          query: q,
          title: data.title || q,
          subj: data.subj || subjHint,
          formula: data.formula || '',
          variables: data.variables || '',
          note: data.note || '',
          sources: Array.isArray(data.sources) ? data.sources : [],
          savedAt: Date.now(),
        };
        setFormulaResult(entry);
        const nextFormulas = [entry, ...cache.formulas.filter((f) => f.query.toLowerCase() !== q.toLowerCase())].slice(0, MAX_CACHE);
        updateCache({ ...cache, formulas: nextFormulas });
      } else {
        setImageSearched(true);
        const resp = await fetch(`/api/image-search?q=${encodeURIComponent(q)}`);
        const data = await resp.json();
        if (!resp.ok) {
          setError(data?.error || 'Image search failed.');
          return;
        }
        const list = (Array.isArray(data.results) ? data.results : []) as ImageSearchEntry[];
        setImageResults(list);
        if (list.length > 0) {
          const nextImages = [
            { query: q, results: list.slice(0, 12), savedAt: Date.now() },
            ...cache.images.filter((i) => i.query.toLowerCase() !== q.toLowerCase()),
          ].slice(0, MAX_CACHE);
          updateCache({ ...cache, images: nextImages });
        }
      }
    } catch {
      setError('Network error. Saved offline searches remain available below.');
    } finally {
      setLoading(false);
    }
  };

  const stampWebCard = (entry: WebSearchEntry) => {
    const w = 540;
    const summaryLines = wrapText(entry.answer, 62, 4);
    const bulletLines = entry.bullets.slice(0, 3).map((b) => `• ${b.slice(0, 70)}`);
    const lineCount = summaryLines.length + bulletLines.length;
    const h = Math.max(130, 62 + lineCount * 20 + 22);
    const textNodes: string[] = [];
    let y = 66;
    for (const ln of summaryLines) {
      textNodes.push(
        `<text x="20" y="${y}" font-size="13" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" fill="#1e293b">${escXml(ln)}</text>`
      );
      y += 20;
    }
    y += 4;
    for (const bl of bulletLines) {
      textNodes.push(
        `<text x="20" y="${y}" font-size="12" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="600" fill="#334155">${escXml(bl)}</text>`
      );
      y += 20;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="12" fill="#f0f9ff" stroke="#0284c7" stroke-width="2"/>
      <text x="20" y="28" font-size="11" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#0369a1">GOOGLE SEARCH · ${escXml(subject.toUpperCase())}</text>
      <text x="20" y="46" font-size="15.5" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="800" fill="#0f172a">${escXml(entry.title.slice(0, 56))}</text>
      ${textNodes.join('\n')}
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), w, h, entry.title);
  };

  const stampFormulaCard = (entry: FormulaSearchEntry) => {
    const w = Math.max(400, Math.min(540, entry.formula.length * 11 + 60));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="114" viewBox="0 0 ${w} 114">
      <rect x="2" y="2" width="${w - 4}" height="110" rx="10" fill="#fcf3f5" stroke="#7c1627" stroke-width="2"/>
      <text x="18" y="28" font-size="11.5" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="700" fill="#7c1627">${escXml(`${entry.subj} · ${entry.title}`)}</text>
      <text x="18" y="64" font-size="${entry.formula.length > 34 ? '15' : '18.5'}" font-family="IBM Plex Mono,Noto Sans Bengali,monospace" font-weight="700" fill="#14213d">${escXml(entry.formula)}</text>
      <text x="18" y="94" font-size="11" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" fill="#475569">${escXml(entry.note || entry.variables || 'Google Search')}</text>
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), w, 114, entry.title);
  };

  const googleDirectUrl = useMemo(() => {
    const q = query.trim() || `${subject} study notes`;
    return tab === 'images'
      ? `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`
      : `https://www.google.com/search?q=${encodeURIComponent(tab === 'formulas' ? `${q} formula` : q)}`;
  }, [query, subject, tab]);

  const clearCurrentCache = () => {
    if (tab === 'web') updateCache({ ...cache, web: [] });
    else if (tab === 'formulas') updateCache({ ...cache, formulas: [] });
    else updateCache({ ...cache, images: [] });
  };

  return (
    <div className="no-print fixed inset-3 z-[68] m-auto flex max-h-[88vh] max-w-[780px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white">
            <Globe className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Google Search Hub
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Web notes, formulas &amp; diagrams — saved locally for offline use
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close Google Search"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {(
          [
            ['web', 'Web & Notes', Globe],
            ['formulas', 'Formulas', Sigma],
            ['images', 'Images', ImageIcon],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
              tab === id
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {!isOnline && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Offline mode: searching saved local cache. Connect online for fresh Google results.</span>
        </div>
      )}

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
        className="mb-3 flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === 'web'
                ? 'Ask anything, Bangla/English topic, definition…'
                : tab === 'formulas'
                ? 'Search any Physics/Chemistry/Math formula…'
                : 'Search diagram, cell, circuit, apparatus…'
            }
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-sky-600 dark:border-slate-700 dark:bg-slate-950"
            autoFocus
          />
        </div>
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          Search
        </button>
        <a
          href={googleDirectUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-sky-600 hover:text-sky-700 dark:border-slate-700 dark:text-slate-200"
          title="Open directly on Google"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Google.com</span>
        </a>
      </form>

      {/* Body */}
      <div className="thin-scroll min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {loading && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-xs text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
            <span>Searching Google…</span>
          </div>
        )}

        {error && !loading && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <span>{error}</span>
            <a
              href={googleDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 font-bold underline"
            >
              Open Google
            </a>
          </div>
        )}

        {/* Active Web Result */}
        {!loading && tab === 'web' && webResult && (
          <div className="rounded-xl border-2 border-sky-400/70 bg-sky-50/70 p-3 dark:border-sky-600/60 dark:bg-sky-950/30">
            <div className="mb-1 text-xs font-bold text-slate-900 dark:text-white">{webResult.title}</div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{webResult.answer}</p>
            {webResult.bullets.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-700 dark:text-slate-300">
                {webResult.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
            {webResult.sources.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {webResult.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-[260px] items-center gap-1 truncate rounded border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-medium text-sky-700 hover:underline dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                  >
                    <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{src.title}</span>
                  </a>
                ))}
              </div>
            )}
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const text = [
                    webResult.title,
                    webResult.answer,
                    ...webResult.bullets.map((b) => `• ${b}`),
                  ].join('\n');
                  onInsertText(`${text}\n`);
                  onClose();
                }}
                className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-semibold text-slate-800 hover:border-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                Insert Text
              </button>
              <button
                type="button"
                onClick={() => {
                  stampWebCard(webResult);
                  onClose();
                }}
                className="flex-1 rounded-lg bg-sky-600 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Stamp Card on Board
              </button>
            </div>
          </div>
        )}

        {/* Active Formula Result */}
        {!loading && tab === 'formulas' && formulaResult && (
          <div className="rounded-xl border-2 border-[#7c1627]/50 bg-[#fcf3f5]/80 p-3 dark:bg-[#7c1627]/15">
            <div className="mb-1 text-[11px] font-bold text-[#7c1627] dark:text-[#f1a7b3]">
              {formulaResult.subj} · {formulaResult.title}
            </div>
            <div className="my-1 break-words font-mono text-sm font-bold text-slate-900 dark:text-white">
              {formulaResult.formula}
            </div>
            {formulaResult.variables && (
              <div className="text-[11px] text-slate-700 dark:text-slate-300">
                <b>Variables:</b> {formulaResult.variables}
              </div>
            )}
            {formulaResult.note && (
              <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{formulaResult.note}</div>
            )}
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onInsertText(
                    `${formulaResult.title}: ${formulaResult.formula}${formulaResult.variables ? `\n(${formulaResult.variables})` : ''}\n`
                  );
                  onClose();
                }}
                className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-semibold text-slate-800 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                Insert Text
              </button>
              <button
                type="button"
                onClick={() => {
                  stampFormulaCard(formulaResult);
                  onClose();
                }}
                className="flex-1 rounded-lg bg-[#7c1627] py-1.5 text-xs font-semibold text-white hover:bg-[#61111e]"
              >
                Stamp Card
              </button>
            </div>
          </div>
        )}

        {/* Active Image Results */}
        {!loading && tab === 'images' && imageSearched && imageResults.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {imageResults.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectImage(item.fullUrl, item.title);
                  onClose();
                }}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-white dark:bg-slate-950">
                  <img
                    src={item.thumbUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-contain transition group-hover:scale-105"
                  />
                </div>
                <div className="p-1.5">
                  <div className="truncate text-[10.5px] font-semibold text-slate-800 dark:text-slate-100">
                    {item.title}
                  </div>
                  <div className="truncate text-[9px] text-slate-400">{item.license}</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Saved Offline History */}
        {tab === 'web' && cache.web.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span className="inline-flex items-center gap-1">
                <History className="h-3 w-3" /> Saved Offline Notes ({cache.web.length})
              </span>
              <button type="button" onClick={clearCurrentCache} className="inline-flex items-center gap-1 text-red-600 hover:underline">
                <Trash2 className="h-3 w-3" /> Clear
              </button>
            </div>
            <div className="space-y-1.5">
              {cache.web.map((item) => (
                <button
                  key={`${item.query}-${item.savedAt}`}
                  type="button"
                  onClick={() => {
                    setQuery(item.query);
                    setWebResult(item);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-sky-500 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">{item.title}</div>
                  <div className="truncate text-[10.5px] text-slate-500">{item.answer}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'formulas' && cache.formulas.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span className="inline-flex items-center gap-1">
                <History className="h-3 w-3" /> Saved Offline Formulas ({cache.formulas.length})
              </span>
              <button type="button" onClick={clearCurrentCache} className="inline-flex items-center gap-1 text-red-600 hover:underline">
                <Trash2 className="h-3 w-3" /> Clear
              </button>
            </div>
            <div className="space-y-1.5">
              {cache.formulas.map((item) => (
                <button
                  key={`${item.query}-${item.savedAt}`}
                  type="button"
                  onClick={() => {
                    setQuery(item.query);
                    setFormulaResult(item);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {item.subj} · {item.title}
                  </div>
                  <div className="truncate font-mono text-[11px] font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                    {item.formula}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'images' && cache.images.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span className="inline-flex items-center gap-1">
                <History className="h-3 w-3" /> Saved Offline Image Searches ({cache.images.length})
              </span>
              <button type="button" onClick={clearCurrentCache} className="inline-flex items-center gap-1 text-red-600 hover:underline">
                <Trash2 className="h-3 w-3" /> Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {cache.images.map((item) => (
                <button
                  key={`${item.query}-${item.savedAt}`}
                  type="button"
                  onClick={() => {
                    setQuery(item.query);
                    setImageResults(item.results);
                    setImageSearched(true);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800"
                >
                  {item.query} ({item.results.length})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
