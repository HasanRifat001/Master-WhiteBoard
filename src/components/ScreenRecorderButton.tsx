import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Square, Video } from 'lucide-react';

interface ScreenRecorderButtonProps {
  onNotify: (msg: string) => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ScreenRecorderButton: React.FC<ScreenRecorderButtonProps> = ({ onNotify }) => {
  const [recording, setRecording] = useState(false);
  const [withMic, setWithMic] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  const cleanup = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamsRef.current.forEach((st) => st.getTracks().forEach((t) => t.stop()));
    streamsRef.current = [];
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    recorderRef.current = null;
    setRecording(false);
    setElapsed(0);
  };

  useEffect(() => cleanup, []);

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      cleanup();
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      onNotify('Screen recording is not supported on this browser. Use Chrome/Edge on PC.');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      const activeStreams: MediaStream[] = [displayStream];
      const tracks: MediaStreamTrack[] = [...displayStream.getVideoTracks()];

      const audioTracks: MediaStreamTrack[] = [...displayStream.getAudioTracks()];
      if (withMic && navigator.mediaDevices.getUserMedia) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          activeStreams.push(micStream);
          audioTracks.push(...micStream.getAudioTracks());
        } catch {
          onNotify('Microphone unavailable — recording screen without mic.');
        }
      }

      if (audioTracks.length === 1) {
        tracks.push(audioTracks[0]);
      } else if (audioTracks.length > 1) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const dest = ctx.createMediaStreamDestination();
        audioTracks.forEach((t) => {
          const src = ctx.createMediaStreamSource(new MediaStream([t]));
          src.connect(dest);
        });
        tracks.push(...dest.stream.getAudioTracks());
      }

      streamsRef.current = activeStreams;
      chunksRef.current = [];
      const mixed = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const recorder = mimeType ? new MediaRecorder(mixed, { mimeType }) : new MediaRecorder(mixed);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
          a.href = url;
          a.download = `master-class-${stamp}.webm`;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
          onNotify('Class video saved (.webm)! Check your Downloads folder.');
        }
        chunksRef.current = [];
        cleanup();
      };

      // Stop cleanly if user clicks browser's native "Stop sharing" button
      const vTrack = displayStream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.onended = () => stopRecording();
      }

      recorder.start(1000);
      setRecording(true);
      setElapsed(0);
      timerRef.current = window.setInterval(() => {
        setElapsed((e) => e + 1);
      }, 1000);
      onNotify('Recording started! Click Stop anytime to download your class video.');
    } catch {
      cleanup();
      onNotify('Recording cancelled or blocked by browser.');
    }
  };

  if (recording) {
    return (
      <button
        type="button"
        onClick={stopRecording}
        title="Stop recording & download class video (.webm)"
        className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-red-600 px-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-red-700"
      >
        <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
        <Square className="h-3 w-3 fill-white" />
        <span className="font-mono tabular-nums">{fmtTime(elapsed)}</span>
      </button>
    );
  }

  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        onClick={startRecording}
        title="Record class lecture video (.webm)"
        className="flex h-8 items-center gap-1 whitespace-nowrap rounded-l-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-200"
      >
        <Video className="h-3.5 w-3.5" />
        <span className="hidden 2xl:inline">Record</span>
      </button>
      <button
        type="button"
        onClick={() => setWithMic((v) => !v)}
        title={withMic ? 'Mic ON for recording (click to mute)' : 'Mic OFF for recording (click to enable)'}
        className={`flex h-8 items-center rounded-r-lg border border-l-0 px-1.5 transition ${
          withMic
            ? 'border-slate-200 bg-emerald-50 text-emerald-700 dark:border-slate-700 dark:bg-emerald-950/40 dark:text-emerald-300'
            : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800'
        }`}
      >
        {withMic ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
      </button>
    </div>
  );
};
