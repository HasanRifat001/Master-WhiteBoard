import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Sparkles, Square, Trash2, Video, Volume2, X } from 'lucide-react';

interface VoiceStudioProps {
  noteText: string;
  pageAudioUrl?: string;
  onInsertText: (text: string) => void;
  onSaveAudio: (url: string | undefined) => void;
  onClose: () => void;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex?: number; results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export const VoiceStudio: React.FC<VoiceStudioProps> = ({
  noteText,
  pageAudioUrl,
  onInsertText,
  onSaveAudio,
  onClose,
}) => {
  const [speechLang, setSpeechLang] = useState<'bn-BD' | 'en-US'>('bn-BD');
  const [listening, setListening] = useState(false);
  const [aiRecording, setAiRecording] = useState(false);
  const [aiTranscribing, setAiTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(0.95);
  const [recordingMemo, setRecordingMemo] = useState(false);
  const [recordingScreen, setRecordingScreen] = useState(false);
  const [status, setStatus] = useState('');

  const [autoInsert, setAutoInsert] = useState(false);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const aiRecRef = useRef<MediaRecorder | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const screenRecRef = useRef<MediaRecorder | null>(null);
  const autoInsertRef = useRef(autoInsert);
  autoInsertRef.current = autoInsert;

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  useEffect(() => {
    return () => {
      try { recRef.current?.abort?.(); } catch { /* ignore */ }
      try { recRef.current?.stop(); } catch { /* ignore */ }
      try { aiRecRef.current?.stop(); } catch { /* ignore */ }
      try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
      try { mediaRecRef.current?.stop(); } catch { /* ignore */ }
      try { screenRecRef.current?.stop(); } catch { /* ignore */ }
    };
  }, []);

  const toggleAiDictation = async () => {
    if (aiRecording) {
      aiRecRef.current?.stop();
      setAiRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatus('Microphone recording is not supported here. Try opening in Chrome/Edge.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
      const mr = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const mimeType = mr.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 200) {
          setStatus('Recording was too short. Hold and speak a sentence, then tap Stop.');
          return;
        }
        setAiTranscribing(true);
        setStatus('Converting your voice to text with AI…');
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(String(fr.result || ''));
            fr.onerror = () => reject(new Error('Could not read audio'));
            fr.readAsDataURL(blob);
          });
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          const resp = await fetch('/api/ai-transcribe-audio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType,
              lang: speechLang.startsWith('bn') ? 'bn' : 'en',
            }),
          });
          const data = (await resp.json()) as { text?: string; error?: string };
          if (!resp.ok || !data.text) {
            setStatus(data.error || 'Could not transcribe audio. Try again clearly.');
            return;
          }
          if (autoInsertRef.current) {
            onInsertText(data.text.trim() + ' ');
            setStatus('Voice inserted into your board! ✓');
          } else {
            setTranscript((prev) => (prev ? `${prev} ${data.text}` : data.text || '').trim());
            setStatus('Transcribed! Click "Insert Transcript" below.');
          }
        } catch {
          setStatus('Network error during AI transcription.');
        } finally {
          setAiTranscribing(false);
        }
      };
      aiRecRef.current = mr;
      mr.start();
      setAiRecording(true);
      setStatus(
        speechLang === 'bn-BD'
          ? 'রেকর্ড হচ্ছে… কথা বলে শেষ হলে Stop চাপুন।'
          : 'Recording… speak clearly, then tap Stop to transcribe.'
      );
    } catch {
      setStatus(
        isInIframe
          ? 'Mic is blocked inside the preview iframe. Open the Shared App Link in Chrome/Edge to use Voice.'
          : 'Microphone permission blocked — allow mic access in browser settings.'
      );
    }
  };

  const toggleDictation = () => {
    const SR =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;
    if (!SR) {
      setStatus('Live SpeechRecognition is unavailable here — use "AI Voice" button instead!');
      return;
    }
    if (listening) {
      try { recRef.current?.stop(); } catch { /* ignore */ }
      setListening(false);
      return;
    }
    const r = new SR();
    r.lang = speechLang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (ev) => {
      let fullFinal = '';
      let interim = '';
      let newlyFinal = '';
      const startIdx = ev.resultIndex ?? 0;
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        const seg = res[0]?.transcript || '';
        if (res.isFinal) {
          fullFinal += seg + ' ';
          if (i >= startIdx) newlyFinal += seg + ' ';
        } else {
          interim += seg;
        }
      }
      if (autoInsertRef.current && newlyFinal.trim()) {
        onInsertText(newlyFinal.trim() + ' ');
        setTranscript(interim.trim());
      } else {
        setTranscript((fullFinal + interim).trim());
      }
    };
    r.onerror = (ev) => {
      setListening(false);
      const code = ev?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setStatus(
          isInIframe
            ? 'Mic blocked inside preview iframe — open the app in Chrome/Edge or try AI Voice.'
            : 'Microphone permission blocked — allow mic in browser address bar.'
        );
      } else if (code === 'no-speech') {
        setStatus('No speech detected. Try again or use "AI Voice" button.');
      } else if (code === 'network') {
        setStatus('Live mic needs Chrome internet. Try the "AI Voice" button right beside it!');
      } else if (code === 'audio-capture') {
        setStatus('No microphone device found.');
      } else {
        setStatus(`Live mic stopped (${code || 'error'}). Try the "AI Voice" button!`);
      }
    };
    r.onend = () => setListening(false);
    recRef.current = r;
    setStatus(speechLang === 'bn-BD' ? 'শুনছি… বাংলায় বলুন।' : 'Listening… speak now.');
    try {
      r.start();
      setListening(true);
    } catch {
      setListening(false);
      setStatus('Could not start live mic — try the "AI Voice" button instead.');
    }
  };

  const toggleReadAloud = () => {
    if (!('speechSynthesis' in window)) {
      setStatus('Read aloud is not supported in this browser.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const txt = noteText.trim() || transcript.trim();
    if (!txt) {
      setStatus('Nothing to read yet. Type or dictate text first.');
      return;
    }
    const utt = new SpeechSynthesisUtterance(txt);
    utt.lang = speechLang;
    utt.rate = rate;
    const voices = window.speechSynthesis.getVoices?.() || [];
    const prefix = speechLang.split('-')[0].toLowerCase();
    const matched =
      voices.find((v) => v.lang.toLowerCase() === speechLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (matched) utt.voice = matched;
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => {
      setSpeaking(false);
      setStatus('Could not play voice output. Check device sound or installed voices.');
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utt);
    setSpeaking(true);
    setStatus(matched ? `Reading (${matched.name})…` : `Reading (${speechLang})…`);
  };

  const toggleMemoRecord = async () => {
    if (recordingMemo) {
      mediaRecRef.current?.stop();
      setRecordingMemo(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const fr = new FileReader();
        fr.onload = () => onSaveAudio(String(fr.result || ''));
        fr.readAsDataURL(blob);
      };
      mediaRecRef.current = mr;
      mr.start();
      setRecordingMemo(true);
      setStatus('Recording voice memo for this page…');
    } catch {
      setStatus(
        isInIframe
          ? 'Mic blocked inside preview iframe — open the Shared App Link in Chrome/Edge.'
          : 'Could not access microphone.'
      );
    }
  };

  const toggleScreenRecord = async () => {
    if (recordingScreen) {
      screenRecRef.current?.stop();
      setRecordingScreen(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `lesson-recording-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus('Video recording downloaded.');
      };
      screenRecRef.current = mr;
      mr.start();
      setRecordingScreen(true);
      setStatus('Recording screen… click Stop to save WebM.');
    } catch {
      setStatus(
        isInIframe
          ? 'Screen recording is blocked inside preview iframe. Open the Shared Link in a new tab!'
          : 'Screen recording cancelled or blocked.'
      );
    }
  };

  return (
    <div className="no-print fixed right-4 top-20 z-50 w-[356px] max-w-[calc(100vw-28px)] rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Voice &amp; Recording Studio
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Language selector */}
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="text-slate-600 dark:text-slate-300">Voice Language</span>
        <div className="flex rounded-md border border-slate-200 p-0.5 dark:border-slate-700">
          {(
            [
              ['bn-BD', 'বাংলা'],
              ['en-US', 'English'],
            ] as const
          ).map(([code, lbl]) => (
            <button
              key={code}
              type="button"
              onClick={() => setSpeechLang(code)}
              className={`rounded px-2.5 py-1 font-medium ${
                speechLang === code ? 'bg-[#7c1627] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Speech to Text */}
      <div className="mb-3 space-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">Dictate to Note</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={aiRecording || aiTranscribing}
            onClick={toggleDictation}
            className={`flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
              listening ? 'bg-red-600' : 'bg-[#7c1627] hover:bg-[#61111e]'
            }`}
          >
            {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {listening ? 'Stop Live' : 'Live Mic'}
          </button>
          <button
            type="button"
            disabled={listening || aiTranscribing}
            onClick={() => void toggleAiDictation()}
            className={`flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
              aiRecording ? 'bg-red-600' : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {aiTranscribing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : aiRecording ? (
              <Square className="h-3 w-3" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {aiTranscribing ? 'Working…' : aiRecording ? 'Stop & AI' : 'AI Voice'}
          </button>
        </div>
        <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={autoInsert}
            onChange={(e) => setAutoInsert(e.target.checked)}
            className="accent-[#7c1627]"
          />
          Auto-insert straight onto active note
        </label>
        {transcript && (
          <>
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={2}
              className="w-full rounded border border-slate-200 bg-slate-50 p-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                onInsertText(transcript + ' ');
                setTranscript('');
              }}
              className="w-full rounded bg-slate-900 py-1 text-xs font-medium text-white dark:bg-white dark:text-slate-900"
            >
              Insert Transcript into Page
            </button>
          </>
        )}
      </div>

      {/* Read Aloud */}
      <div className="mb-3 space-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">Read Note Aloud</span>
          <button
            type="button"
            onClick={toggleReadAloud}
            className="flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
          >
            {speaking ? <Square className="h-3 w-3" /> : <Volume2 className="h-3.5 w-3.5" />}
            {speaking ? 'Stop' : 'Listen'}
          </button>
        </div>
        <label className="block text-[11px] text-slate-500 dark:text-slate-400">
          Speed: <span className="tabular-nums font-mono">{rate.toFixed(1)}×</span>
          <input
            type="range"
            min={0.6}
            max={1.6}
            step={0.1}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="w-full accent-[#7c1627]"
          />
        </label>
      </div>

      {/* Voice Memo + Screen Recording */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={toggleMemoRecord}
          className={`flex w-full items-center justify-center gap-1.5 rounded-md border py-2 text-xs font-medium ${
            recordingMemo
              ? 'border-red-600 bg-red-600 text-white'
              : 'border-slate-200 text-slate-800 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-100'
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          {recordingMemo ? 'Stop & Save Voice Memo' : 'Record Page Voice Memo'}
        </button>

        {pageAudioUrl && (
          <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700 dark:bg-slate-800">
            <audio src={pageAudioUrl} controls className="h-8 flex-1" />
            <button
              type="button"
              onClick={() => onSaveAudio(undefined)}
              className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              title="Delete voice memo"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={toggleScreenRecord}
          className={`flex w-full items-center justify-center gap-1.5 rounded-md border py-2 text-xs font-medium ${
            recordingScreen
              ? 'border-red-600 bg-red-600 text-white'
              : 'border-slate-200 text-slate-800 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-100'
          }`}
        >
          <Video className="h-3.5 w-3.5" />
          {recordingScreen ? 'Stop Screen Recording' : 'Record Class Screen (WebM)'}
        </button>
      </div>

      {status && <p className="mt-2 text-[11px] font-medium text-[#7c1627] dark:text-[#f1a7b3]">{status}</p>}
    </div>
  );
};
