import { InkPoint, InkStroke, ShapeKind, StampPreset } from '../types';

const MAX_IMAGE_CACHE_SIZE = 80;
const imageCache = new Map<string, HTMLImageElement>();

function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(src);
  if (existing) {
    // Promote entry as most recently used
    imageCache.delete(src);
    imageCache.set(src, existing);
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.onload = () => {
    if (onLoad) onLoad();
  };
  img.onerror = () => {
    imageCache.delete(src);
  };
  img.src = src;
  imageCache.set(src, img);
  if (imageCache.size > MAX_IMAGE_CACHE_SIZE) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey !== undefined) imageCache.delete(oldestKey);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function drawAxes(
  ctx: CanvasRenderingContext2D,
  stroke: InkStroke,
  boardW = 1000,
  boardH = 700
) {
  const cx = boardW / 2;
  const cy = boardH / 2;
  const step = 35;
  const rangeX = Math.floor(cx / step);
  const rangeY = Math.floor(cy / step);

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = Math.max(1.5, stroke.width * 0.65);

  ctx.save();
  ctx.strokeStyle = 'rgba(100,116,139,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = -rangeX; k <= rangeX; k++) {
    const px = cx + k * step;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, boardH);
  }
  for (let k = -rangeY; k <= rangeY; k++) {
    const py = cy + k * step;
    ctx.moveTo(0, py);
    ctx.lineTo(boardW, py);
  }
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(12, cy);
  ctx.lineTo(boardW - 12, cy);
  ctx.moveTo(boardW - 22, cy - 6);
  ctx.lineTo(boardW - 12, cy);
  ctx.lineTo(boardW - 22, cy + 6);

  ctx.moveTo(cx, boardH - 12);
  ctx.lineTo(cx, 12);
  ctx.moveTo(cx - 6, 22);
  ctx.lineTo(cx, 12);
  ctx.lineTo(cx + 6, 22);
  ctx.stroke();

  ctx.font = '600 11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  for (let k = -rangeX; k <= rangeX; k++) {
    if (k === 0) continue;
    const px = cx + k * step;
    ctx.beginPath();
    ctx.moveTo(px, cy - 4);
    ctx.lineTo(px, cy + 4);
    ctx.stroke();
    if (k % 2 === 0 && px > 28 && px < boardW - 28) {
      ctx.fillText(String(k), px, cy + 16);
    }
  }
  ctx.textAlign = 'left';
  for (let k = -rangeY; k <= rangeY; k++) {
    if (k === 0) continue;
    const py = cy - k * step;
    ctx.beginPath();
    ctx.moveTo(cx - 4, py);
    ctx.lineTo(cx + 4, py);
    ctx.stroke();
    if (k % 2 === 0 && py > 28 && py < boardH - 28) {
      ctx.fillText(String(k), cx + 8, py + 4);
    }
  }
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('x', boardW - 26, cy - 12);
  ctx.fillText('y', cx + 12, 24);
  ctx.fillText('O', cx + 6, cy + 16);
  ctx.restore();
}

function seededRand(seed: number): () => number {
  let s = Math.abs(seed % 2147483647) || 1;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashId(id: string): number {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = (h * 33) ^ id.charCodeAt(i);
  return Math.abs(h);
}

function roughLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rand: () => number,
  passes = 2
) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const amp = Math.min(3.2, Math.max(0.8, len * 0.012));
  for (let p = 0; p < passes; p++) {
    const midX = (x1 + x2) / 2 + (rand() - 0.5) * amp * 2;
    const midY = (y1 + y2) / 2 + (rand() - 0.5) * amp * 2;
    const ox = (rand() - 0.5) * amp;
    const oy = (rand() - 0.5) * amp;
    ctx.moveTo(x1 + ox, y1 + oy);
    ctx.quadraticCurveTo(midX, midY, x2 - ox, y2 - oy);
  }
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  s: InkStroke,
  boardW = 1000,
  boardH = 700,
  onAsyncLoad?: () => void,
  glowPulse = 0.65
) {
  if (s.kind === 'axes') {
    drawAxes(ctx, s, boardW, boardH);
    return;
  }

  const applyTransforms = (bounds: Bounds | null) => {
    if (!bounds || (!s.flipX && !s.flipY && !s.rotation)) return;
    const cx = bounds.x + bounds.w / 2;
    const cy = bounds.y + bounds.h / 2;
    ctx.translate(cx, cy);
    if (s.rotation) ctx.rotate((s.rotation * Math.PI) / 180);
    if (s.flipX || s.flipY) ctx.scale(s.flipX ? -1 : 1, s.flipY ? -1 : 1);
    ctx.translate(-cx, -cy);
  };

  if (s.kind === 'stamp' && s.textBox) {
    const x = s.x ?? 120;
    const y = s.y ?? 120;
    const w = Math.max(80, s.w ?? 260);
    const h = Math.max(36, s.h ?? 60);
    const fontSize = Math.max(12, Math.min(96, s.textBox.fontSize || 22));
    const lineHeight = fontSize * 1.38;
    const padX = 10;
    const padY = 8;

    ctx.save();
    if (s.opacity !== undefined) ctx.globalAlpha = s.opacity;
    applyTransforms({ x, y, w, h });

    if (s.textBox.bg && s.textBox.bg !== 'transparent') {
      ctx.fillStyle = s.textBox.bg;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, 8);
      else ctx.rect(x, y, w, h);
      ctx.fill();
    }

    ctx.fillStyle = s.color || '#14213d';
    ctx.font = `${s.textBox.bold ? '700' : '500'} ${fontSize}px "Plus Jakarta Sans", "Noto Sans Bengali", system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    const maxTextW = Math.max(40, w - padX * 2);
    const paragraphs = (s.textBox.text || '').replace(/\r/g, '').split('\n');
    let curY = y + padY;

    for (const para of paragraphs) {
      if (!para) {
        curY += lineHeight;
        continue;
      }
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxTextW && line) {
          ctx.fillText(line, x + padX, curY);
          curY += lineHeight;
          line = word;
        } else {
          line = test;
        }
      }
      if (line) {
        ctx.fillText(line, x + padX, curY);
        curY += lineHeight;
      }
    }
    ctx.restore();
    return;
  }

  if (s.kind === 'stamp' && s.src) {
    const x = s.x ?? 350;
    const y = s.y ?? 200;
    const w = s.w ?? 260;
    const h = s.h ?? 220;
    const img = getCachedImage(s.src, onAsyncLoad);
    if (img) {
      ctx.save();
      if (s.opacity !== undefined) ctx.globalAlpha = s.opacity;
      applyTransforms({ x, y, w, h });
      ctx.drawImage(img, x, y, w, h);
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }
    return;
  }

  const pts = s.points;
  if (!pts.length) return;

  ctx.save();
  applyTransforms(getStrokeBounds(s, boardW, boardH));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.fill && s.fill !== 'transparent' ? s.fill : 'transparent';
  ctx.lineWidth = s.width;

  const baseAlpha = s.opacity ?? 1;
  if (s.glow) {
    // Luminous shimmering highlight ("jol jol kore")
    const pulse = 0.45 + glowPulse * 0.55;
    ctx.globalAlpha = (0.28 + glowPulse * 0.34) * baseAlpha;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 14 + glowPulse * 18;
    ctx.lineWidth = s.width * (1 + pulse * 0.08);
  } else {
    ctx.globalAlpha = (s.highlight ? 0.34 : s.kind === 'brush' ? 0.65 : 1) * baseAlpha;
  }

  if (s.kind === 'shape' && s.shape) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];

    if (s.rough) {
      const rand = seededRand(hashId(s.id));
      ctx.beginPath();
      switch (s.shape) {
        case 'line':
        case 'dotted':
          if (s.shape === 'dotted') ctx.setLineDash([Math.max(5, s.width * 2), Math.max(5, s.width * 2)]);
          roughLine(ctx, a[0], a[1], b[0], b[1], rand, s.shape === 'dotted' ? 1 : 2);
          break;
        case 'arrow':
        case 'darrow': {
          roughLine(ctx, a[0], a[1], b[0], b[1], rand, 2);
          const ang = Math.atan2(dy, dx);
          const L = 12 + s.width * 2;
          roughLine(ctx, b[0], b[1], b[0] + L * Math.cos(ang + 2.62), b[1] + L * Math.sin(ang + 2.62), rand, 2);
          roughLine(ctx, b[0], b[1], b[0] + L * Math.cos(ang - 2.62), b[1] + L * Math.sin(ang - 2.62), rand, 2);
          if (s.shape === 'darrow') {
            roughLine(ctx, a[0], a[1], a[0] - L * Math.cos(ang + 2.62), a[1] - L * Math.sin(ang + 2.62), rand, 2);
            roughLine(ctx, a[0], a[1], a[0] - L * Math.cos(ang - 2.62), a[1] - L * Math.sin(ang - 2.62), rand, 2);
          }
          break;
        }
        case 'rect': {
          if (s.fill && s.fill !== 'transparent') {
            ctx.fillRect(a[0], a[1], dx, dy);
          }
          roughLine(ctx, a[0], a[1], b[0], a[1], rand);
          roughLine(ctx, b[0], a[1], b[0], b[1], rand);
          roughLine(ctx, b[0], b[1], a[0], b[1], rand);
          roughLine(ctx, a[0], b[1], a[0], a[1], rand);
          ctx.stroke();
          ctx.restore();
          return;
        }
        case 'tri': {
          const topX = (a[0] + b[0]) / 2;
          if (s.fill && s.fill !== 'transparent') {
            ctx.moveTo(topX, a[1]);
            ctx.lineTo(b[0], b[1]);
            ctx.lineTo(a[0], b[1]);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
          }
          roughLine(ctx, topX, a[1], b[0], b[1], rand);
          roughLine(ctx, b[0], b[1], a[0], b[1], rand);
          roughLine(ctx, a[0], b[1], topX, a[1], rand);
          ctx.stroke();
          ctx.restore();
          return;
        }
        case 'circle':
        case 'ellipse': {
          const cx = s.shape === 'circle' ? a[0] : (a[0] + b[0]) / 2;
          const cy = s.shape === 'circle' ? a[1] : (a[1] + b[1]) / 2;
          const rx = s.shape === 'circle' ? Math.hypot(dx, dy) : Math.max(2, Math.abs(dx) / 2);
          const ry = s.shape === 'circle' ? Math.hypot(dx, dy) : Math.max(2, Math.abs(dy) / 2);
          if (s.fill && s.fill !== 'transparent') {
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
          }
          for (let pass = 0; pass < 2; pass++) {
            const steps = 28;
            for (let i = 0; i <= steps; i++) {
              const t = (i / steps) * Math.PI * 2;
              const jx = (rand() - 0.5) * Math.min(3.5, rx * 0.04);
              const jy = (rand() - 0.5) * Math.min(3.5, ry * 0.04);
              const px = cx + (rx + jx) * Math.cos(t);
              const py = cy + (ry + jy) * Math.sin(t);
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
          ctx.restore();
          return;
        }
        case 'star': {
          const cx = (a[0] + b[0]) / 2;
          const cy = (a[1] + b[1]) / 2;
          const rx = Math.max(4, Math.abs(dx) / 2);
          const ry = Math.max(4, Math.abs(dy) / 2);
          const innerRatio = 0.45;
          const verts: Array<[number, number]> = [];
          for (let i = 0; i < 10; i++) {
            const ang = -Math.PI / 2 + (i * Math.PI) / 5;
            const mult = i % 2 === 0 ? 1 : innerRatio;
            verts.push([cx + rx * mult * Math.cos(ang), cy + ry * mult * Math.sin(ang)]);
          }
          const hasCustomFill = Boolean(s.fill && s.fill !== 'transparent');
          if (hasCustomFill) {
            ctx.fillStyle = s.fill!;
          } else {
            const grad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
            grad.addColorStop(0, '#fde047');
            grad.addColorStop(0.55, '#facc15');
            grad.addColorStop(1, '#f59e0b');
            ctx.fillStyle = grad;
            ctx.strokeStyle = '#b45309';
          }
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.moveTo(verts[0][0], verts[0][1]);
          for (let i = 1; i < verts.length; i++) ctx.lineTo(verts[i][0], verts[i][1]);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          for (let i = 0; i < verts.length; i++) {
            const p0 = verts[i];
            const p1 = verts[(i + 1) % verts.length];
            roughLine(ctx, p0[0], p0[1], p1[0], p1[1], rand);
          }
          ctx.stroke();
          ctx.restore();
          return;
        }
        default:
          break;
      }
      if (['line', 'dotted', 'arrow', 'darrow'].includes(s.shape)) {
        ctx.stroke();
        ctx.restore();
        return;
      }
    }

    ctx.beginPath();
    if (['rect', 'tri', 'rtri', 'para', 'trap'].includes(s.shape)) {
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'square';
      ctx.miterLimit = 10;
    } else if (s.shape === 'star') {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
    } else if (['line', 'dotted'].includes(s.shape)) {
      ctx.lineCap = 'butt';
    }
    switch (s.shape) {
      case 'line':
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        break;
      case 'dotted':
        ctx.setLineDash([Math.max(5, s.width * 2), Math.max(5, s.width * 2)]);
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        break;
      case 'arrow':
      case 'darrow': {
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        const ang = Math.atan2(dy, dx);
        const L = 11 + s.width * 2;
        ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] + L * Math.cos(ang + 2.65), b[1] + L * Math.sin(ang + 2.65));
        ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] + L * Math.cos(ang - 2.65), b[1] + L * Math.sin(ang - 2.65));
        if (s.shape === 'darrow') {
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(a[0] - L * Math.cos(ang + 2.65), a[1] - L * Math.sin(ang + 2.65));
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(a[0] - L * Math.cos(ang - 2.65), a[1] - L * Math.sin(ang - 2.65));
        }
        break;
      }
      case 'wave': {
        const len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const amp = Math.min(26, Math.max(8, len * 0.08));
        const waves = Math.max(2, Math.round(len / 48));
        const steps = Math.max(24, waves * 16);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const lx = t * len;
          const ly = Math.sin(t * waves * Math.PI * 2) * amp;
          const wx = a[0] + lx * Math.cos(ang) - ly * Math.sin(ang);
          const wy = a[1] + lx * Math.sin(ang) + ly * Math.cos(ang);
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        break;
      }
      case 'rect':
        ctx.rect(a[0], a[1], dx, dy);
        break;
      case 'ellipse':
        ctx.ellipse(
          (a[0] + b[0]) / 2,
          (a[1] + b[1]) / 2,
          Math.abs(dx) / 2,
          Math.abs(dy) / 2,
          0,
          0,
          Math.PI * 2
        );
        break;
      case 'circle':
        ctx.arc(a[0], a[1], Math.hypot(dx, dy), 0, Math.PI * 2);
        break;
      case 'tri':
        ctx.moveTo((a[0] + b[0]) / 2, a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.lineTo(a[0], b[1]);
        ctx.closePath();
        break;
      case 'rtri':
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(a[0], b[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.closePath();
        break;
      case 'para': {
        const skew = dx * 0.22;
        ctx.moveTo(a[0] + skew, a[1]);
        ctx.lineTo(b[0], a[1]);
        ctx.lineTo(b[0] - skew, b[1]);
        ctx.lineTo(a[0], b[1]);
        ctx.closePath();
        break;
      }
      case 'trap': {
        const inset = dx * 0.2;
        ctx.moveTo(a[0] + inset, a[1]);
        ctx.lineTo(b[0] - inset, a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.lineTo(a[0], b[1]);
        ctx.closePath();
        break;
      }
      case 'star': {
        const cx = (a[0] + b[0]) / 2;
        const cy = (a[1] + b[1]) / 2;
        const rx = Math.max(4, Math.abs(dx) / 2);
        const ry = Math.max(4, Math.abs(dy) / 2);
        const innerRatio = 0.45;
        for (let i = 0; i < 10; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const mult = i % 2 === 0 ? 1 : innerRatio;
          const vx = cx + rx * mult * Math.cos(ang);
          const vy = cy + ry * mult * Math.sin(ang);
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        if (!s.fill || s.fill === 'transparent') {
          const grad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
          grad.addColorStop(0, '#fde047');
          grad.addColorStop(0.55, '#facc15');
          grad.addColorStop(1, '#f59e0b');
          ctx.fillStyle = grad;
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = Math.max(1.8, Math.min(3.2, s.width));
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          return;
        }
        break;
      }
      default:
        break;
    }

    if (
      s.fill &&
      s.fill !== 'transparent' &&
      !['line', 'arrow', 'darrow', 'dotted', 'wave'].includes(s.shape)
    ) {
      ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (s.kind === 'calligraphy') {
    const nib = Math.max(4, s.width * 2.2);
    const ox = nib * 0.55;
    const oy = -nib * 0.45;
    ctx.fillStyle = s.color;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      ctx.beginPath();
      ctx.moveTo(p0[0] - ox, p0[1] - oy);
      ctx.lineTo(p0[0] + ox, p0[1] + oy);
      ctx.lineTo(p1[0] + ox, p1[1] + oy);
      ctx.lineTo(p1[0] - ox, p1[1] - oy);
      ctx.closePath();
      ctx.fill();
    }
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0] - ox, pts[0][1] - oy);
      ctx.lineTo(pts[0][0] + ox, pts[0][1] + oy);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (s.kind === 'soft' && pts.length > 1) {
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const w = p1[2] ?? s.width;
      ctx.beginPath();
      ctx.lineWidth = w;
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const drawPath = () => {
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[0][0] + 0.1, pts[0][1] + 0.1);
    } else if (pts.length === 2) {
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[1][0], pts[1][1]);
    } else {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i][0] + pts[i + 1][0]) / 2;
        const midY = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last[0], last[1]);
    }
  };

  drawPath();
  ctx.stroke();

  // Inner bright core for glowing highlighter so it genuinely shines
  if (s.glow) {
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.52 + glowPulse * 0.35;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, s.width * 0.24);
    drawPath();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawAllStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: InkStroke[],
  boardW = 1000,
  boardH = 700,
  selectedId?: string | null,
  onAsyncLoad?: () => void,
  glowPulse = 0.65
) {
  for (const s of strokes) {
    drawStroke(ctx, s, boardW, boardH, onAsyncLoad, glowPulse);
    if (selectedId && s.id === selectedId) {
      const b = getStrokeBounds(s, boardW, boardH);
      if (b) {
        ctx.save();
        ctx.strokeStyle = '#7c1627';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
        ctx.fillStyle = '#ffffff';
        ctx.setLineDash([]);
        const corners: [number, number][] = [
          [b.x - 6, b.y - 6],
          [b.x + b.w + 6, b.y - 6],
          [b.x - 6, b.y + b.h + 6],
          [b.x + b.w + 6, b.y + b.h + 6],
        ];
        for (const [cx, cy] of corners) {
          ctx.beginPath();
          ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (s.locked) {
          ctx.fillStyle = '#7c1627';
          ctx.fillRect(b.x + b.w - 44, b.y - 22, 48, 16);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('LOCKED', b.x + b.w - 20, b.y - 11);
        }
        ctx.restore();
      }
    }
  }
}

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getStrokeBounds(
  s: InkStroke,
  boardW = 1000,
  boardH = 700
): Bounds | null {
  if (s.kind === 'axes') {
    return { x: 12, y: 12, w: boardW - 24, h: boardH - 24 };
  }
  if (s.kind === 'stamp') {
    return {
      x: s.x ?? 350,
      y: s.y ?? 200,
      w: s.w ?? 260,
      h: s.h ?? 220,
    };
  }
  if (!s.points.length) return null;
  if (s.kind === 'shape' && s.shape === 'circle' && s.points.length >= 2) {
    const a = s.points[0];
    const b = s.points[s.points.length - 1];
    const r = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { x: a[0] - r, y: a[1] - r, w: r * 2, h: r * 2 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of s.points) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }
  return {
    x: Math.max(-50, minX),
    y: Math.max(-50, minY),
    w: Math.max(10, Math.min(boardW + 100, maxX - minX)),
    h: Math.max(10, Math.min(boardH + 100, maxY - minY)),
  };
}

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

export function hitTestResizeHandle(
  s: InkStroke,
  pt: InkPoint,
  radius = 16
): ResizeCorner | null {
  if (s.kind !== 'stamp') return null;
  const x = s.x ?? 350;
  const y = s.y ?? 200;
  const w = s.w ?? 260;
  const h = s.h ?? 220;
  const corners: Array<[ResizeCorner, number, number]> = [
    ['nw', x - 6, y - 6],
    ['ne', x + w + 6, y - 6],
    ['sw', x - 6, y + h + 6],
    ['se', x + w + 6, y + h + 6],
  ];
  for (const [id, cx, cy] of corners) {
    if (Math.hypot(pt[0] - cx, pt[1] - cy) <= radius) return id;
  }
  return null;
}

export function resizeStamp(
  orig: InkStroke,
  corner: ResizeCorner,
  pt: InkPoint,
  keepAspect = true
): InkStroke {
  const ox = orig.x ?? 350;
  const oy = orig.y ?? 200;
  const ow = Math.max(24, orig.w ?? 260);
  const oh = Math.max(24, orig.h ?? 220);
  const aspect = ow / oh;

  let nx = ox;
  let ny = oy;
  let nw = ow;
  let nh = oh;

  if (corner === 'se') {
    nw = Math.max(28, pt[0] - ox);
    nh = keepAspect ? nw / aspect : Math.max(28, pt[1] - oy);
  } else if (corner === 'ne') {
    nw = Math.max(28, pt[0] - ox);
    nh = keepAspect ? nw / aspect : Math.max(28, oy + oh - pt[1]);
    ny = oy + oh - nh;
  } else if (corner === 'sw') {
    nw = Math.max(28, ox + ow - pt[0]);
    nh = keepAspect ? nw / aspect : Math.max(28, pt[1] - oy);
    nx = ox + ow - nw;
  } else {
    nw = Math.max(28, ox + ow - pt[0]);
    nh = keepAspect ? nw / aspect : Math.max(28, oy + oh - pt[1]);
    nx = ox + ow - nw;
    ny = oy + oh - nh;
  }

  return {
    ...orig,
    x: Math.round(nx),
    y: Math.round(ny),
    w: Math.round(Math.max(28, nw)),
    h: Math.round(Math.max(28, nh)),
  };
}

export function rectIntersectsStroke(
  s: InkStroke,
  rect: { x: number; y: number; w: number; h: number },
  boardW = 1000,
  boardH = 700
): boolean {
  const rx1 = Math.min(rect.x, rect.x + rect.w);
  const ry1 = Math.min(rect.y, rect.y + rect.h);
  const rx2 = Math.max(rect.x, rect.x + rect.w);
  const ry2 = Math.max(rect.y, rect.y + rect.h);

  if (s.kind === 'axes') {
    return rx2 - rx1 > 32 && ry2 - ry1 > 32;
  }

  const b = getStrokeBounds(s, boardW, boardH);
  if (!b) return false;
  return !(b.x + b.w < rx1 || b.x > rx2 || b.y + b.h < ry1 || b.y > ry2);
}

export function hitTestStroke(
  s: InkStroke,
  pt: InkPoint,
  tolerance = 14,
  boardW = 1000,
  boardH = 700
): boolean {
  if (s.kind === 'axes') {
    const cx = boardW / 2;
    const cy = boardH / 2;
    return Math.abs(pt[0] - cx) <= tolerance + 10 || Math.abs(pt[1] - cy) <= tolerance + 10;
  }
  if (s.kind === 'stamp') {
    const x = s.x ?? 350;
    const y = s.y ?? 200;
    const w = Math.max(s.textBox ? 90 : 20, s.w ?? 260);
    let h = Math.max(s.textBox ? 40 : 20, s.h ?? 220);
    if (s.textBox) {
      const fs = Math.max(12, Math.min(96, s.textBox.fontSize || 22));
      const paras = (s.textBox.text || '').replace(/\r/g, '').split('\n');
      const charsPerLine = Math.max(6, Math.floor((w - 20) / (fs * 0.56)));
      const estLines = paras.reduce((acc, p) => acc + Math.max(1, Math.ceil(p.length / charsPerLine)), 0);
      h = Math.max(h, estLines * fs * 1.42 + 20);
    }
    const pad = s.textBox ? Math.max(16, tolerance) : 8;
    let tx = pt[0];
    let ty = pt[1];
    if (s.rotation) {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const rad = (-s.rotation * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      tx = cx + (pt[0] - cx) * cos - (pt[1] - cy) * sin;
      ty = cy + (pt[0] - cx) * sin + (pt[1] - cy) * cos;
    }
    return tx >= x - pad && tx <= x + w + pad && ty >= y - pad && ty <= y + h + pad;
  }
  if (s.kind === 'shape' && s.points.length >= 2) {
    const a = s.points[0];
    const b = s.points[s.points.length - 1];
    if (s.shape === 'line' || s.shape === 'arrow' || s.shape === 'darrow' || s.shape === 'dotted' || s.shape === 'wave') {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1) return Math.hypot(pt[0] - a[0], pt[1] - a[1]) <= tolerance;
      const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq));
      const px = a[0] + t * dx;
      const py = a[1] + t * dy;
      return Math.hypot(pt[0] - px, pt[1] - py) <= tolerance + s.width;
    }
    const bounds = getStrokeBounds(s);
    if (!bounds) return false;
    return (
      pt[0] >= bounds.x - tolerance &&
      pt[0] <= bounds.x + bounds.w + tolerance &&
      pt[1] >= bounds.y - tolerance &&
      pt[1] <= bounds.y + bounds.h + tolerance
    );
  }
  for (const p of s.points) {
    if (Math.hypot(p[0] - pt[0], p[1] - pt[1]) <= tolerance + s.width * 0.5) {
      return true;
    }
  }
  return false;
}

export function translateStroke(s: InkStroke, dx: number, dy: number): InkStroke {
  if (s.kind === 'stamp') {
    return { ...s, x: (s.x ?? 350) + dx, y: (s.y ?? 200) + dy };
  }
  return {
    ...s,
    points: s.points.map(([x, y, w]) =>
      w !== undefined ? [x + dx, y + dy, w] : [x + dx, y + dy]
    ),
  };
}

export function flipStroke(s: InkStroke, axis: 'x' | 'y'): InkStroke {
  return axis === 'x' ? { ...s, flipX: !s.flipX } : { ...s, flipY: !s.flipY };
}

export function rotateStroke90(s: InkStroke): InkStroke {
  return { ...s, rotation: ((s.rotation || 0) + 90) % 360 };
}

export interface SnapResult {
  dx: number;
  dy: number;
  guideX: number | null;
  guideY: number | null;
}

/**
 * Excalidraw-inspired smart alignment & center snapping while dragging objects.
 */
export function computeSnapGuides(
  moving: InkStroke,
  others: InkStroke[],
  boardW = 1000,
  boardH = 700,
  threshold = 7
): SnapResult {
  const mb = getStrokeBounds(moving, boardW, boardH);
  if (!mb) return { dx: 0, dy: 0, guideX: null, guideY: null };

  const mCx = mb.x + mb.w / 2;
  const mCy = mb.y + mb.h / 2;
  const targetsX = [boardW / 2];
  const targetsY = [boardH / 2];

  for (const o of others) {
    if (o.id === moving.id) continue;
    const ob = getStrokeBounds(o, boardW, boardH);
    if (!ob) continue;
    targetsX.push(ob.x, ob.x + ob.w / 2, ob.x + ob.w);
    targetsY.push(ob.y, ob.y + ob.h / 2, ob.y + ob.h);
  }

  let bestDx = 0;
  let guideX: number | null = null;
  let minDiffX = threshold;
  for (const tx of targetsX) {
    const candidates = [mb.x, mCx, mb.x + mb.w];
    for (const c of candidates) {
      const diff = tx - c;
      if (Math.abs(diff) < minDiffX) {
        minDiffX = Math.abs(diff);
        bestDx = diff;
        guideX = tx;
      }
    }
  }

  let bestDy = 0;
  let guideY: number | null = null;
  let minDiffY = threshold;
  for (const ty of targetsY) {
    const candidates = [mb.y, mCy, mb.y + mb.h];
    for (const c of candidates) {
      const diff = ty - c;
      if (Math.abs(diff) < minDiffY) {
        minDiffY = Math.abs(diff);
        bestDy = diff;
        guideY = ty;
      }
    }
  }

  return { dx: bestDx, dy: bestDy, guideX, guideY };
}

export function svgToDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/**
 * Lightweight geometric recognizer: snaps rough freehand closed shapes
 * (circle/ellipse/rectangle) or nearly-straight lines into crisp shapes.
 */
export function recognizeAutoShape(
  points: InkPoint[]
): { shape: ShapeKind; pts: InkPoint[] } | null {
  if (points.length < 10) return null;

  const first = points[0];
  const last = points[points.length - 1];
  let pathLen = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (i > 0) pathLen += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
  }

  const w = maxX - minX;
  const h = maxY - minY;
  const diag = Math.hypot(w, h);
  if (diag < 38) return null;

  const direct = Math.hypot(last[0] - first[0], last[1] - first[1]);

  if (direct > diag * 0.85 && pathLen < direct * 1.12) {
    let x2 = last[0];
    let y2 = last[1];
    // Xournal++ style angle snapping (within 7 deg of horizontal/vertical)
    const angDeg = Math.abs((Math.atan2(y2 - first[1], x2 - first[0]) * 180) / Math.PI);
    if (angDeg < 7 || angDeg > 173) y2 = first[1];
    else if (Math.abs(angDeg - 90) < 7) x2 = first[0];
    return { shape: 'line', pts: [[first[0], first[1]], [x2, y2]] };
  }

  if (direct < Math.max(38, diag * 0.28)) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = Math.max(10, w / 2);
    const ry = Math.max(10, h / 2);
    let errSum = 0;
    for (const [x, y] of points) {
      const normDist = Math.hypot((x - cx) / rx, (y - cy) / ry);
      errSum += Math.abs(normDist - 1);
    }
    const meanEllipseErr = errSum / points.length;
    if (meanEllipseErr < 0.16) {
      const ratio = rx / ry;
      if (ratio > 0.82 && ratio < 1.22) {
        const r = (rx + ry) / 2;
        return { shape: 'circle', pts: [[cx, cy], [cx + r, cy]] };
      }
      return { shape: 'ellipse', pts: [[minX, minY], [maxX, maxY]] };
    }

    let edgeHits = 0;
    const tol = Math.max(12, diag * 0.08);
    for (const [x, y] of points) {
      const nearEdge =
        Math.abs(x - minX) < tol ||
        Math.abs(x - maxX) < tol ||
        Math.abs(y - minY) < tol ||
        Math.abs(y - maxY) < tol;
      if (nearEdge) edgeHits++;
    }
    if (edgeHits / points.length > 0.82) {
      return { shape: 'rect', pts: [[minX, minY], [maxX, maxY]] };
    }

    // Triangle detection: 3 sharp corners along closed contour
    const step = Math.max(2, Math.floor(points.length / 24));
    let corners = 0;
    for (let i = step; i < points.length - step; i += step) {
      const a = points[i - step];
      const b = points[i];
      const c = points[i + step];
      const v1x = a[0] - b[0];
      const v1y = a[1] - b[1];
      const v2x = c[0] - b[0];
      const v2y = c[1] - b[1];
      const m1 = Math.hypot(v1x, v1y);
      const m2 = Math.hypot(v2x, v2y);
      if (m1 < 6 || m2 < 6) continue;
      const cosA = (v1x * v2x + v1y * v2y) / (m1 * m2);
      if (cosA > -0.35 && cosA < 0.65) corners++;
    }
    if (corners >= 2 && corners <= 4 && meanEllipseErr >= 0.16 && edgeHits / points.length < 0.72) {
      return { shape: 'tri', pts: [[minX, minY], [maxX, maxY]] };
    }
  }

  return null;
}

export function buildStampAsset(
  preset: StampPreset,
  noteText = 'Key point!'
): { src: string; w: number; h: number; label: string } {
  const safe = noteText
    .slice(0, 42)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  switch (preset) {
    case 'star':
      return {
        label: 'Star',
        w: 58,
        h: 58,
        src: svgToDataUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><polygon points="32,4 40,22 60,24 45,38 49,58 32,48 15,58 19,38 4,24 24,22" fill="#facc15" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/></svg>`
        ),
      };
    case 'check':
      return {
        label: 'Correct',
        w: 56,
        h: 56,
        src: svgToDataUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" fill="#dcfce7" stroke="#15803d" stroke-width="3"/><path d="M16 29 L24 37 L40 19" fill="none" stroke="#15803d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        ),
      };
    case 'cross':
      return {
        label: 'Wrong',
        w: 56,
        h: 56,
        src: svgToDataUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" fill="#fee2e2" stroke="#dc2626" stroke-width="3"/><path d="M19 19 L37 37 M37 19 L19 37" fill="none" stroke="#dc2626" stroke-width="5" stroke-linecap="round"/></svg>`
        ),
      };
    case 'question':
      return {
        label: 'Review',
        w: 56,
        h: 56,
        src: svgToDataUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" fill="#eff6ff" stroke="#1d4ed8" stroke-width="3"/><text x="28" y="37" text-anchor="middle" font-size="28" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" fill="#1d4ed8">?</text></svg>`
        ),
      };
    case 'exam_tip':
      return {
        label: 'Exam Tip',
        w: 128,
        h: 44,
        src: svgToDataUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="44" viewBox="0 0 128 44"><rect x="2" y="2" width="124" height="40" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/><text x="64" y="27" text-anchor="middle" font-size="13" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" fill="#92400e">EXAM TIP</text></svg>`
        ),
      };
    case 'sticky':
    default:
      return {
        label: 'Sticky Note',
        w: 185,
        h: 92,
        src: svgToDataUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="185" height="92" viewBox="0 0 185 92"><rect x="2" y="2" width="181" height="88" rx="6" fill="#fef08a" stroke="#eab308" stroke-width="2"/><rect x="2" y="2" width="181" height="18" rx="4" fill="#fde047"/><text x="12" y="48" font-size="13" font-family="Plus Jakarta Sans,sans-serif" font-weight="600" fill="#422006">${safe}</text></svg>`
        ),
      };
  }
}

/**
 * Partial / Pixel Eraser: splits a freehand stroke around (pt, radius)
 * so only the rubbed portion disappears while untouched ends remain.
 */
export function erasePartialStroke(
  s: InkStroke,
  pt: InkPoint,
  radius: number,
  makeId: () => string
): InkStroke[] {
  if (s.locked) return [s];
  if (s.kind === 'stamp' || s.kind === 'axes' || s.kind === 'shape') {
    return [s];
  }
  const pts = s.points;
  if (!pts.length) return [];

  const effR = radius + s.width * 0.45;
  let anyRemoved = false;

  // Subdivide sparse segments so fast swipes erase cleanly in the middle
  const dense: InkPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    if (i > 0) {
      const prev = pts[i - 1];
      const dist = Math.hypot(a[0] - prev[0], a[1] - prev[1]);
      if (dist > 6) {
        const steps = Math.min(20, Math.ceil(dist / 5));
        for (let k = 1; k < steps; k++) {
          const t = k / steps;
          const interpW =
            prev[2] !== undefined && a[2] !== undefined
              ? prev[2] + (a[2] - prev[2]) * t
              : undefined;
          dense.push(
            interpW !== undefined
              ? [prev[0] + (a[0] - prev[0]) * t, prev[1] + (a[1] - prev[1]) * t, interpW]
              : [prev[0] + (a[0] - prev[0]) * t, prev[1] + (a[1] - prev[1]) * t]
          );
        }
      }
    }
    dense.push(a);
  }

  const segments: InkPoint[][] = [];
  let cur: InkPoint[] = [];
  for (const p of dense) {
    if (Math.hypot(p[0] - pt[0], p[1] - pt[1]) <= effR) {
      anyRemoved = true;
      if (cur.length >= 2) segments.push(cur);
      cur = [];
    } else {
      cur.push(p);
    }
  }
  if (cur.length >= 2) segments.push(cur);

  if (!anyRemoved) return [s];
  if (!segments.length) return [];
  return segments.map((seg, idx) => ({
    ...s,
    id: idx === 0 ? s.id : makeId(),
    points: seg,
  }));
}

export function pointInPolygon(pt: InkPoint, poly: InkPoint[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > pt[1] !== yj > pt[1] &&
      pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function strokeInPolygon(
  s: InkStroke,
  poly: InkPoint[],
  boardW = 1000,
  boardH = 700
): boolean {
  if (poly.length < 3 || s.kind === 'axes') return false;
  if (s.kind === 'stamp' || s.kind === 'shape') {
    const b = getStrokeBounds(s, boardW, boardH);
    if (!b) return false;
    const samplePts: InkPoint[] = [
      [b.x + b.w / 2, b.y + b.h / 2],
      [b.x, b.y],
      [b.x + b.w, b.y],
      [b.x, b.y + b.h],
      [b.x + b.w, b.y + b.h],
    ];
    return samplePts.some((p) => pointInPolygon(p, poly));
  }
  if (!s.points.length) return false;
  let hits = 0;
  const stride = Math.max(1, Math.floor(s.points.length / 20));
  let checked = 0;
  for (let i = 0; i < s.points.length; i += stride) {
    checked++;
    if (pointInPolygon(s.points[i], poly)) hits++;
  }
  return checked > 0 && hits / checked >= 0.35;
}

export function getMultiBounds(
  list: InkStroke[],
  boardW = 1000,
  boardH = 700
): Bounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of list) {
    const b = getStrokeBounds(s, boardW, boardH);
    if (!b) continue;
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.w > maxX) maxX = b.x + b.w;
    if (b.y + b.h > maxY) maxY = b.y + b.h;
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, w: Math.max(12, maxX - minX), h: Math.max(12, maxY - minY) };
}

export function scaleStrokeAround(
  s: InkStroke,
  cx: number,
  cy: number,
  factor: number
): InkStroke {
  if (s.kind === 'stamp') {
    const nx = cx + ((s.x ?? 0) - cx) * factor;
    const ny = cy + ((s.y ?? 0) - cy) * factor;
    return {
      ...s,
      x: Math.round(nx),
      y: Math.round(ny),
      w: Math.max(24, Math.round((s.w ?? 200) * factor)),
      h: Math.max(24, Math.round((s.h ?? 200) * factor)),
    };
  }
  if (s.kind === 'axes') return s;
  return {
    ...s,
    width: Math.max(1, s.width * factor),
    points: s.points.map(([x, y, w]) => {
      const nx = cx + (x - cx) * factor;
      const ny = cy + (y - cy) * factor;
      return w !== undefined ? [nx, ny, Math.max(1, w * factor)] : [nx, ny];
    }),
  };
}

/**
 * Renders selected strokes (or all non-axes strokes) cropped tightly onto
 * a high-contrast white PNG base64 string for accurate Handwriting/Math OCR.
 */
export function renderStrokesToPngBase64(
  list: InkStroke[],
  boardW = 1000,
  boardH = 700
): string | null {
  const usable = list.filter((s) => s.kind !== 'axes');
  if (!usable.length) return null;
  const b = getMultiBounds(usable, boardW, boardH);
  if (!b) return null;

  const pad = 28;
  const srcW = Math.max(60, b.w + pad * 2);
  const srcH = Math.max(60, b.h + pad * 2);
  const maxDim = 1280;
  const scale = Math.min(2, maxDim / Math.max(srcW, srcH));

  const cv = document.createElement('canvas');
  cv.width = Math.max(120, Math.round(srcW * scale));
  cv.height = Math.max(120, Math.round(srcH * scale));
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.scale(scale, scale);
  ctx.translate(-(b.x - pad), -(b.y - pad));

  for (const s of usable) {
    // Force dark crisp ink if stroke was written in chalk white on dark chalkboard
    const colorHex = (s.color || '').toLowerCase();
    const highContrast =
      colorHex === '#ffffff' || colorHex === '#f8fafc' || colorHex === '#e2e8f0'
        ? { ...s, color: '#0f172a' }
        : s;
    drawStroke(ctx, highContrast, boardW, boardH);
  }

  const dataUrl = cv.toDataURL('image/png');
  return dataUrl.split(',')[1] || null;
}

/**
 * Fast, compact JPEG crop of selected handwriting strokes for low-latency
 * Bangla/English text-only OCR (typically 5–10x smaller payload than PNG).
 */
export function renderStrokesToJpegBase64(
  list: InkStroke[],
  boardW = 1000,
  boardH = 700,
  maxDim = 768,
  quality = 0.78
): string | null {
  const usable = list.filter((s) => s.kind !== 'axes');
  if (!usable.length) return null;
  const b = getMultiBounds(usable, boardW, boardH);
  if (!b) return null;

  const pad = 20;
  const srcW = Math.max(48, b.w + pad * 2);
  const srcH = Math.max(48, b.h + pad * 2);
  const scale = Math.min(1.5, maxDim / Math.max(srcW, srcH));

  const cv = document.createElement('canvas');
  cv.width = Math.max(96, Math.round(srcW * scale));
  cv.height = Math.max(96, Math.round(srcH * scale));
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.scale(scale, scale);
  ctx.translate(-(b.x - pad), -(b.y - pad));

  for (const s of usable) {
    const colorHex = (s.color || '').toLowerCase();
    const highContrast =
      colorHex === '#ffffff' || colorHex === '#f8fafc' || colorHex === '#e2e8f0'
        ? { ...s, color: '#0f172a' }
        : s;
    drawStroke(ctx, highContrast, boardW, boardH);
  }

  const dataUrl = cv.toDataURL('image/jpeg', quality);
  return dataUrl.split(',')[1] || null;
}
