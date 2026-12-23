import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import {
  BOARD_W,
  InkStroke,
  InstituteBrand,
  LessonItem,
  PageAspect,
  PaperTemplate,
  boardHeightForAspect,
} from '../types';
import { drawAllStrokes } from './inkEngine';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export { pdfjsLib };

const EXPORT_SCALE = 1.6;
const FONT_SPEC = '21px "Plus Jakarta Sans", "Noto Sans Bengali", system-ui, sans-serif';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

function waitForStampImages(strokes: InkStroke[]): Promise<void> {
  const srcs = strokes
    .filter((s) => s.kind === 'stamp' && s.src)
    .map((s) => s.src as string);
  if (!srcs.length) return Promise.resolve();
  return Promise.all(srcs.map(loadImage)).then(() => undefined);
}

function fillBackground(
  ctx: CanvasRenderingContext2D,
  bgColor: string | undefined,
  boardW: number,
  boardH: number
) {
  const raw = bgColor || '#ffffff';
  if (raw.startsWith('linear-gradient')) {
    const colors = raw.match(/#[0-9a-fA-F]{3,8}/g);
    if (colors && colors.length >= 2) {
      const grad = ctx.createLinearGradient(0, 0, boardW, boardH);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(1, colors[colors.length - 1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, boardW, boardH);
      return;
    }
  }
  ctx.fillStyle = raw;
  ctx.fillRect(0, 0, boardW, boardH);
}

async function drawInstituteHeader(
  ctx: CanvasRenderingContext2D,
  brand: InstituteBrand | undefined,
  boardW: number,
  darkBg: boolean
) {
  if (!brand?.showInExport || (!brand.name && !brand.logoUrl)) return;
  ctx.save();
  const textColor = darkBg ? 'rgba(255,255,255,0.88)' : '#7c1627';
  const subColor = darkBg ? 'rgba(255,255,255,0.65)' : '#64748b';
  let x = 22;
  if (brand.logoUrl) {
    const img = await loadImage(brand.logoUrl);
    if (img) {
      ctx.drawImage(img, x, 10, 28, 28);
      x += 36;
    }
  }
  if (brand.name) {
    ctx.fillStyle = textColor;
    ctx.font = '700 14px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(brand.name, x, 24);
  }
  if (brand.tagline) {
    ctx.fillStyle = subColor;
    ctx.font = '500 11px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(brand.tagline, x, 37);
  }
  ctx.strokeStyle = darkBg ? 'rgba(255,255,255,0.16)' : 'rgba(124,22,39,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, 44);
  ctx.lineTo(boardW - 20, 44);
  ctx.stroke();
  ctx.restore();
}

function drawPageNumberFooter(
  ctx: CanvasRenderingContext2D,
  pageNum: number,
  totalPages: number,
  boardW: number,
  boardH: number,
  darkBg: boolean
) {
  ctx.save();
  ctx.font = '600 11px "IBM Plex Mono", monospace';
  ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.58)' : 'rgba(71,85,105,0.72)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`Page ${pageNum} / ${totalPages}`, 20, boardH - 10);
  ctx.restore();
}

function drawPaperPattern(
  ctx: CanvasRenderingContext2D,
  tpl: PaperTemplate,
  darkInkBg: boolean,
  boardW: number,
  boardH: number
) {
  const lineSoft = darkInkBg ? 'rgba(255,255,255,0.10)' : 'rgba(100,116,139,0.20)';
  const lineStrong = darkInkBg ? 'rgba(255,255,255,0.20)' : 'rgba(100,116,139,0.34)';

  ctx.save();
  ctx.lineWidth = 1;
  if (tpl === 'grid' || tpl === 'fine') {
    if (tpl === 'fine') {
      ctx.strokeStyle = darkInkBg ? 'rgba(255,255,255,0.06)' : 'rgba(100,116,139,0.12)';
      ctx.beginPath();
      for (let x = 16; x < boardW; x += 16) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, boardH);
      }
      for (let y = 16; y < boardH; y += 16) {
        ctx.moveTo(0, y);
        ctx.lineTo(boardW, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = tpl === 'fine' ? lineStrong : lineSoft;
    const step = tpl === 'fine' ? 64 : 32;
    ctx.beginPath();
    for (let x = step; x < boardW; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, boardH);
    }
    for (let y = step; y < boardH; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(boardW, y);
    }
    ctx.stroke();
  } else if (tpl === 'ruled') {
    ctx.strokeStyle = lineStrong;
    ctx.beginPath();
    for (let y = 34; y < boardH; y += 34) {
      ctx.moveTo(0, y);
      ctx.lineTo(boardW, y);
    }
    ctx.stroke();
  } else if (tpl === 'english4') {
    for (let y = 0; y < boardH; y += 60) {
      ctx.strokeStyle = darkInkBg ? 'rgba(248,113,113,0.4)' : '#e09ea8';
      ctx.beginPath();
      ctx.moveTo(0, y + 10);
      ctx.lineTo(boardW, y + 10);
      ctx.moveTo(0, y + 46);
      ctx.lineTo(boardW, y + 46);
      ctx.stroke();
      ctx.strokeStyle = darkInkBg ? 'rgba(147,197,253,0.4)' : '#93b4dc';
      ctx.beginPath();
      ctx.moveTo(0, y + 22);
      ctx.lineTo(boardW, y + 22);
      ctx.moveTo(0, y + 34);
      ctx.lineTo(boardW, y + 34);
      ctx.stroke();
    }
  } else if (tpl === 'dots') {
    ctx.fillStyle = darkInkBg ? 'rgba(255,255,255,0.22)' : 'rgba(100,116,139,0.45)';
    for (let y = 28; y < boardH; y += 28) {
      for (let x = 28; x < boardW; x += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (tpl === 'stave') {
    ctx.strokeStyle = lineStrong;
    for (let y = 0; y < boardH; y += 84) {
      ctx.beginPath();
      for (let j = 0; j < 5; j++) {
        ctx.moveTo(0, y + 18 + j * 8);
        ctx.lineTo(boardW, y + 18 + j * 8);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function createPaperCanvas(
  tpl: PaperTemplate = 'grid',
  bgColor = '#ffffff',
  darkInkBg = false,
  boardW = BOARD_W,
  boardH = 700
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(boardW * EXPORT_SCALE);
  canvas.height = Math.round(boardH * EXPORT_SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
  fillBackground(ctx, bgColor, boardW, boardH);
  drawPaperPattern(ctx, tpl, darkInkBg, boardW, boardH);
  return [canvas, ctx];
}

export async function renderItemToCanvases(
  item: LessonItem,
  pdfInk: Record<string, Record<number, InkStroke[]>>,
  aspect: PageAspect,
  brand?: InstituteBrand
): Promise<HTMLCanvasElement[]> {
  const boardH = boardHeightForAspect(aspect);
  const out: HTMLCanvasElement[] = [];

  if (item.type === 'img' && item.url) {
    const [canvas, ctx] = createPaperCanvas('blank', '#ffffff', false, BOARD_W, boardH);
    const img = await loadImage(item.url);
    if (img) {
      const k = Math.min(BOARD_W / img.width, boardH / img.height);
      ctx.drawImage(
        img,
        (BOARD_W - img.width * k) / 2,
        (boardH - img.height * k) / 2,
        img.width * k,
        img.height * k
      );
    }
    await drawInstituteHeader(ctx, brand, BOARD_W, false);
    if (item.ink?.length) {
      await waitForStampImages(item.ink);
      drawAllStrokes(ctx, item.ink, BOARD_W, boardH);
    }
    out.push(canvas);
  } else if (item.type === 'pdf' && item.blob) {
    const doc = await pdfjsLib.getDocument({ data: await item.blob.arrayBuffer() }).promise;
    const itemInk = pdfInk[item.id] || {};
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const baseVp = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: 1500 / baseVp.width });
      const canvas = document.createElement('canvas');
      canvas.width = vp.width;
      canvas.height = vp.height;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      const pageStrokes = itemInk[n] || [];
      const k = canvas.width / BOARD_W;
      ctx.save();
      ctx.setTransform(k, 0, 0, k, 0, 0);
      await drawInstituteHeader(ctx, brand, BOARD_W, false);
      if (pageStrokes.length) {
        await waitForStampImages(pageStrokes);
        drawAllStrokes(ctx, pageStrokes, BOARD_W, Math.round(canvas.height / k));
      }
      ctx.restore();
      out.push(canvas);
    }
  } else if (item.type === 'pptx' && item.slides?.length) {
    const itemInk = pdfInk[item.id] || {};
    for (const slide of item.slides) {
      const slideH = 562;
      const [canvas, ctx] = createPaperCanvas('blank', slide.bgColor || '#ffffff', false, BOARD_W, slideH);
      for (const imgSpec of slide.images) {
        const im = await loadImage(imgSpec.src);
        if (im) {
          ctx.drawImage(
            im,
            (imgSpec.x / 100) * BOARD_W,
            (imgSpec.y / 100) * slideH,
            (imgSpec.w / 100) * BOARD_W,
            (imgSpec.h / 100) * slideH
          );
        }
      }
      for (const txt of slide.texts) {
        ctx.fillStyle = txt.color || '#14213d';
        ctx.font = `${txt.bold ? '700' : '400'} ${txt.fontSize || 18}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
        const startX = (txt.x / 100) * BOARD_W;
        let curY = (txt.y / 100) * slideH + (txt.fontSize || 18);
        txt.text.split('\n').forEach((line) => {
          ctx.fillText(line, startX, curY);
          curY += (txt.fontSize || 18) * 1.35;
        });
      }
      await drawInstituteHeader(ctx, brand, BOARD_W, false);
      const slideStrokes = itemInk[slide.index] || [];
      if (slideStrokes.length) {
        await waitForStampImages(slideStrokes);
        drawAllStrokes(ctx, slideStrokes, BOARD_W, slideH);
      }
      out.push(canvas);
    }
  } else if (item.type === 'mindmap' && item.nodes?.length) {
    const [canvas, ctx] = createPaperCanvas('dots', '#ffffff', false, BOARD_W, boardH);
    await drawInstituteHeader(ctx, brand, BOARD_W, false);
    const byId = new Map(item.nodes.map((n) => [n.id, n]));
    for (const node of item.nodes) {
      if (!node.parentId) continue;
      const parent = byId.get(node.parentId);
      if (!parent) continue;
      ctx.save();
      ctx.strokeStyle = node.color || '#7c1627';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const px = parent.x + 85;
      const py = parent.y + 24;
      const cx = node.x + 85;
      const cy = node.y + 24;
      const midX = (px + cx) / 2;
      ctx.moveTo(px, py);
      ctx.bezierCurveTo(midX, py, midX, cy, cx, cy);
      ctx.stroke();
      ctx.restore();
    }
    ctx.font = '600 15px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const node of item.nodes) {
      ctx.save();
      ctx.fillStyle = node.parentId === null ? node.color : '#ffffff';
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(node.x, node.y, 170, 48, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = node.parentId === null ? '#ffffff' : '#14213d';
      ctx.fillText(node.text.slice(0, 22), node.x + 85, node.y + 24);
      ctx.restore();
    }
    out.push(canvas);
  } else {
    const darkBg = !!item.darkInkBg;
    const [canvas, ctx] = createPaperCanvas(
      'blank',
      item.bgColor || '#ffffff',
      darkBg,
      BOARD_W,
      boardH
    );
    if (item.bgImage) {
      const bgIm = await loadImage(item.bgImage);
      if (bgIm) {
        const k = Math.max(BOARD_W / bgIm.width, boardH / bgIm.height);
        const w = bgIm.width * k;
        const h = bgIm.height * k;
        ctx.drawImage(bgIm, (BOARD_W - w) / 2, (boardH - h) / 2, w, h);
      }
    }
    drawPaperPattern(ctx, item.tpl || 'grid', darkBg, BOARD_W, boardH);
    await drawInstituteHeader(ctx, brand, BOARD_W, darkBg);
    const topOffset = brand?.showInExport && (brand.name || brand.logoUrl) ? 74 : 34;

    ctx.font = FONT_SPEC;
    ctx.fillStyle = darkBg ? '#f8fafc' : '#14213d';
    const lineH = 34;
    const lines: string[] = [];
    for (const para of (item.text || '').split('\n')) {
      let line = '';
      for (const word of para.match(/\S+\s*/g) || ['']) {
        if (line && ctx.measureText(line + word).width > BOARD_W - 44) {
          lines.push(line);
          line = word;
        } else {
          line += word;
        }
      }
      lines.push(line);
    }
    lines.forEach((l, idx) => {
      const y = topOffset + idx * lineH;
      if (y < boardH - 12) ctx.fillText(l, 22, y);
    });
    if (item.ink?.length) {
      await waitForStampImages(item.ink);
      drawAllStrokes(ctx, item.ink, BOARD_W, boardH);
    }
    out.push(canvas);
  }

  return out;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSvgFromNoteItem(
  item: LessonItem,
  pageNum: number,
  totalPages: number,
  aspect: PageAspect,
  brand?: InstituteBrand,
  showPageNumbers = true
): string {
  const boardH = boardHeightForAspect(aspect);
  const darkBg = !!item.darkInkBg;
  const rawBg = item.bgColor || '#ffffff';
  let defs = '';
  let bgFill = escapeXml(rawBg);
  if (rawBg.startsWith('linear-gradient')) {
    const colors = rawBg.match(/#[0-9a-fA-F]{3,8}/g);
    if (colors && colors.length >= 2) {
      defs += `<linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${colors[0]}"/><stop offset="100%" stop-color="${colors[colors.length - 1]}"/></linearGradient>`;
      bgFill = 'url(#bgGrad)';
    } else {
      bgFill = '#ffffff';
    }
  }

  let patternSvg = '';
  const lineSoft = darkBg ? 'rgba(255,255,255,0.12)' : 'rgba(100,116,139,0.20)';
  if (item.tpl === 'grid' || item.tpl === 'fine') {
    const step = item.tpl === 'fine' ? 32 : 32;
    let d = '';
    for (let x = step; x < BOARD_W; x += step) d += `M${x} 0V${boardH}`;
    for (let y = step; y < boardH; y += step) d += `M0 ${y}H${BOARD_W}`;
    patternSvg = `<path d="${d}" stroke="${lineSoft}" stroke-width="1" fill="none"/>`;
  } else if (item.tpl === 'ruled') {
    let d = '';
    for (let y = 34; y < boardH; y += 34) d += `M0 ${y}H${BOARD_W}`;
    patternSvg = `<path d="${d}" stroke="${lineSoft}" stroke-width="1" fill="none"/>`;
  } else if (item.tpl === 'dots') {
    let dots = '';
    for (let y = 28; y < boardH; y += 28) {
      for (let x = 28; x < BOARD_W; x += 28) {
        dots += `<circle cx="${x}" cy="${y}" r="1.3" fill="${lineSoft}"/>`;
      }
    }
    patternSvg = dots;
  }

  let brandSvg = '';
  if (brand?.showInExport && (brand.name || brand.logoUrl)) {
    const textColor = darkBg ? 'rgba(255,255,255,0.88)' : '#7c1627';
    let bx = 22;
    if (brand.logoUrl) {
      brandSvg += `<image href="${escapeXml(brand.logoUrl)}" x="${bx}" y="10" width="28" height="28"/>`;
      bx += 36;
    }
    if (brand.name) {
      brandSvg += `<text x="${bx}" y="25" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="${textColor}">${escapeXml(brand.name)}</text>`;
    }
    brandSvg += `<line x1="20" y1="44" x2="${BOARD_W - 20}" y2="44" stroke="${darkBg ? 'rgba(255,255,255,0.16)' : 'rgba(124,22,39,0.16)'}" stroke-width="1"/>`;
  }

  const topOffset = brand?.showInExport && (brand.name || brand.logoUrl) ? 74 : 36;
  const textFill = darkBg ? '#f8fafc' : '#14213d';
  const textLines = (item.text || '').split('\n');
  let textSvg = '';
  textLines.forEach((line, idx) => {
    const y = topOffset + idx * 34;
    if (y < boardH - 18) {
      textSvg += `<text x="22" y="${y}" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-size="21" fill="${textFill}">${escapeXml(line)}</text>`;
    }
  });

  let strokesSvg = '';
  for (const s of item.ink || []) {
    const op = s.opacity ?? (s.highlight ? 0.35 : 1);
    if (s.kind === 'stamp' && s.src) {
      strokesSvg += `<image href="${escapeXml(s.src)}" x="${s.x ?? 0}" y="${s.y ?? 0}" width="${s.w ?? 200}" height="${s.h ?? 200}" opacity="${op}"/>`;
    } else if (s.kind === 'shape' && s.points.length >= 2) {
      const [x1, y1] = s.points[0];
      const [x2, y2] = s.points[s.points.length - 1];
      const fill = s.fill && s.fill !== 'transparent' ? escapeXml(s.fill) : 'none';
      if (s.shape === 'rect') {
        strokesSvg += `<rect x="${Math.min(x1, x2)}" y="${Math.min(y1, y2)}" width="${Math.abs(x2 - x1)}" height="${Math.abs(y2 - y1)}" fill="${fill}" stroke="${escapeXml(s.color)}" stroke-width="${s.width}" opacity="${op}"/>`;
      } else if (s.shape === 'circle' || s.shape === 'ellipse') {
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;
        const rx = s.shape === 'circle' ? Math.hypot(x2 - x1, y2 - y1) / 2 : Math.abs(x2 - x1) / 2;
        const ry = s.shape === 'circle' ? rx : Math.abs(y2 - y1) / 2;
        strokesSvg += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${escapeXml(s.color)}" stroke-width="${s.width}" opacity="${op}"/>`;
      } else if (s.shape === 'tri') {
        const mx = (x1 + x2) / 2;
        strokesSvg += `<polygon points="${mx},${y1} ${x2},${y2} ${x1},${y2}" fill="${fill}" stroke="${escapeXml(s.color)}" stroke-width="${s.width}" opacity="${op}"/>`;
      } else {
        const dash = s.shape === 'dotted' ? ' stroke-dasharray="6 6"' : '';
        strokesSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${escapeXml(s.color)}" stroke-width="${s.width}" stroke-linecap="round"${dash} opacity="${op}"/>`;
      }
    } else if (s.points.length >= 2) {
      const d = s.points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
      strokesSvg += `<path d="${d}" fill="none" stroke="${escapeXml(s.color)}" stroke-width="${s.width}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
    }
  }

  const footerSvg = showPageNumbers
    ? `<text x="20" y="${boardH - 12}" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="${darkBg ? 'rgba(255,255,255,0.58)' : 'rgba(71,85,105,0.72)'}">Page ${pageNum} / ${totalPages}</text>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOARD_W} ${boardH}" width="${BOARD_W}" height="${boardH}">
  ${defs ? `<defs>${defs}</defs>` : ''}
  <rect x="0" y="0" width="${BOARD_W}" height="${boardH}" fill="${bgFill}"/>
  ${patternSvg}
  ${brandSvg}
  ${textSvg}
  ${strokesSvg}
  ${footerSvg}
</svg>`;
}

export async function exportItems(
  format: 'pdf' | 'pptx' | 'png' | 'jpg' | 'svg',
  items: LessonItem[],
  pdfInk: Record<string, Record<number, InkStroke[]>>,
  filename: string,
  aspect: PageAspect,
  brand?: InstituteBrand,
  showPageNumbers = true
): Promise<number> {
  if (format === 'svg') {
    const noteItems = items.filter((it) => it.type === 'note');
    if (noteItems.length) {
      noteItems.forEach((it, idx) => {
        const suffix = noteItems.length > 1 ? `-page-${idx + 1}` : '';
        const svg = buildSvgFromNoteItem(it, idx + 1, noteItems.length, aspect, brand, showPageNumbers);
        triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${filename}${suffix}.svg`);
      });
      return noteItems.length;
    }
  }

  const canvases: HTMLCanvasElement[] = [];
  for (const it of items) {
    const rendered = await renderItemToCanvases(it, pdfInk, aspect, brand);
    canvases.push(...rendered);
  }
  if (!canvases.length) return 0;

  if (showPageNumbers) {
    const total = canvases.length;
    canvases.forEach((c, idx) => {
      const ctx = c.getContext('2d');
      if (!ctx) return;
      // Draw small crisp page number using actual canvas dimensions (scale-safe)
      const scale = c.width / BOARD_W;
      let isDarkFooter = false;
      try {
        const px = ctx.getImageData(Math.min(c.width - 1, 24), Math.max(0, c.height - 20), 1, 1).data;
        isDarkFooter = 0.299 * px[0] + 0.587 * px[1] + 0.114 * px[2] < 130;
      } catch {
        isDarkFooter = false;
      }
      ctx.save();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawPageNumberFooter(ctx, idx + 1, total, BOARD_W, Math.round(c.height / scale), isDarkFooter);
      ctx.restore();
    });
  }

  if (format === 'svg') {
    canvases.forEach((c, idx) => {
      const suffix = canvases.length > 1 ? `-page-${idx + 1}` : '';
      const dataUrl = c.toDataURL('image/png');
      const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.width} ${c.height}" width="${c.width}" height="${c.height}"><image href="${dataUrl}" width="${c.width}" height="${c.height}"/></svg>`;
      triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${filename}${suffix}.svg`);
    });
    return canvases.length;
  }

  if (format === 'png' || format === 'jpg') {
    const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const ext = format;
    for (let i = 0; i < canvases.length; i++) {
      const suffix = canvases.length > 1 ? `-page-${i + 1}` : '';
      await new Promise<void>((resolve) => {
        canvases[i].toBlob(
          (blob) => {
            if (blob) triggerDownload(blob, `${filename}${suffix}.${ext}`);
            resolve();
          },
          mime,
          format === 'jpg' ? 0.92 : undefined
        );
      });
    }
    return canvases.length;
  }

  if (format === 'pdf') {
    let doc: jsPDF | null = null;
    for (const c of canvases) {
      const w = 720;
      const h = (c.height / c.width) * 720;
      const orientation = w >= h ? 'landscape' : 'portrait';
      if (!doc) {
        doc = new jsPDF({ orientation, unit: 'pt', format: [w, h] });
      } else {
        doc.addPage([w, h], orientation);
      }
      doc.addImage(c.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, w, h);
    }
    if (doc) {
      triggerDownload(doc.output('blob'), `${filename}.pdf`);
    }
    return canvases.length;
  }

  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'BOARD', width: 10, height: 7 });
  pptx.layout = 'BOARD';
  for (const c of canvases) {
    const k = Math.min(10 / c.width, 7 / c.height);
    const w = c.width * k;
    const h = c.height * k;
    pptx.addSlide().addImage({
      data: c.toDataURL('image/jpeg', 0.88),
      x: (10 - w) / 2,
      y: (7 - h) / 2,
      w,
      h,
    });
  }
  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  triggerDownload(blob, `${filename}.pptx`);
  return canvases.length;
}
