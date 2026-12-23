import React, { useEffect, useRef, useState } from 'react';
import {
  buildScannableQr,
  copyLinkReliable,
  downloadDataUrl,
  getCustomPublicOrigin,
  getPublicShareOrigin,
  isDevPreviewOrigin,
  setCustomPublicOrigin,
} from '../lib/shareUrl';
import {
  AlertTriangle,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  MessageCircle,
  QrCode,
  RotateCcw,
  Share2,
  Smartphone,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onOpenBackup?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ onOpenBackup }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyNote, setCopyNote] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [customDraft, setCustomDraft] = useState('');
  const [customSaved, setCustomSaved] = useState('');
  const [customMsg, setCustomMsg] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const isDevPreview = isDevPreviewOrigin();

  useEffect(() => {
    if (!showGuide) return;
    const saved = getCustomPublicOrigin();
    setCustomSaved(saved);
    setCustomDraft(saved);
    setCustomMsg('');
  }, [showGuide]);

  const shareUrl = customSaved || getPublicShareOrigin();

  useEffect(() => {
    if (!showGuide || !shareUrl) return;
    let cancelled = false;
    buildScannableQr(shareUrl, 280)
      .then((u) => {
        if (!cancelled) setQrDataUrl(u);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [showGuide, shareUrl]);

  const copyUrl = async () => {
    const ok = await copyLinkReliable(shareUrl);
    if (ok) {
      setCopied(true);
      setCopyNote('');
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      inputRef.current?.focus();
      inputRef.current?.select();
      setCopyNote('Link selected — press Ctrl+C / Copy to copy it.');
    }
  };

  const shareLink = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Master Whiteboard',
          text: 'Open or install Master Whiteboard on your phone or PC:',
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or blocked in iframe -> fall back to copy
      }
    }
    await copyUrl();
  };

  const handleSaveCustomOrigin = () => {
    const cleaned = setCustomPublicOrigin(customDraft);
    if (customDraft.trim() && !cleaned) {
      setCustomMsg('সঠিক https:// লিংক দিন (যেমন: https://your-app.run.app)।');
      return;
    }
    setCustomSaved(cleaned);
    setCustomDraft(cleaned);
    setCustomMsg(
      cleaned
        ? 'Public URL সেভ হয়েছে! Get App ও সব MCQ QR এখন এই লিংক ব্যবহার করবে।'
        : 'Custom URL মুছে ফেলা হয়েছে।'
    );
  };

  const waShareHref = `https://wa.me/?text=${encodeURIComponent(
    `Master Whiteboard App Link (Open in Chrome/Safari to install): ${shareUrl}`
  )}`;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable && !isInstalled) {
            install();
          } else {
            setShowGuide(true);
          }
        }}
        title={isInstallable && !isInstalled ? 'Install Master Whiteboard app now' : 'Download / install on PC, Android, or iPhone'}
        className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition ${
          isInstallable && !isInstalled
            ? 'border-[#7c1627] bg-[#7c1627] text-white hover:bg-[#61111e]'
            : 'border-[#7c1627]/35 bg-[#fcf3f5] text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:border-[#f1a7b3]/30 dark:bg-[#3a1a20] dark:text-[#f1c4cb] dark:hover:bg-[#7c1627]'
        }`}
      >
        {isInstallable && !isInstalled ? (
          <Download className="h-3.5 w-3.5" />
        ) : (
          <QrCode className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">
          {isInstallable && !isInstalled ? 'Install App' : isInstalled ? 'Other Device' : 'Get App'}
        </span>
      </button>

      {showGuide && (
        <div className="no-print fixed inset-0 z-[85] flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]">
          <div className="thin-scroll max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  App Download, Share ও Play Store গাইড
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Windows · Mac · Android · iPhone/iPad (QR স্ক্যান করুন বা লিংক শেয়ার করুন)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isDevPreview && !customSaved && (
              <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950 dark:border-amber-700/80 dark:bg-amber-950/45 dark:text-amber-100">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <strong>কেন ফোনে লিংক/QR খুলছে না?</strong><br />
                  আপনি এখন AI Studio <strong>Preview</strong> মোডে আছেন—<strong>Publish</strong> না করলে <code>ais-pre-</code> লিংক অন্য ফোনে খুলতে Google লগইন চায় বা ব্লক হয়। চ্যাটের <strong>Publish</strong> বাটনে চাপ দিয়ে স্থায়ী লিংক নিন এবং নিচে বসিয়ে দিন!
                </div>
              </div>
            )}

            <div className="mb-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] leading-relaxed text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <strong>AI ফিচার অন্য ডিভাইসেও অটো চলবে!</strong><br />
                OCR, Math Solver, Image/PDF MCQ ও Voice Transcribe সব সার্ভার থেকে চলে—কোনো API Key সেট করতে হবে না।
              </div>
            </div>

            {/* QR + Shared URL Row */}
            <div className="mb-3 flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row dark:border-slate-700 dark:bg-slate-950">
              <div className="flex shrink-0 flex-col items-center gap-1.5">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Scan to open on another device"
                    className="h-32 w-32 rounded-lg border border-slate-200 bg-white p-1 shadow-xs"
                  />
                ) : (
                  <div className="flex h-32 w-32 items-center justify-center rounded-lg bg-slate-200 text-[10px] text-slate-500 dark:bg-slate-800">
                    QR…
                  </div>
                )}
                {qrDataUrl && (
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(qrDataUrl, 'master-whiteboard-app-qr.png')}
                    className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-3 w-3" />
                    Save QR PNG
                  </button>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {customSaved ? 'Published Public Link (সক্রিয় ✓)' : 'অন্য ফোন/ট্যাবে QR স্ক্যান বা লিংক শেয়ার করুন'}
                </div>
                <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900">
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <input
                    ref={inputRef}
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.target.select()}
                    aria-label="Shareable app URL"
                    className="min-w-0 flex-1 bg-transparent font-mono text-[10px] text-slate-700 outline-none dark:text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => void copyUrl()}
                    className="flex shrink-0 items-center gap-1 rounded-md bg-[#7c1627] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#61111e]"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Test Open
                  </a>
                  <button
                    type="button"
                    onClick={() => void shareLink()}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                  <a
                    href={waShareHref}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                </div>
                {copyNote && (
                  <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">{copyNote}</p>
                )}
                {(isInIframe || isDevPreview) && (
                  <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                    টিপস: সরাসরি <strong>Test Open</strong> করে Chrome/Edge-এর নতুন ট্যাবে খুললেই <strong>Install</strong> আইকন আসবে।
                  </p>
                )}
              </div>
            </div>

            {/* Optional Published URL override */}
            <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-950/60">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                <Globe className="h-3.5 w-3.5 text-[#7c1627] dark:text-[#f1a7b3]" />
                Published Public URL সেট করুন (একবার দিলেই সব QR কাজ করবে)
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="url"
                  value={customDraft}
                  onChange={(e) => setCustomDraft(e.target.value)}
                  placeholder="https://your-published-app.run.app"
                  className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomOrigin}
                  className="rounded-lg bg-[#7c1627] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#61111e]"
                >
                  Save
                </button>
                {customSaved && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomPublicOrigin('');
                      setCustomSaved('');
                      setCustomDraft('');
                      setCustomMsg('Default লিংকে ফিরে গেছে।');
                    }}
                    className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    title="Reset to default URL"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {customMsg && (
                <p className="mt-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {customMsg}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 text-xs text-slate-700 sm:grid-cols-2 dark:text-slate-200">
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                  <Laptop className="h-4 w-4" /> Windows / Mac PC
                </div>
                <ol className="list-decimal space-y-1 pl-4 text-[11px] leading-relaxed">
                  <li>লিংকটি Chrome বা Edge-এ খুলুন।</li>
                  <li>Address Bar-এর ডানে <strong>Install</strong> আইকনে চাপুন।</li>
                  <li>অথবা <strong>⋮ → Save and share → Install Master Whiteboard</strong>।</li>
                </ol>
              </div>

              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                  <Smartphone className="h-4 w-4" /> {isIOS ? 'iPhone / iPad' : 'Android / iPhone'}
                </div>
                <p className="text-[11px] leading-relaxed">
                  <strong>Android (Chrome):</strong> মেনু (<strong>⋮</strong>) → <strong>Install app / Add to Home screen</strong>.<br />
                  <strong>iPhone (Safari):</strong> <strong>Share</strong> → <strong>Add to Home Screen</strong>.
                </p>
              </div>
            </div>

            {/* Play Store / App Listing Info */}
            <div className="mt-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-[11px] leading-relaxed text-indigo-950 dark:border-indigo-800/60 dark:bg-indigo-950/35 dark:text-indigo-200">
              <div className="mb-1 flex items-center gap-1.5 font-bold text-indigo-800 dark:text-indigo-300">
                <Store className="h-4 w-4" /> App Store / Play Store ও Google Search-এ List করার নিয়ম
              </div>
              <ol className="list-decimal space-y-1 pl-4">
                <li><strong>Public Hosting:</strong> GitHub → Render/Railway/Cloud Run (Node 22+) বা AI Studio <strong>Publish</strong> থেকে স্থায়ী HTTPS লিংক নিন।</li>
                <li><strong>Google Play Store (.aab):</strong> <strong>pwabuilder.com</strong>-এ আপনার HTTPS লিংক দিয়ে Android প্যাকেজ ডাউনলোড করুন → Google Play Console ($25 এককালীন ফি)-এ আপলোড করুন।</li>
                <li><strong>Microsoft Store (PC):</strong> একই PWABuilder থেকে Windows প্যাকেজ নিয়ে Microsoft Partner Center ($19) দিয়ে পাবলিশ করতে পারবেন।</li>
                <li><strong>Google Search Listing:</strong> SEO, OpenGraph, JSON-LD, <code>robots.txt</code> ও <code>sitemap.xml</code> রেডি আছে — <strong>Google Search Console</strong>-এ আপনার ডোমেইন ভেরিফাই করে দিন।</li>
              </ol>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              {onOpenBackup && (
                <button
                  type="button"
                  onClick={() => {
                    setShowGuide(false);
                    onOpenBackup();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#7c1627]/40 bg-[#fcf3f5] px-3 py-2 text-xs font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                >
                  <Database className="h-3.5 w-3.5" />
                  Transfer Notes (Backup)
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex-1 rounded-xl bg-[#7c1627] px-3 py-2 text-xs font-bold text-white hover:bg-[#61111e]"
              >
                বুঝেছি (Got it)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
