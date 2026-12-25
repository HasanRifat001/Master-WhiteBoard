import QRCode from 'qrcode';

const CUSTOM_PUBLIC_ORIGIN_KEY = 'mw_custom_public_origin';
export const DEFAULT_PUBLISHED_ORIGIN = 'https://master-whiteboard-1.onrender.com';

function sanitizeOriginInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    return u.origin;
  } catch {
    return '';
  }
}

export function getCustomPublicOrigin(): string {
  if (typeof window === 'undefined') return '';
  try {
    return sanitizeOriginInput(localStorage.getItem(CUSTOM_PUBLIC_ORIGIN_KEY) || '');
  } catch {
    return '';
  }
}

export function setCustomPublicOrigin(raw: string): string {
  const clean = sanitizeOriginInput(raw);
  try {
    if (clean) {
      localStorage.setItem(CUSTOM_PUBLIC_ORIGIN_KEY, clean);
    } else {
      localStorage.removeItem(CUSTOM_PUBLIC_ORIGIN_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function getPreviewOrigin(): string {
  if (typeof window === 'undefined') return '';
  return window.location.origin;
}

/**
 * Returns the public shareable origin for QR codes, Get App links, and student/iPhone links.
 * Priority:
 *  1. If `mode === 'preview'`, return the exact current origin (so teacher can test on the SAME server container).
 *  2. If teacher saved a Custom Published URL in settings/modal, always prefer that permanent public URL.
 *  3. On AI Studio `ais-dev-` / `ais-pre-` preview URLs, use the live Render deployment URL.
 *  4. Otherwise (already on Published URL or localhost), return `window.location.origin`.
 */
export function getPublicShareOrigin(mode: 'auto' | 'preview' = 'auto'): string {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin;
  if (mode === 'preview') return origin;
  const custom = getCustomPublicOrigin();
  if (custom) return custom;
  if (origin.includes('://ais-dev-') || origin.includes('://ais-pre-')) {
    return DEFAULT_PUBLISHED_ORIGIN;
  }
  return origin;
}

export function isDevPreviewOrigin(): boolean {
  return typeof window !== 'undefined' && window.location.origin.includes('://ais-dev-');
}

export function isUsingCustomOrigin(): boolean {
  return Boolean(getCustomPublicOrigin());
}

/**
 * Generates a high-contrast QR code tuned for reliable iPhone Camera & Android scanning
 * (generous quiet-zone margin, medium error correction, pure black on pure white).
 */
export async function buildScannableQr(url: string, width = 280): Promise<string> {
  return QRCode.toDataURL(url, {
    width,
    margin: 4,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  if (!dataUrl || typeof document === 'undefined') return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function legacyCopyText(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export async function copyLinkReliable(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return legacyCopyText(text);
    }
  }
  return legacyCopyText(text);
}
