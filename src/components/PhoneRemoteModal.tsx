import React, { useEffect, useRef, useState } from 'react';
import {
  buildScannableQr,
  copyLinkReliable,
  getPublicShareOrigin,
  isDevPreviewOrigin,
} from '../lib/shareUrl';
import { Check, Copy, Minimize2, RefreshCw, Smartphone, Wifi, X } from 'lucide-react';

export interface RemoteBoardCommand {
  type: 'nav' | 'tool' | 'color' | 'size' | 'action' | 'subject' | 'toggle';
  dir?: 'prev' | 'next' | 'new';
  tool?: string;
  eraserMode?: 'stroke' | 'pixel' | 'area';
  color?: string;
  size?: number;
  action?: string;
  subject?: 'Physics' | 'Chemistry' | 'Math' | 'English' | 'ICT';
  toggle?: string;
}

interface PhoneRemoteModalProps {
  open: boolean;
  onClose: () => void;
  onMinimize: () => void;
  onFallbackInsert: (text: string) => void;
  onFallbackReplace?: (delCount: number, text: string) => void;
  onLaser?: (state: { active: boolean; x: number; y: number }) => void;
  onNavigatePage?: (dir: 'prev' | 'next') => void;
  onCommand?: (cmd: RemoteBoardCommand) => void;
  active: boolean;
  onActiveChange: (active: boolean) => void;
}

function replaceAtActiveCursor(delCount: number, insertText: string): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
    const input = el as HTMLInputElement | HTMLTextAreaElement;
    if (input.readOnly || input.disabled) return false;
    const end = input.selectionEnd ?? input.value.length;
    const selStart = input.selectionStart ?? end;
    const start = selStart === end ? Math.max(0, end - delCount) : Math.max(0, selStart);
    const nextVal = input.value.slice(0, start) + insertText + input.value.slice(end);
    const proto =
      input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (nativeSetter) nativeSetter.call(input, nextVal);
    else input.value = nextVal;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const caret = start + insertText.length;
    try {
      input.setSelectionRange(caret, caret);
    } catch {
      // Ignore for number/color inputs
    }
    return true;
  }
  if (el.isContentEditable) {
    for (let i = 0; i < delCount; i++) {
      document.execCommand('delete', false);
    }
    if (insertText) document.execCommand('insertText', false, insertText);
    return true;
  }
  return false;
}

export const PhoneRemoteModal: React.FC<PhoneRemoteModalProps> = ({
  open,
  onClose,
  onMinimize,
  onFallbackInsert,
  onFallbackReplace,
  onLaser,
  onNavigatePage,
  onCommand,
  active,
  onActiveChange,
}) => {
  const [code, setCode] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [connectedPhones, setConnectedPhones] = useState(0);
  const [liveMirror, setLiveMirror] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const fallbackInsertRef = useRef(onFallbackInsert);
  fallbackInsertRef.current = onFallbackInsert;
  const fallbackReplaceRef = useRef(onFallbackReplace);
  fallbackReplaceRef.current = onFallbackReplace;
  const laserRef = useRef(onLaser);
  laserRef.current = onLaser;
  const navRef = useRef(onNavigatePage);
  navRef.current = onNavigatePage;
  const commandRef = useRef(onCommand);
  commandRef.current = onCommand;

  const createSession = async () => {
    setError('');
    setConnectedPhones(0);
    setLiveMirror('');
    try {
      const r = await fetch('/api/remote/session', { method: 'POST' });
      const data = (await r.json()) as { code?: string };
      if (!data.code) throw new Error('No room code');
      setCode(data.code);
      onActiveChange(true);
      const url = `${getPublicShareOrigin()}/?remote=${data.code}`;
      const qr = await buildScannableQr(url, 260);
      setQrUrl(qr);
    } catch {
      setError('Could not start phone pairing room. Check server connection.');
    }
  };

  useEffect(() => {
    if (open && !code) {
      createSession();
    }
  }, [open, code]);

  // Keep SSE alive even when minimized as long as paired room exists & active
  useEffect(() => {
    if (!code || !active) return;
    const es = new EventSource(`/api/remote/${encodeURIComponent(code)}/stream`);
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as {
          type: 'ready' | 'phone_connected' | 'insert' | 'key' | 'replace' | 'laser' | 'nav' | 'tool' | 'color' | 'size' | 'action' | 'subject' | 'toggle';
          connectedPhones?: number;
          text?: string;
          delCount?: number;
          key?: 'enter' | 'backspace' | 'space';
          active?: boolean;
          x?: number;
          y?: number;
          dir?: 'prev' | 'next' | 'new';
          tool?: string;
          eraserMode?: 'stroke' | 'pixel' | 'area';
          color?: string;
          size?: number;
          action?: string;
          subject?: 'Physics' | 'Chemistry' | 'Math' | 'English' | 'ICT';
          toggle?: string;
        };
        if (typeof msg.connectedPhones === 'number') {
          setConnectedPhones(msg.connectedPhones);
        }
        if (msg.type === 'laser' && laserRef.current) {
          laserRef.current({
            active: Boolean(msg.active),
            x: typeof msg.x === 'number' ? msg.x : 0.5,
            y: typeof msg.y === 'number' ? msg.y : 0.5,
          });
        } else if (msg.type === 'nav') {
          if ((msg.dir === 'prev' || msg.dir === 'next') && navRef.current) {
            navRef.current(msg.dir);
          } else if (msg.dir === 'new' && commandRef.current) {
            commandRef.current({ type: 'nav', dir: 'new' });
          }
        } else if (
          (msg.type === 'tool' ||
            msg.type === 'color' ||
            msg.type === 'size' ||
            msg.type === 'action' ||
            msg.type === 'subject' ||
            msg.type === 'toggle') &&
          commandRef.current
        ) {
          commandRef.current(msg as RemoteBoardCommand);
        } else if (msg.type === 'replace') {
          const delCount = msg.delCount || 0;
          const insertText = msg.text || '';
          const ok = replaceAtActiveCursor(delCount, insertText);
          if (!ok) {
            if (fallbackReplaceRef.current) fallbackReplaceRef.current(delCount, insertText);
            else if (insertText) fallbackInsertRef.current(insertText);
          }
          setLiveMirror((prev) => prev.slice(0, Math.max(0, prev.length - delCount)) + insertText);
        } else if (msg.type === 'insert' && msg.text) {
          const ok = replaceAtActiveCursor(0, msg.text);
          if (!ok) fallbackInsertRef.current(msg.text);
          setLiveMirror((prev) => prev + msg.text!);
        } else if (msg.type === 'key') {
          if (msg.key === 'enter') {
            if (!replaceAtActiveCursor(0, '\n')) fallbackInsertRef.current('\n');
            setLiveMirror((prev) => prev + '\n');
          } else if (msg.key === 'space') {
            if (!replaceAtActiveCursor(0, ' ')) fallbackInsertRef.current(' ');
            setLiveMirror((prev) => prev + ' ');
          } else if (msg.key === 'backspace') {
            const ok = replaceAtActiveCursor(1, '');
            if (!ok && fallbackReplaceRef.current) fallbackReplaceRef.current(1, '');
            setLiveMirror((prev) => prev.slice(0, -1));
          }
        }
      } catch {
        // ignore invalid event
      }
    };
    return () => es.close();
  }, [code, active]);

  if (!open) return null;

  const pairLink = code ? `${getPublicShareOrigin()}/?remote=${code}` : '';

  const copyLink = async () => {
    if (!pairLink) return;
    const ok = await copyLinkReliable(pairLink);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="no-print fixed inset-3 z-[70] m-auto flex max-h-[90vh] max-w-[440px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Phone QR Keyboard &amp; ICT Code
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onMinimize}
            className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Minimize and keep phone connected"
          >
            <Minimize2 className="h-3 w-3" />
            Keep Live
          </button>
          <button
            type="button"
            onClick={() => {
              onActiveChange(false);
              setCode('');
              setQrUrl('');
              setConnectedPhones(0);
              setLiveMirror('');
              onClose();
            }}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Disconnect & Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
        {qrUrl ? (
          <img
            src={qrUrl}
            alt="Scan to open phone keyboard"
            className="h-48 w-48 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm"
          />
        ) : (
          <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-400">
            Generating QR…
          </div>
        )}
        {isDevPreviewOrigin() && (
          <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-center text-[10.5px] leading-snug text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-800">
            iPhone / Phone tip: Tap <b>Share</b> in AI Studio once so this QR link opens publicly in Safari without Google login.
          </p>
        )}
        <div className="mt-2.5 flex items-center gap-2">
          <span className="font-mono text-sm font-extrabold tracking-widest text-[#7c1627] dark:text-[#f1a7b3]">
            {code || '------'}
          </span>
          <span
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              connectedPhones > 0
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Wifi className="h-3 w-3" />
            {connectedPhones > 0 ? `${connectedPhones} Connected` : 'Waiting for scan'}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-1.5">
        <input
          type="text"
          readOnly
          value={pairLink}
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[10px] text-slate-600 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
        />
        <button
          type="button"
          onClick={copyLink}
          className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          onClick={createSession}
          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          title="New Pairing Code"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
        No phone app needed — scan QR to open in browser. Supports live <strong>বাংলা (Avro/Ridmik/Gboard)</strong>, English, Voice &amp; ICT Code! Tap <strong>Keep Live</strong> to write straight into any box or whiteboard note.
      </p>

      {liveMirror && (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Live Text From Phone
          </div>
          <pre className="thin-scroll max-h-24 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-800 dark:text-slate-100">
            {liveMirror}
          </pre>
        </div>
      )}
    </div>
  );
};
