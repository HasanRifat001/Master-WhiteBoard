import React, { useRef, useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import {
  AppSettings,
  Language,
  PALETTE,
  PageAspect,
  PaperTemplate,
} from '../types';
import { Translations } from '../i18n';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdate: (next: AppSettings) => void;
  onResetAll: () => void;
  onClose: () => void;
  t: Translations;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onUpdate,
  onResetAll,
  onClose,
  t,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const logoRef = useRef<HTMLInputElement | null>(null);
  if (!open) return null;

  const handleLogoUpload = (files: FileList | null) => {
    const f = files?.[0];
    if (!f || !f.type.startsWith('image/')) return;
    const fr = new FileReader();
    fr.onload = () => {
      onUpdate({
        ...settings,
        brand: { ...settings.brand, logoUrl: String(fr.result || '') },
      });
    };
    fr.readAsDataURL(f);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="thin-scroll max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {t.settings}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Institute Branding Section */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-700 dark:bg-slate-800/40">
            <h3 className="text-xs font-semibold text-[#7c1627] dark:text-[#f1a7b3]">
              Institute Branding (All Pages & Exports)
            </h3>
            <div className="flex items-center gap-3">
              {settings.brand.logoUrl ? (
                <img
                  src={settings.brand.logoUrl}
                  alt="Institute logo"
                  className="h-12 w-12 rounded-md border border-slate-200 bg-white object-contain p-0.5"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-md border border-dashed border-slate-300 text-[10px] text-slate-400">
                  Logo
                </div>
              )}
              <div className="flex flex-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => logoRef.current?.click()}
                  className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Logo
                </button>
                {settings.brand.logoUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate({
                        ...settings,
                        brand: { ...settings.brand, logoUrl: '' },
                      })
                    }
                    className="rounded-md border border-red-200 px-2 py-1.5 text-red-600 hover:bg-red-50"
                    title="Remove logo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <input
                ref={logoRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => handleLogoUpload(e.target.files)}
              />
            </div>

            <input
              type="text"
              value={settings.brand.name}
              onChange={(e) =>
                onUpdate({
                  ...settings,
                  brand: { ...settings.brand, name: e.target.value },
                })
              }
              placeholder="Institute / Coaching Name (e.g., Master Coaching)"
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="text"
              value={settings.brand.tagline}
              onChange={(e) =>
                onUpdate({
                  ...settings,
                  brand: { ...settings.brand, tagline: e.target.value },
                })
              }
              placeholder="Tagline / Phone / Address (optional)"
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="flex gap-4 pt-1 text-xs text-slate-600 dark:text-slate-300">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={settings.brand.showOnPages}
                  onChange={(e) =>
                    onUpdate({
                      ...settings,
                      brand: { ...settings.brand, showOnPages: e.target.checked },
                    })
                  }
                  className="accent-[#7c1627]"
                />
                Show on all pages
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={settings.brand.showInExport}
                  onChange={(e) =>
                    onUpdate({
                      ...settings,
                      brand: { ...settings.brand, showInExport: e.target.checked },
                    })
                  }
                  className="accent-[#7c1627]"
                />
                Include in PDF/PPTX/Image export
              </label>
            </div>
          </div>

          {/* Auto Page Numbers */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/40">
            <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
              <span>Show small auto page number at bottom</span>
              <input
                type="checkbox"
                checked={settings.showPageNumbers !== false}
                onChange={(e) =>
                  onUpdate({ ...settings, showPageNumbers: e.target.checked })
                }
                className="h-4 w-4 accent-[#7c1627]"
              />
            </label>
          </div>

          {/* Language */}
          <div className="flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300">{t.language}</span>
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              {(['en', 'bn'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onUpdate({ ...settings, lang })}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${
                    settings.lang === lang
                      ? 'bg-[#7c1627] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lang === 'en' ? 'English' : 'বাংলা'}
                </button>
              ))}
            </div>
          </div>

          {/* Theme */}
          <div className="flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300">{t.theme}</span>
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              {(['light', 'dark'] as const).map((theme) => (
                <button
                  key={theme}
                  type="button"
                  onClick={() => onUpdate({ ...settings, theme })}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${
                    settings.theme === theme
                      ? 'bg-[#7c1627] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {theme === 'light' ? t.light : t.dark}
                </button>
              ))}
            </div>
          </div>

          {/* Aspect Ratio */}
          <div className="flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300">{t.aspectRatio}</span>
            <select
              value={settings.aspect}
              onChange={(e) =>
                onUpdate({ ...settings, aspect: e.target.value as PageAspect })
              }
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="16:9">16:9 (Widescreen)</option>
              <option value="16:10">16:10</option>
              <option value="4:3">4:3 (Classic)</option>
              <option value="10:7">10:7 (Notebook)</option>
            </select>
          </div>

          {/* Default Paper */}
          <div className="flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300">{t.defaultPaper}</span>
            <select
              value={settings.defaultTpl}
              onChange={(e) =>
                onUpdate({ ...settings, defaultTpl: e.target.value as PaperTemplate })
              }
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="grid">Grid</option>
              <option value="fine">Fine Graph</option>
              <option value="ruled">Ruled</option>
              <option value="english4">English 4-Line</option>
              <option value="dots">Dots</option>
              <option value="stave">Music Stave</option>
              <option value="chess">Chessboard</option>
              <option value="blank">Blank</option>
            </select>
          </div>

          {/* Default Pen Color */}
          <div className="flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300">{t.defaultPen}</span>
            <div className="flex items-center gap-1.5">
              {PALETTE.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onUpdate({ ...settings, defaultColor: c })}
                  className={`h-5 w-5 rounded-full border-2 ${
                    settings.defaultColor === c
                      ? 'border-slate-900 dark:border-white'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Toggles */}
          <label className="flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300">Auto-Shape Recognition</span>
            <input
              type="checkbox"
              checked={settings.autoShape}
              onChange={(e) =>
                onUpdate({ ...settings, autoShape: e.target.checked })
              }
              className="h-4 w-4 accent-[#7c1627]"
            />
          </label>
          <label className="flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300">{t.floatingBar}</span>
            <input
              type="checkbox"
              checked={settings.floatingBar}
              onChange={(e) =>
                onUpdate({ ...settings, floatingBar: e.target.checked })
              }
              className="h-4 w-4 accent-[#7c1627]"
            />
          </label>

          {/* Reset */}
          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">
                All pages, branding, and ink stay saved locally in this browser.
              </span>
              <button
                type="button"
                onClick={() => {
                  if (confirmReset) {
                    onResetAll();
                    setConfirmReset(false);
                    onClose();
                  } else {
                    setConfirmReset(true);
                    setTimeout(() => setConfirmReset(false), 3500);
                  }
                }}
                className="shrink-0 rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                {confirmReset ? t.deleteConfirm : t.resetData}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
