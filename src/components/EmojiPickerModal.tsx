import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  FlaskConical,
  Laptop,
  Search,
  Sigma,
  Smile,
  Sparkles,
  Stamp,
  Type,
  X,
} from 'lucide-react';
import { svgToDataUrl } from '../lib/inkEngine';

interface EmojiPickerModalProps {
  onStampEmoji: (dataUrl: string, w: number, h: number, label: string) => void;
  onInsertText: (emoji: string) => void;
  onClose: () => void;
}

interface EmojiEntry {
  em: string;
  tags: string;
}

const CATEGORY_META: Array<{
  id: string;
  label: string;
  Icon: React.FC<{ className?: string }>;
  items: EmojiEntry[];
}> = [
  {
    id: 'Classroom',
    label: 'Class',
    Icon: Award,
    items: [
      { em: '⭐', tags: 'star best imp' },
      { em: '🌟', tags: 'glow shine star' },
      { em: '✅', tags: 'check right ok done' },
      { em: '❌', tags: 'cross wrong no' },
      { em: '⚠️', tags: 'warn alert note' },
      { em: '❓', tags: 'question ask' },
      { em: '❗', tags: 'important alert' },
      { em: '💡', tags: 'idea tip bulb' },
      { em: '🔥', tags: 'hot fire top' },
      { em: '🎯', tags: 'target goal aim' },
      { em: '📌', tags: 'pin note' },
      { em: '📍', tags: 'location pin' },
      { em: '📝', tags: 'write note memo' },
      { em: '📚', tags: 'books study' },
      { em: '📖', tags: 'open book read' },
      { em: '🎓', tags: 'grad cap school' },
      { em: '🏆', tags: 'trophy win award' },
      { em: '🥇', tags: 'gold medal first' },
      { em: '👏', tags: 'clap bravo' },
      { em: '👍', tags: 'like good thumbs' },
      { em: '💯', tags: 'hundred perfect score' },
      { em: '🚀', tags: 'rocket fast launch' },
      { em: '⏰', tags: 'clock timer alarm' },
      { em: '🔔', tags: 'bell notify' },
    ],
  },
  {
    id: 'Science',
    label: 'Sci',
    Icon: FlaskConical,
    items: [
      { em: '⚗️', tags: 'chem lab flask' },
      { em: '🧪', tags: 'test tube chem' },
      { em: '🔬', tags: 'microscope bio' },
      { em: '🔭', tags: 'telescope astro' },
      { em: '🧬', tags: 'dna gene bio' },
      { em: '⚛️', tags: 'atom physics' },
      { em: '🔋', tags: 'battery power' },
      { em: '⚡', tags: 'electric volt spark' },
      { em: '🧲', tags: 'magnet pole' },
      { em: '🌡️', tags: 'temp heat thermometer' },
      { em: '💧', tags: 'water drop h2o' },
      { em: '🌈', tags: 'rainbow spectrum' },
      { em: '☀️', tags: 'sun light energy' },
      { em: '🌙', tags: 'moon night' },
      { em: '🌍', tags: 'earth globe' },
      { em: '🪐', tags: 'saturn planet' },
      { em: '🌱', tags: 'plant grow bio' },
      { em: '🧠', tags: 'brain mind' },
      { em: '🫀', tags: 'heart bio' },
      { em: '🦴', tags: 'bone skeleton' },
      { em: '🦠', tags: 'microbe cell virus' },
      { em: '⚙️', tags: 'gear machine' },
      { em: '📡', tags: 'signal antenna wave' },
      { em: '💎', tags: 'crystal carbon diamond' },
    ],
  },
  {
    id: 'Math',
    label: 'Math',
    Icon: Sigma,
    items: [
      { em: '➕', tags: 'plus add' },
      { em: '➖', tags: 'minus sub' },
      { em: '✖️', tags: 'multiply times' },
      { em: '➗', tags: 'divide' },
      { em: '🟰', tags: 'equals' },
      { em: '📐', tags: 'triangle ruler geom' },
      { em: '📏', tags: 'ruler scale' },
      { em: '📊', tags: 'bar chart graph' },
      { em: '📈', tags: 'up trend graph' },
      { em: '📉', tags: 'down trend graph' },
      { em: '🔢', tags: 'numbers' },
      { em: '♾️', tags: 'infinity' },
      { em: '🔺', tags: 'red triangle' },
      { em: '🔻', tags: 'down triangle' },
      { em: '🔵', tags: 'blue circle' },
      { em: '🔴', tags: 'red circle' },
      { em: '🟢', tags: 'green circle' },
      { em: '🟡', tags: 'yellow circle' },
      { em: '🟣', tags: 'purple circle' },
      { em: '🟠', tags: 'orange circle' },
      { em: '🔷', tags: 'blue diamond' },
      { em: '🔶', tags: 'orange diamond' },
      { em: '🟩', tags: 'green square' },
      { em: '🟥', tags: 'red square' },
    ],
  },
  {
    id: 'Faces',
    label: 'Faces',
    Icon: Smile,
    items: [
      { em: '😀', tags: 'happy smile' },
      { em: '😄', tags: 'grin laugh' },
      { em: '😊', tags: 'warm smile' },
      { em: '😉', tags: 'wink' },
      { em: '🤔', tags: 'think hmm' },
      { em: '🧐', tags: 'inspect monocle' },
      { em: '😮', tags: 'wow open' },
      { em: '🤯', tags: 'mind blown' },
      { em: '🤩', tags: 'star eyes amaze' },
      { em: '🥳', tags: 'party celebrate' },
      { em: '😎', tags: 'cool sunglasses' },
      { em: '🤓', tags: 'nerd smart study' },
      { em: '😅', tags: 'sweat relief' },
      { em: '😢', tags: 'sad cry' },
      { em: '🙏', tags: 'thanks pray' },
      { em: '🙌', tags: 'cheer hands' },
      { em: '✌️', tags: 'peace victory' },
      { em: '🤝', tags: 'handshake deal' },
      { em: '💪', tags: 'strong power' },
      { em: '👀', tags: 'eyes look watch' },
      { em: '👉', tags: 'point right' },
      { em: '👆', tags: 'point up' },
      { em: '✨', tags: 'sparkle magic' },
      { em: '🎉', tags: 'confetti celebrate' },
    ],
  },
  {
    id: 'Objects',
    label: 'Tools',
    Icon: Laptop,
    items: [
      { em: '💻', tags: 'laptop code pc' },
      { em: '🖥️', tags: 'desktop monitor' },
      { em: '📱', tags: 'phone mobile' },
      { em: '⌨️', tags: 'keyboard' },
      { em: '🖱️', tags: 'mouse' },
      { em: '📷', tags: 'camera photo' },
      { em: '🎥', tags: 'video record' },
      { em: '🎤', tags: 'mic voice' },
      { em: '🎧', tags: 'headphones audio' },
      { em: '🔊', tags: 'speaker sound' },
      { em: '🔍', tags: 'search zoom' },
      { em: '🔑', tags: 'key answer' },
      { em: '🔒', tags: 'lock safe' },
      { em: '🔓', tags: 'unlock open' },
      { em: '📎', tags: 'clip attach' },
      { em: '✂️', tags: 'cut scissors' },
      { em: '✏️', tags: 'pencil draw' },
      { em: '🖊️', tags: 'pen write' },
      { em: '🎨', tags: 'paint palette art' },
      { em: '🧩', tags: 'puzzle logic' },
      { em: '🎲', tags: 'dice random' },
      { em: '🗂️', tags: 'folder tabs' },
      { em: '📅', tags: 'calendar date' },
      { em: '🏁', tags: 'finish flag end' },
    ],
  },
  {
    id: 'Arrows',
    label: 'Flow',
    Icon: ArrowUpRight,
    items: [
      { em: '⬆️', tags: 'up arrow' },
      { em: '↗️', tags: 'up right arrow' },
      { em: '➡️', tags: 'right arrow' },
      { em: '↘️', tags: 'down right arrow' },
      { em: '⬇️', tags: 'down arrow' },
      { em: '↙️', tags: 'down left arrow' },
      { em: '⬅️', tags: 'left arrow' },
      { em: '↖️', tags: 'up left arrow' },
      { em: '↕️', tags: 'vertical both' },
      { em: '↔️', tags: 'horizontal both' },
      { em: '↩️', tags: 'return back' },
      { em: '↪️', tags: 'forward' },
      { em: '🔄', tags: 'cycle loop refresh' },
      { em: '🔁', tags: 'repeat loop' },
      { em: '▶️', tags: 'play start' },
      { em: '⏸️', tags: 'pause' },
      { em: '⏹️', tags: 'stop' },
      { em: '⏩', tags: 'fast next' },
      { em: '⏪', tags: 'rewind prev' },
      { em: '✔️', tags: 'check tick' },
      { em: '☑️', tags: 'checkbox done' },
      { em: '⭕', tags: 'circle ring' },
      { em: '🆕', tags: 'new badge' },
      { em: '🔝', tags: 'top arrow' },
    ],
  },
];

function emojiToSvgDataUrl(emoji: string, badge: boolean): string {
  const bg = badge
    ? `<circle cx="56" cy="56" r="50" fill="#ffffff" stroke="#e2e8f0" stroke-width="3"/>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 112 112">
    ${bg}
    <text x="56" y="76" text-anchor="middle" font-size="68" font-family="Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif">${emoji}</text>
  </svg>`;
  return svgToDataUrl(svg);
}

export const EmojiPickerModal: React.FC<EmojiPickerModalProps> = ({
  onStampEmoji,
  onInsertText,
  onClose,
}) => {
  const [cat, setCat] = useState<string>('Classroom');
  const [query, setQuery] = useState('');
  const [insertMode, setInsertMode] = useState<'stamp' | 'text'>('stamp');
  const [stickerBadge, setStickerBadge] = useState(false);
  const [recents, setRecents] = useState<string[]>(['⭐', '✅', '💡', '🔥', '🎯', '📌']);

  const displayed = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATEGORY_META.find((c) => c.id === cat)?.items || [];
    return CATEGORY_META.flatMap((c) => c.items).filter(
      (it) => it.tags.includes(q) || it.em.includes(q)
    );
  }, [cat, query]);

  const handlePick = (em: string) => {
    setRecents((prev) => [em, ...prev.filter((x) => x !== em)].slice(0, 8));
    if (insertMode === 'stamp') {
      onStampEmoji(emojiToSvgDataUrl(em, stickerBadge), 92, 92, `Emoji ${em}`);
    } else {
      onInsertText(em);
    }
  };

  return (
    <div className="no-print fixed right-4 top-16 z-[65] w-[372px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#fcf3f5] to-white px-4 py-3 dark:border-slate-800 dark:from-[#3a1a20] dark:to-slate-900">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7c1627] text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-tight text-slate-900 dark:text-white">
              Emoji &amp; Sticker Studio
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Tap to stamp big stickers or insert in text
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3.5">
        {/* Search */}
        <div className="relative mb-2.5">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search emoji (star, science, math, check…)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        {/* Mode Toggle */}
        <div className="mb-2.5 flex items-center gap-1.5">
          <div className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setInsertMode('stamp')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1 font-semibold transition ${
                insertMode === 'stamp'
                  ? 'bg-[#7c1627] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Stamp className="h-3 w-3" />
              Sticker
            </button>
            <button
              type="button"
              onClick={() => setInsertMode('text')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1 font-semibold transition ${
                insertMode === 'text'
                  ? 'bg-[#7c1627] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Type className="h-3 w-3" />
              In Text
            </button>
          </div>
          {insertMode === 'stamp' && (
            <button
              type="button"
              onClick={() => setStickerBadge((b) => !b)}
              className={`rounded-xl border px-2.5 py-1.5 text-[10px] font-bold transition ${
                stickerBadge
                  ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
              title="Add crisp white circular sticker frame"
            >
              Badge {stickerBadge ? 'ON' : 'OFF'}
            </button>
          )}
        </div>

        {/* Category Icon Tabs */}
        {!query.trim() && (
          <div className="mb-2.5 grid grid-cols-6 gap-1">
            {CATEGORY_META.map(({ id, label, Icon }) => {
              const active = cat === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCat(id)}
                  className={`flex flex-col items-center gap-0.5 rounded-xl border py-1.5 text-[10px] font-semibold transition ${
                    active
                      ? 'border-[#7c1627] bg-[#7c1627] text-white shadow-sm'
                      : 'border-slate-200/80 bg-slate-50 text-slate-600 hover:border-[#7c1627]/40 hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Recent Strip */}
        {!query.trim() && (
          <div className="mb-2 flex items-center gap-1 rounded-xl bg-slate-50 px-2 py-1 dark:bg-slate-800/60">
            <span className="mr-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Top
            </span>
            {recents.map((em, i) => (
              <button
                key={`${em}-${i}`}
                type="button"
                onClick={() => handlePick(em)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-lg transition hover:scale-125 hover:bg-white dark:hover:bg-slate-700"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {/* Crisp Emoji Grid */}
        <div className="thin-scroll grid max-h-[250px] grid-cols-6 gap-1.5 overflow-y-auto pr-0.5">
          {displayed.map((entry, i) => (
            <button
              key={`${entry.em}-${i}`}
              type="button"
              onClick={() => handlePick(entry.em)}
              className="flex h-12 items-center justify-center rounded-xl border border-slate-100 bg-slate-50/70 text-[26px] shadow-xs transition hover:scale-110 hover:border-[#7c1627]/50 hover:bg-[#fcf3f5] hover:shadow-md dark:border-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-800"
              title={entry.tags}
            >
              {entry.em}
            </button>
          ))}
          {displayed.length === 0 && (
            <div className="col-span-6 py-8 text-center text-xs text-slate-400">
              No emoji matched &ldquo;{query}&rdquo;
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
