import React, { useState } from 'react';
import { ExternalLink, Image as ImageIcon, Loader2, Search, X } from 'lucide-react';

interface SearchResult {
  id: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  sourceUrl: string;
  license: string;
}

interface ImageSearchModalProps {
  onSelectImage: (url: string, title: string) => void;
  onClose: () => void;
}

const QUICK_TOPICS = [
  'Human Heart',
  'Plant Cell',
  'Solar System',
  'Prism Refraction',
  'Benzene Ring',
  'Electric Circuit',
];

export const ImageSearchModal: React.FC<ImageSearchModalProps> = ({
  onSelectImage,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);

  const runSearch = async (term?: string) => {
    const q = (term ?? query).trim();
    if (!q) return;
    if (term) setQuery(term);
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const resp = await fetch(`/api/image-search?q=${encodeURIComponent(q)}`);
      const data = await resp.json();
      if (!resp.ok) setError(data?.error || 'Search failed.');
      else setResults(data.results || []);
    } catch {
      setError('Network error while searching images.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed inset-3 z-[65] m-auto flex max-h-[88vh] max-w-[820px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Search Web Images &amp; Diagrams (Wikimedia Commons)
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch();
        }}
        className="mb-2 flex gap-2"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search diagram, animal, map, physics apparatus…"
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
        />
        <button
          type="submit"
          disabled={loading}
          className="flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111e] disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          Search
        </button>
        <a
          href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query || 'science diagram')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
          title="Open Google Images in new tab"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Google
        </a>
      </form>

      <div className="mb-3 flex flex-wrap gap-1.5 text-[11px]">
        {QUICK_TOPICS.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => runSearch(topic)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:bg-slate-800"
          >
            {topic}
          </button>
        ))}
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pr-1">
        {loading && (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-[#7c1627]" />
            <span>Searching educational images…</span>
          </div>
        )}
        {!loading && error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}
        {!loading && !error && searched && results.length === 0 && (
          <p className="py-10 text-center text-xs text-slate-500">
            No matching images found. Try a shorter English keyword.
          </p>
        )}
        {!loading && !error && results.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectImage(item.fullUrl, item.title);
                  onClose();
                }}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition hover:border-[#7c1627] hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-white dark:bg-slate-950">
                  <img
                    src={item.thumbUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-contain transition group-hover:scale-105"
                  />
                </div>
                <div className="p-2">
                  <div className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    {item.title}
                  </div>
                  <div className="truncate text-[9px] text-slate-400">{item.license}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
