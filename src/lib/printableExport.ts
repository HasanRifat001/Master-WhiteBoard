/**
 * Safe, popup-free printing & HTML download helper with full Unicode Bangla
 * (`Noto Sans Bengali`) and math symbol support. Avoids `window.open`.
 */
export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printHtmlDocument(html: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = win?.document || iframe.contentDocument;
    if (!win || !doc) {
      iframe.remove();
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        win.focus();
        win.print();
      } catch {
        // ignore print errors in restricted iframes
      } finally {
        window.setTimeout(() => {
          iframe.remove();
        }, 1200);
      }
    };

    // Wait briefly so web fonts / layout settle before printing
    window.setTimeout(triggerPrint, 350);
    return true;
  } catch {
    return false;
  }
}

export function downloadHtmlDocument(html: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob(['\uFEFF' + html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.html') ? filename : `${filename}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
