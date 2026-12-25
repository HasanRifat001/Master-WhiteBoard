import JSZip from 'jszip';
import { pdfjsLib } from './exportEngine';

export type OptKey = 'A' | 'B' | 'C' | 'D';

export interface ParsedMcq {
  question: string;
  options: Record<OptKey, string>;
  correct: OptKey | '';
  hasExplicitAnswer?: boolean;
  imageDataUrl?: string;
}

export interface ExtractedDocResult {
  text: string;
  kind: 'pdf' | 'docx' | 'txt';
  fileName: string;
  pages?: number;
}

const BN_TO_EN_OPT: Record<string, OptKey> = {
  'ক': 'A',
  'খ': 'B',
  'গ': 'C',
  'ঘ': 'D',
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
  a: 'A',
  b: 'B',
  c: 'C',
  d: 'D',
};

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
function normalizeDigits(str: string): string {
  return str.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

async function extractTextFromDocx(buffer: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Invalid .docx file — word/document.xml was not found.');
  }
  const xmlText = await docFile.async('text');
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'application/xml');
  const paragraphs = Array.from(xml.getElementsByTagName('w:p'));
  const lines: string[] = [];

  for (const p of paragraphs) {
    let line = '';
    const walk = (node: Node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        const tag = el.tagName;
        if (tag === 'w:t') {
          line += el.textContent || '';
          return;
        }
        if (tag === 'w:tab') {
          line += '  ';
          return;
        }
        if (tag === 'w:br' || tag === 'w:cr') {
          if (line.trim()) lines.push(line.trim());
          line = '';
          return;
        }
      }
      node.childNodes.forEach(walk);
    };
    walk(p);
    const cleaned = line.replace(/\s+/g, ' ').trim();
    if (cleaned) lines.push(cleaned);
  }

  return lines.join('\n');
}

async function extractTextFromPdf(buffer: ArrayBuffer): Promise<{ text: string; pages: number }> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const allPages: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const rowBuckets = new Map<number, Array<{ x: number; text: string }>>();

    for (const rawItem of content.items) {
      if (!('str' in rawItem) || !rawItem.str || !rawItem.str.trim()) continue;
      const transform = rawItem.transform as number[] | undefined;
      const y = transform ? Math.round(transform[5] / 4) * 4 : 0;
      const x = transform ? transform[4] : 0;
      const bucket = rowBuckets.get(y) || [];
      bucket.push({ x, text: rawItem.str });
      rowBuckets.set(y, bucket);
    }

    const sortedYs = Array.from(rowBuckets.keys()).sort((a, b) => b - a);
    const pageLines: string[] = [];
    for (const y of sortedYs) {
      const items = (rowBuckets.get(y) || []).sort((a, b) => a.x - b.x);
      let joined = '';
      let prevEndX: number | null = null;
      for (const it of items) {
        if (prevEndX !== null && it.x - prevEndX > 18) {
          joined += '  ';
        } else if (joined && !joined.endsWith(' ') && !it.text.startsWith(' ')) {
          joined += ' ';
        }
        joined += it.text;
        prevEndX = it.x + it.text.length * 4;
      }
      const line = joined.replace(/[ \t]+/g, ' ').trim();
      if (line) pageLines.push(line);
    }
    if (pageLines.length) allPages.push(pageLines.join('\n'));
  }

  return { text: allPages.join('\n\n'), pages: pdf.numPages };
}

export async function extractTextFromFile(file: File): Promise<ExtractedDocResult> {
  const name = file.name || 'document';
  const lower = name.toLowerCase();

  if (lower.endsWith('.doc') && !lower.endsWith('.docx')) {
    throw new Error(
      'Legacy .doc format is not supported directly. Please save the file as .docx or .pdf and upload again.'
    );
  }

  if (lower.endsWith('.docx')) {
    const buf = await file.arrayBuffer();
    const text = await extractTextFromDocx(buf);
    if (!text.trim()) {
      throw new Error('No readable text found inside this Word document.');
    }
    return { text, kind: 'docx', fileName: name };
  }

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    const buf = await file.arrayBuffer();
    const { text, pages } = await extractTextFromPdf(buf);
    if (!text.trim()) {
      throw new Error(
        'This PDF looks like a scanned image without selectable text. Try a text-based PDF, a .docx file, or paste the text directly.'
      );
    }
    return { text, kind: 'pdf', fileName: name, pages };
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
    const text = await file.text();
    if (!text.trim()) {
      throw new Error('The text file is empty.');
    }
    return { text, kind: 'txt', fileName: name };
  }

  throw new Error('Please upload a .pdf, .docx, or .txt file.');
}

function splitInlineOptions(line: string): Array<{ key: OptKey; text: string }> | null {
  const re = /(?:^|\s)\(?([A-Da-dকখগঘ])[\).:\-]\s+/g;
  const matches: Array<{ key: OptKey; start: number; contentStart: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const key = BN_TO_EN_OPT[m[1]];
    if (!key) continue;
    matches.push({
      key,
      start: m.index,
      contentStart: m.index + m[0].length,
    });
  }
  if (matches.length < 2) return null;
  const unique = new Set(matches.map((x) => x.key));
  if (unique.size < 2) return null;

  const out: Array<{ key: OptKey; text: string }> = [];
  for (let i = 0; i < matches.length; i++) {
    const end = i + 1 < matches.length ? matches[i + 1].start : line.length;
    const text = line.slice(matches[i].contentStart, end).trim();
    if (text) out.push({ key: matches[i].key, text });
  }
  return out.length >= 2 ? out : null;
}

function extractAnswerFromLine(line: string): OptKey | null {
  const m =
    /^(?:ans(?:wer)?|correct(?:\s+ans(?:wer)?)?|key|উত্তর|সঠিক\s*উত্তর|উঃ?)\s*[:=\-–.]?\s*\(?([A-Da-dকখগঘ])\)?\.?\s*$/i.exec(
      line.trim()
    );
  if (m && BN_TO_EN_OPT[m[1]]) return BN_TO_EN_OPT[m[1]];
  return null;
}

function stripQuestionNumber(line: string): string {
  return line
    .trim()
    .replace(/^(?:Q(?:uestion)?\.?\s*)?[0-9০-৯]{1,3}[\).:\-]\s*/i, '')
    .trim();
}

function isNewQuestionStart(line: string): boolean {
  const norm = normalizeDigits(line.trim());
  return /^(?:Q(?:uestion)?\.?\s*)?\d{1,3}[\).:\-]\s+\S/i.test(norm);
}

/**
 * Local offline parser supporting both English (A/B/C/D, Ans:) and Bangla (ক/খ/গ/ঘ, উত্তর:),
 * including inline multi-option lines commonly found in PDF/Word exam sheets.
 */
export function parseMcqTextLocal(raw: string): ParsedMcq[] {
  const lines = raw
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim());

  const results: ParsedMcq[] = [];
  let qLines: string[] = [];
  let opts: Partial<Record<OptKey, string>> = {};
  let ans: OptKey | null = null;
  let lastOptKey: OptKey | null = null;

  const flush = () => {
    if (opts.A && opts.B) {
      const cleanQ = stripQuestionNumber(qLines.join(' ').replace(/\s+/g, ' ').trim());
      if (cleanQ) {
        results.push({
          question: cleanQ,
          options: {
            A: opts.A.trim(),
            B: opts.B.trim(),
            C: (opts.C || '—').trim(),
            D: (opts.D || '—').trim(),
          },
          correct: ans || '',
          hasExplicitAnswer: Boolean(ans),
        });
      }
    }
    qLines = [];
    opts = {};
    ans = null;
    lastOptKey = null;
  };

  for (const rawLine of lines) {
    if (!rawLine) {
      if (opts.A && opts.B) flush();
      continue;
    }

    // Check inline answer suffix on its own or trailing
    const soloAns = extractAnswerFromLine(rawLine);
    if (soloAns) {
      ans = soloAns;
      if (opts.A && opts.B) flush();
      continue;
    }

    // Start of a new numbered question when previous already has options
    if (isNewQuestionStart(rawLine) && opts.A && opts.B) {
      flush();
    }

    // Check for inline answer appended at the end of a line, e.g. "D) 40  Ans: B"
    let workingLine = rawLine;
    const trailingAns = /\s+(?:ans(?:wer)?|correct|উত্তর|উঃ?)\s*[:=\-.]\s*\(?([A-Da-dকখগঘ])\)?\.?\s*$/i.exec(
      workingLine
    );
    if (trailingAns && BN_TO_EN_OPT[trailingAns[1]]) {
      ans = BN_TO_EN_OPT[trailingAns[1]];
      workingLine = workingLine.slice(0, trailingAns.index).trim();
    }

    // Try inline options on a single line (e.g., "A) foo B) bar C) baz D) qux")
    const inline = splitInlineOptions(workingLine);
    if (inline) {
      // Capture any question text preceding the first inline option
      const firstOptMatch = /(?:^|\s)\(?([A-Da-dকখগঘ])[\).:\-]\s+/.exec(workingLine);
      if (firstOptMatch && firstOptMatch.index > 0 && Object.keys(opts).length === 0) {
        const prefix = workingLine.slice(0, firstOptMatch.index).trim();
        if (prefix) qLines.push(prefix);
      }
      for (const item of inline) {
        opts[item.key] = item.text;
        lastOptKey = item.key;
      }
      if (ans && opts.A && opts.B) flush();
      continue;
    }

    // Try single option line (e.g., "A) option", "(ক) বিকল্প")
    const optMatch = /^\(?([A-Da-dকখগঘ])[\).:\-]\s+(.+)$/.exec(workingLine);
    if (optMatch && BN_TO_EN_OPT[optMatch[1]]) {
      const k = BN_TO_EN_OPT[optMatch[1]];
      opts[k] = optMatch[2].trim();
      lastOptKey = k;
      if (ans && opts.A && opts.B) flush();
      continue;
    }

    // Continuation line
    if (Object.keys(opts).length === 0) {
      qLines.push(workingLine);
    } else if (lastOptKey && opts[lastOptKey]) {
      // Likely wrapped text for previous option
      opts[lastOptKey] = `${opts[lastOptKey]} ${workingLine}`.trim();
    }
  }

  flush();
  return results;
}

function chunkTextForAi(raw: string, maxChars = 11000): string[] {
  const cleaned = raw.trim();
  if (cleaned.length <= maxChars) return [cleaned];

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < cleaned.length) {
    if (cursor + maxChars >= cleaned.length) {
      chunks.push(cleaned.slice(cursor).trim());
      break;
    }
    let splitAt = cleaned.lastIndexOf('\n\n', cursor + maxChars);
    if (splitAt <= cursor + maxChars * 0.4) {
      splitAt = cleaned.lastIndexOf('\n', cursor + maxChars);
    }
    if (splitAt <= cursor + maxChars * 0.4) {
      splitAt = cursor + maxChars;
    }
    chunks.push(cleaned.slice(cursor, splitAt).trim());
    cursor = splitAt;
  }
  return chunks.filter(Boolean);
}

export async function parseMcqTextWithAi(
  raw: string,
  onProgress?: (done: number, total: number) => void
): Promise<ParsedMcq[]> {
  const chunks = chunkTextForAi(raw, 11000).slice(0, 12); // handles large PDFs/Word docs (~132k chars)
  const merged: ParsedMcq[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < chunks.length; i++) {
    onProgress?.(i, chunks.length);
    const resp = await fetch('/api/ai-parse-mcq', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: chunks[i] }),
    });
    const data = (await resp.json()) as {
      questions?: Array<{
        question: string;
        options: Record<OptKey, string>;
        correct: OptKey;
      }>;
      error?: string;
    };
    if (!resp.ok) {
      throw new Error(data.error || 'AI could not organize this document.');
    }
    if (Array.isArray(data.questions)) {
      for (const q of data.questions) {
        if (!q?.question || !q?.options) continue;
        const cleanQ = String(q.question).trim();
        const dedupeKey = cleanQ.toLowerCase().replace(/\s+/g, ' ');
        if (!cleanQ || seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        merged.push({
          question: cleanQ,
          options: {
            A: String(q.options.A || '').trim(),
            B: String(q.options.B || '').trim(),
            C: String(q.options.C || '').trim(),
            D: String(q.options.D || '').trim(),
          },
          correct:
            q.correct === 'A' || q.correct === 'B' || q.correct === 'C' || q.correct === 'D'
              ? q.correct
              : '',
          hasExplicitAnswer:
            q.correct === 'A' || q.correct === 'B' || q.correct === 'C' || q.correct === 'D',
        });
      }
    }
    onProgress?.(i + 1, chunks.length);
  }

  return merged;
}

export function isImageFile(file: File): boolean {
  if (file.type?.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|bmp)$/i.test(file.name || '');
}

async function compressImageToBase64(
  file: File,
  maxDim = 1600
): Promise<{ base64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error(`Could not read image "${file.name}".`));
    fr.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Could not decode image "${file.name}".`));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    return { base64, mimeType: file.type === 'image/png' ? 'image/png' : 'image/jpeg' };
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const outUrl = canvas.toDataURL('image/jpeg', 0.86);
  return {
    base64: outUrl.includes(',') ? outUrl.split(',')[1] : outUrl,
    mimeType: 'image/jpeg',
  };
}

export async function extractMcqsFromImages(
  files: File[],
  onProgress?: (done: number, total: number) => void
): Promise<ParsedMcq[]> {
  const merged: ParsedMcq[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < files.length; i++) {
    onProgress?.(i, files.length);
    const { base64, mimeType } = await compressImageToBase64(files[i], 1600);
    const resp = await fetch('/api/ai-extract-mcq-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: base64, mimeType }),
    });
    const data = (await resp.json()) as {
      questions?: Array<{
        question: string;
        options: Record<OptKey, string>;
        correct: OptKey;
      }>;
      error?: string;
    };
    if (!resp.ok) {
      throw new Error(data.error || `Could not extract MCQs from "${files[i].name}".`);
    }
    if (Array.isArray(data.questions)) {
      for (const q of data.questions) {
        if (!q?.question || !q?.options) continue;
        const cleanQ = String(q.question).trim();
        const key = cleanQ.toLowerCase().replace(/\s+/g, ' ');
        if (!cleanQ || seen.has(key)) continue;
        seen.add(key);
        merged.push({
          question: cleanQ,
          options: {
            A: String(q.options.A || '').trim(),
            B: String(q.options.B || '').trim(),
            C: String(q.options.C || '—').trim(),
            D: String(q.options.D || '—').trim(),
          },
          correct:
            q.correct === 'A' || q.correct === 'B' || q.correct === 'C' || q.correct === 'D'
              ? q.correct
              : '',
          hasExplicitAnswer:
            q.correct === 'A' || q.correct === 'B' || q.correct === 'C' || q.correct === 'D',
        });
      }
    }
    onProgress?.(i + 1, files.length);
  }

  return merged;
}
