import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2, Volume2, X } from 'lucide-react';

interface PageAudioBarProps {
  audioUrl?: string;
  onSaveAudio: (dataUrl: string | undefined) => void;
  onClose?: () => void;
}

export const PageAudioBar: React.FC<PageAudioBarProps> = ({
  audioUrl,
  onSaveAudio,
  onClose,
}) => {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone not available in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') onSaveAudio(reader.result);
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      setElapsed(0);
      timerRef.current = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    } catch {
      setError('Allow microphone permission to record a voice memo.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const fmt = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="no-print absolute bottom-2 left-1/2 z-30 flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-full border border-[#e3d7cf] bg-white/95 px-3 py-1.5 text-xs shadow-lg backdrop-blur dark:border-[#2e3646] dark:bg-[#161b24]/95">
      <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#7c1627] dark:text-[#f28496]" />
      {recording ? (
        <>
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />
          <span className="font-mono text-[11px] font-bold text-red-600">{fmt(elapsed)}</span>
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-red-700"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
            Stop
          </button>
        </>
      ) : audioUrl ? (
        <>
          <audio src={audioUrl} controls className="h-7 w-44 sm:w-56" />
          <button
            type="button"
            onClick={startRecording}
            className="rounded-full border border-slate-200 px-2 py-0.5 text-[10px] font-semibold hover:border-[#7c1627] dark:border-slate-700"
            title="Record new voice memo"
          >
            Re-record
          </button>
          <button
            type="button"
            onClick={() => onSaveAudio(undefined)}
            className="rounded-full p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            title="Delete voice memo"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </>
      ) : (
        <>
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Voice Memo
          </span>
          <button
            type="button"
            onClick={startRecording}
            className="inline-flex items-center gap-1 rounded-full bg-[#7c1627] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#61111e]"
          >
            <Mic className="h-3 w-3" />
            Record
          </button>
        </>
      )}
      {error && <span className="text-[10px] text-red-600">{error}</span>}
      {onClose && !audioUrl && !recording && (
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
};
