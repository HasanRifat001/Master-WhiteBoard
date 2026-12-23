import React, { useEffect, useRef, useState } from 'react';
import { CornerDownLeft, Delete, GripHorizontal, Keyboard, Space, X } from 'lucide-react';

interface OnScreenKeyboardProps {
  open: boolean;
  onClose: () => void;
  onFallbackInsert?: (text: string) => void;
}

const BN_VOWELS = ['অ', 'আ', 'ই', 'ঈ', 'উ', 'ঊ', 'ঋ', 'এ', 'ঐ', 'ও', 'ঔ'];
const BN_KARS = ['া', 'ি', 'ী', 'ু', 'ূ', 'ৃ', 'ে', 'ৈ', 'ো', 'ৌ', '্', 'ঁ', 'ং', 'ঃ', 'ৎ', '।', ',', '?'];
const BN_CONS_ROW1 = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ', 'ছ', 'জ', 'ঝ', 'ঞ', 'ট', 'ঠ', 'ড', 'ঢ', 'ণ'];
const BN_CONS_ROW2 = ['ত', 'থ', 'দ', 'ধ', 'ন', 'প', 'ফ', 'ব', 'ভ', 'ম', 'য', 'র', 'ল', 'শ', 'ষ'];
const BN_CONS_ROW3 = ['স', 'হ', 'ড়', 'ঢ়', 'য়', 'ক্ষ', 'জ্ঞ', 'ঞ্জ', 'ণ্ড', 'ত্ত', 'ন্ত', 'ন্দ', 'প্র', 'ত্র', 'ক্র'];
const BN_JUKTO_ROW = ['স্ত', 'শ্র', 'দ্ব', 'দ্ধ', 'ব্দ', 'ল্প', 'স্ব', '্য', '্র', 'র্', '(', ')', '-', '"', ':'];
const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯', '+', '−', '×', '÷', '='];

const EN_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '(', ')'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", '+'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', '?', '^'],
];

const MATH_ROWS = [
  ['+', '−', '×', '÷', '=', '≠', '≈', '<', '>', '≤', '≥', '±'],
  ['x', 'y', 'z', 'a', 'b', 'c', 'n', '^', '²', '³', '⁻¹', '√'],
  ['π', 'θ', 'α', 'β', 'γ', 'δ', 'λ', 'μ', 'σ', 'Δ', 'Ω', '∞'],
  ['∫', '∑', '∂', '°', '→', '⇌', '∴', '∵', '∈', '∪', '∩', '⊕'],
  ['sin(', 'cos(', 'tan(', 'log(', 'ln(', '·', "'", '(', ')', '[', ']', ','],
];

/**
 * Inserts text into the currently focused INPUT / TEXTAREA / contentEditable element
 * without losing focus (react-compatible native setter dispatch).
 */
function insertAtCursor(text: string): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;

  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
    const input = el as HTMLInputElement | HTMLTextAreaElement;
    if (input.readOnly || input.disabled) return false;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const nextVal = input.value.slice(0, start) + text + input.value.slice(end);
    const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (nativeSetter) {
      nativeSetter.call(input, nextVal);
    } else {
      input.value = nextVal;
    }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const caret = start + text.length;
    try {
      input.setSelectionRange(caret, caret);
    } catch {
      // Ignore for number/color inputs
    }
    return true;
  }

  if (el.isContentEditable) {
    document.execCommand('insertText', false, text);
    return true;
  }
  return false;
}

function backspaceAtCursor(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
    const input = el as HTMLInputElement | HTMLTextAreaElement;
    if (input.readOnly || input.disabled) return false;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    if (start === 0 && end === 0) return true;
    const delStart = start === end ? start - 1 : start;
    const nextVal = input.value.slice(0, delStart) + input.value.slice(end);
    const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (nativeSetter) nativeSetter.call(input, nextVal);
    else input.value = nextVal;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    try {
      input.setSelectionRange(delStart, delStart);
    } catch {
      // Ignore
    }
    return true;
  }
  if (el.isContentEditable) {
    document.execCommand('delete', false);
    return true;
  }
  return false;
}

export const OnScreenKeyboard: React.FC<OnScreenKeyboardProps> = ({
  open,
  onClose,
  onFallbackInsert,
}) => {
  const [tab, setTab] = useState<'bn' | 'en' | 'math'>('bn');
  const [caps, setCaps] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const press = (key: string) => {
    const ok = insertAtCursor(key);
    if (!ok && onFallbackInsert) onFallbackInsert(key);
  };

  const keepFocus = (e: React.MouseEvent | React.PointerEvent) => {
    e.preventDefault();
  };

  const keyBtnClass =
    'flex h-9 min-w-[30px] flex-1 items-center justify-center rounded-lg border border-slate-600/80 bg-slate-800 px-1 text-sm font-semibold text-white shadow-sm transition hover:border-[#c92a2a] hover:bg-slate-700 active:scale-95';

  return (
    <div
      style={
        pos
          ? { left: pos.x, top: pos.y, transform: 'none' }
          : { bottom: 78, left: '50%', transform: 'translateX(-50%)' }
      }
      onMouseDown={keepFocus}
      className="no-print fixed z-[80] w-[min(97vw,760px)] select-none rounded-2xl border border-slate-600 bg-slate-900/95 p-2.5 text-white shadow-2xl backdrop-blur"
    >
      {/* Header / Drag bar */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          const r = e.currentTarget.parentElement!.getBoundingClientRect();
          dragRef.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPos({
            x: Math.max(6, Math.min(window.innerWidth - 280, e.clientX - dragRef.current.dx)),
            y: Math.max(6, Math.min(window.innerHeight - 160, e.clientY - dragRef.current.dy)),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        className="mb-2 flex cursor-grab flex-wrap items-center justify-between gap-2 active:cursor-grabbing"
      >
        <div className="flex flex-wrap items-center gap-2">
          <GripHorizontal className="h-4 w-4 text-slate-400" />
          <Keyboard className="h-4 w-4 text-amber-300" />
          <span className="text-xs font-bold tracking-wide">
            {tab === 'bn' ? 'বাংলা কীবোর্ড' : tab === 'math' ? 'Math / Sci Keyboard' : 'On-Screen Keyboard'}
          </span>
          <div className="ml-1 flex gap-1 rounded-lg bg-slate-800 p-0.5 text-[11px]">
            {(
              [
                ['bn', 'বাংলা'],
                ['en', 'EN'],
                ['math', 'Math / Sci'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={keepFocus}
                onClick={() => setTab(id)}
                className={`rounded-md px-3 py-1 font-bold transition ${
                  tab === id ? 'bg-[#7c1627] text-white shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <span className="hidden text-[10px] text-slate-400 sm:inline">
            {tab === 'bn'
              ? 'যুক্তবর্ণ লিখতে "্" (হসন্ত) ব্যবহার করুন বা নিচের রেডি যুক্তবর্ণ চাপুন'
              : 'Tap any box on the board to type directly'}
          </span>
        </div>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={keepFocus}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition hover:bg-red-600 hover:text-white active:scale-95"
          title="Close Keyboard (Esc)"
          aria-label="Close Keyboard"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* FULL BANGLA KEYBOARD (Default) */}
      {tab === 'bn' && (
        <div className="space-y-1.5">
          {/* Row 1: স্বরবর্ণ */}
          <div className="flex gap-1">
            {BN_VOWELS.map((k) => (
              <button
                key={k}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => press(k)}
                className="flex h-9 min-w-[30px] flex-1 items-center justify-center rounded-lg border border-amber-500/40 bg-slate-800 px-1 text-[15px] font-bold text-amber-200 transition hover:border-amber-300 hover:bg-slate-700 active:scale-95"
              >
                {k}
              </button>
            ))}
          </div>

          {/* Row 2: কার ও চিহ্ন */}
          <div className="flex gap-1">
            {BN_KARS.map((k) => (
              <button
                key={k}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => press(k)}
                className={`flex h-9 min-w-[26px] flex-1 items-center justify-center rounded-lg border px-1 text-[15px] font-bold transition active:scale-95 ${
                  k === '্'
                    ? 'border-[#c92a2a] bg-[#7c1627]/80 text-white hover:bg-[#7c1627]'
                    : 'border-emerald-600/40 bg-slate-800/90 text-emerald-200 hover:border-emerald-400 hover:bg-slate-700'
                }`}
                title={k === '্' ? 'হসন্ত (যুক্তবর্ণ বানানোর জন্য)' : undefined}
              >
                {k}
              </button>
            ))}
          </div>

          {/* Row 3 & 4: ব্যঞ্জনবর্ণ */}
          <div className="flex gap-1">
            {BN_CONS_ROW1.map((k) => (
              <button key={k} type="button" onMouseDown={keepFocus} onClick={() => press(k)} className={keyBtnClass}>
                {k}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {BN_CONS_ROW2.map((k) => (
              <button key={k} type="button" onMouseDown={keepFocus} onClick={() => press(k)} className={keyBtnClass}>
                {k}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {BN_CONS_ROW3.map((k) => (
              <button
                key={k}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => press(k)}
                className={`flex h-9 min-w-[30px] flex-1 items-center justify-center rounded-lg border px-1 text-sm font-semibold transition active:scale-95 ${
                  k.length > 1
                    ? 'border-sky-500/40 bg-sky-950/70 text-sky-200 hover:border-sky-300 hover:bg-sky-900/80'
                    : 'border-slate-600/80 bg-slate-800 text-white hover:border-[#c92a2a] hover:bg-slate-700'
                }`}
              >
                {k}
              </button>
            ))}
          </div>

          {/* Row 5: যুক্তবর্ণ / ফলা ও যতিচিহ্ন */}
          <div className="flex gap-1">
            {BN_JUKTO_ROW.map((k) => (
              <button
                key={k}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => press(k)}
                className="flex h-8 min-w-[28px] flex-1 items-center justify-center rounded-lg border border-sky-500/30 bg-slate-950 px-1 text-xs font-bold text-sky-200 transition hover:border-sky-400 hover:bg-slate-800 active:scale-95"
              >
                {k}
              </button>
            ))}
          </div>

          {/* Row 6: বাংলা সংখ্যা + Space / Enter / Del */}
          <div className="flex flex-wrap gap-1">
            {BN_DIGITS.map((k) => (
              <button
                key={k}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => press(k)}
                className="flex h-9 min-w-[30px] items-center justify-center rounded-lg border border-slate-700 bg-slate-950 px-1.5 text-sm font-bold text-amber-200 hover:border-amber-400 hover:bg-slate-800 active:scale-95"
              >
                {k}
              </button>
            ))}
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => press(' ')}
              className="flex h-9 min-w-[80px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2 text-xs font-semibold hover:bg-slate-700 active:scale-95"
            >
              <Space className="h-4 w-4" /> স্পেস
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => press('\n')}
              className="flex h-9 items-center gap-1 rounded-lg border border-slate-600 bg-slate-700 px-3 text-xs font-bold hover:bg-slate-600 active:scale-95"
            >
              <CornerDownLeft className="h-3.5 w-3.5" /> Enter
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => backspaceAtCursor()}
              className="flex h-9 items-center gap-1 rounded-lg border border-red-700 bg-red-900/70 px-3 text-xs font-bold hover:bg-red-800 active:scale-95"
            >
              <Delete className="h-4 w-4" /> মুছুন
            </button>
          </div>
        </div>
      )}

      {/* ENGLISH KEYBOARD */}
      {tab === 'en' && (
        <div className="space-y-1.5">
          {EN_ROWS.map((row, ri) => (
            <div key={ri} className="flex gap-1">
              {row.map((k) => {
                const ch = caps ? k.toUpperCase() : k;
                return (
                  <button
                    key={k}
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={() => press(ch)}
                    className={keyBtnClass}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="flex gap-1.5">
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => setCaps((v) => !v)}
              className={`h-9 rounded-lg border px-3 text-xs font-bold ${
                caps ? 'border-amber-400 bg-amber-500 text-slate-950' : 'border-slate-600 bg-slate-700 text-white'
              }`}
            >
              CAPS
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => press(' ')}
              className="flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-600 bg-slate-800 text-xs font-semibold hover:bg-slate-700"
            >
              <Space className="h-4 w-4" /> Space
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => press('\n')}
              className="flex h-9 items-center gap-1 rounded-lg border border-slate-600 bg-slate-700 px-3 text-xs font-bold hover:bg-slate-600"
            >
              <CornerDownLeft className="h-3.5 w-3.5" /> Enter
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => backspaceAtCursor()}
              className="flex h-9 items-center gap-1 rounded-lg border border-red-700 bg-red-900/70 px-3 text-xs font-bold hover:bg-red-800"
            >
              <Delete className="h-4 w-4" /> Del
            </button>
          </div>
        </div>
      )}

      {/* MATH / SCIENCE KEYBOARD */}
      {tab === 'math' && (
        <div className="space-y-1.5">
          {MATH_ROWS.map((row, ri) => (
            <div key={ri} className="flex gap-1">
              {row.map((k) => (
                <button
                  key={k}
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={() => press(k)}
                  className="flex h-9 min-w-[32px] flex-1 items-center justify-center rounded-lg border border-slate-600 bg-slate-800 px-1 font-mono text-xs font-bold text-amber-100 hover:border-amber-400 hover:bg-slate-700 active:scale-95"
                >
                  {k}
                </button>
              ))}
            </div>
          ))}
          <div className="flex gap-1.5">
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => press(' ')}
              className="flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-600 bg-slate-800 text-xs font-semibold hover:bg-slate-700"
            >
              <Space className="h-4 w-4" /> Space
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => press('\n')}
              className="flex h-9 items-center gap-1 rounded-lg border border-slate-600 bg-slate-700 px-3 text-xs font-bold hover:bg-slate-600"
            >
              <CornerDownLeft className="h-3.5 w-3.5" /> Enter
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => backspaceAtCursor()}
              className="flex h-9 items-center gap-1 rounded-lg border border-red-700 bg-red-900/70 px-3 text-xs font-bold hover:bg-red-800"
            >
              <Delete className="h-4 w-4" /> Del
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
