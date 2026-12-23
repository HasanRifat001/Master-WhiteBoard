import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  PanelLeft,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { BOARD_W, EraserMode, InkStroke, LessonItem, ShapeKind, StampPreset, ToolMode } from '../types';
import { pdfjsLib } from '../lib/exportEngine';
import { InkCanvas } from './InkCanvas';
import { drawAllStrokes } from '../lib/inkEngine';
import { Translations } from '../i18n';

interface PdfViewerProps {
  item: LessonItem;
  pageInkMap: Record<number, InkStroke[]>;
  mode: ToolMode;
  eraserMode?: EraserMode;
  color: string;
  fillColor: string;
  strokeSize: number;
  strokeOpacity?: number;
  roughStyle?: boolean;
  shape: ShapeKind;
  stampPreset?: StampPreset;
  autoShape?: boolean;
  zoom: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdatePageInk: (pageNum: number, strokes: InkStroke[]) => void;
  onCommitHistory: (pageNum: number, prev: InkStroke[]) => void;
  t: Translations;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  item,
  pageInkMap,
  mode,
  eraserMode,
  color,
  fillColor,
  strokeSize,
  strokeOpacity = 1,
  roughStyle = false,
  shape,
  stampPreset,
  autoShape,
  zoom,
  selectedId,
  onSelect,
  onUpdatePageInk,
  onCommitHistory,
  t,
}) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [hiddenPages, setHiddenPages] = useState<number[]>([]);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [manageMode, setManageMode] = useState(false);
  const [activePage, setActivePage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showThumbs, setShowThumbs] = useState(true);
  const [pageRatio, setPageRatio] = useState(0.75); // h / w
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    setActivePage(1);
    setHiddenPages([]);
    setRotations({});
    setManageMode(false);

    (async () => {
      try {
        if (!item.blob) throw new Error('No PDF data');
        const buf = await item.blob.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: buf }).promise;
        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setPageOrder(Array.from({ length: doc.numPages }, (_, i) => i + 1));
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [item.id, item.blob]);

  const activeRotation = rotations[activePage] || 0;

  useEffect(() => {
    if (!pdfDoc || !mainCanvasRef.current) return;
    let cancelled = false;
    (async () => {
      const page = await pdfDoc.getPage(activePage);
      if (cancelled) return;
      const baseVp = page.getViewport({ scale: 1, rotation: activeRotation });
      const targetW = 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = (targetW / baseVp.width) * dpr;
      const vp = page.getViewport({ scale, rotation: activeRotation });
      setPageRatio(baseVp.height / baseVp.width);

      const cv = mainCanvasRef.current;
      if (!cv) return;
      cv.width = vp.width;
      cv.height = vp.height;
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas: cv }).promise;
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, activePage, activeRotation]);

  const visibleOrder = pageOrder.filter((p) => !hiddenPages.includes(p));
  const activeIdx = Math.max(0, visibleOrder.indexOf(activePage));

  const movePage = (pageNum: number, delta: -1 | 1) => {
    setPageOrder((prev) => {
      const vis = prev.filter((p) => !hiddenPages.includes(p));
      const vi = vis.indexOf(pageNum);
      const targetVi = vi + delta;
      if (vi < 0 || targetVi < 0 || targetVi >= vis.length) return prev;
      const swapNum = vis[targetVi];
      const next = [...prev];
      const a = next.indexOf(pageNum);
      const b = next.indexOf(swapNum);
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
  };

  const deletePageFromDeck = (pageNum: number) => {
    if (visibleOrder.length <= 1) return;
    setHiddenPages((prev) => (prev.includes(pageNum) ? prev : [...prev, pageNum]));
    if (activePage === pageNum) {
      const remaining = visibleOrder.filter((p) => p !== pageNum);
      if (remaining[0]) setActivePage(remaining[0]);
    }
  };

  const rotateActive = () => {
    setRotations((prev) => ({
      ...prev,
      [activePage]: ((prev[activePage] || 0) + 90) % 360,
    }));
  };

  const extractActivePage = () => {
    const baseCv = mainCanvasRef.current;
    if (!baseCv) return;
    const out = document.createElement('canvas');
    out.width = baseCv.width;
    out.height = baseCv.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(baseCv, 0, 0);
    const strokes = pageInkMap[activePage] || [];
    if (strokes.length > 0) {
      const boardHVal = Math.round(BOARD_W * pageRatio);
      ctx.save();
      ctx.scale(out.width / BOARD_W, out.height / boardHVal);
      drawAllStrokes(ctx, strokes, BOARD_W, boardHVal, null);
      ctx.restore();
    }
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `${(item.title || 'pdf').replace(/\s+/g, '-')}-page-${activePage}.png`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        {t.pdfLoading}
      </div>
    );
  }

  if (error || !pdfDoc) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-red-600 dark:text-red-400">
        {t.pdfError}
      </div>
    );
  }

  const boardH = Math.round(BOARD_W * pageRatio);

  return (
    <div className="flex h-full w-full overflow-hidden">
      {showThumbs && visibleOrder.length > 0 && (
        <div className="thin-scroll hidden w-40 shrink-0 flex-col gap-2 overflow-y-auto border-r border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60 md:flex">
          {manageMode && hiddenPages.length > 0 && (
            <button
              type="button"
              onClick={() => setHiddenPages([])}
              className="flex items-center justify-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <RotateCcw className="h-3 w-3" />
              Restore {hiddenPages.length} hidden
            </button>
          )}
          {visibleOrder.map((p, idx) => {
            const active = p === activePage;
            return (
              <div key={p} className="space-y-1">
                <PdfThumb
                  doc={pdfDoc}
                  pageNum={p}
                  displayNum={idx + 1}
                  rotation={rotations[p] || 0}
                  active={active}
                  hasInk={(pageInkMap[p]?.length ?? 0) > 0}
                  onClick={() => setActivePage(p)}
                />
                {manageMode && (
                  <div className="flex items-center justify-between gap-0.5 rounded bg-white px-1 py-0.5 shadow-xs dark:bg-slate-800">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => movePage(p, -1)}
                      className="rounded p-0.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300"
                      title="Move up"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === visibleOrder.length - 1}
                      onClick={() => movePage(p, 1)}
                      className="rounded p-0.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300"
                      title="Move down"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={visibleOrder.length <= 1}
                      onClick={() => deletePageFromDeck(p)}
                      className="rounded p-0.5 text-red-600 hover:bg-red-50 disabled:opacity-30 dark:text-red-400"
                      title="Remove page from deck"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* PDF Page Bar + Page Manager */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1.5">
            {numPages > 1 && (
              <button
                type="button"
                onClick={() => setShowThumbs((v) => !v)}
                className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Thumbnails"
              >
                <PanelLeft className="h-3.5 w-3.5" />
              </button>
            )}
            <span className="tabular-nums font-medium text-slate-600 dark:text-slate-300">
              Page {activeIdx + 1} / {visibleOrder.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowThumbs(true);
                setManageMode((v) => !v);
              }}
              className={`ml-1 inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                manageMode
                  ? 'border-[#7c1627] bg-[#7c1627] text-white'
                  : 'border-slate-200 text-slate-600 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300'
              }`}
              title="Reorder or delete PDF pages"
            >
              <SlidersHorizontal className="h-3 w-3" />
              Manage Pages
            </button>
            <button
              type="button"
              onClick={rotateActive}
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] text-slate-600 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300"
              title="Rotate current page 90°"
            >
              <RotateCw className="h-3 w-3" />
              Rotate
            </button>
            <button
              type="button"
              onClick={extractActivePage}
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] text-slate-600 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300"
              title="Extract annotated page as PNG"
            >
              <Download className="h-3 w-3" />
              Extract
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() => {
                const prev = visibleOrder[activeIdx - 1];
                if (prev) setActivePage(prev);
              }}
              className="flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">{t.prevPage}</span>
            </button>
            <button
              type="button"
              disabled={activeIdx >= visibleOrder.length - 1}
              onClick={() => {
                const next = visibleOrder[activeIdx + 1];
                if (next) setActivePage(next);
              }}
              className="flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="whitespace-nowrap">{t.nextPage}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Rendered Page Stage */}
        <div className="thin-scroll flex flex-1 items-start justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
          <div
            className="relative shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm dark:border-slate-700"
            style={{
              width: `${Math.round(920 * zoom)}px`,
              maxWidth: zoom <= 1 ? '100%' : undefined,
              aspectRatio: `${BOARD_W} / ${boardH}`,
            }}
          >
            <canvas ref={mainCanvasRef} className="block h-full w-full" />
            <InkCanvas
              strokes={pageInkMap[activePage] || []}
              boardW={BOARD_W}
              boardH={boardH}
              mode={mode}
              eraserMode={eraserMode}
              color={color}
              fillColor={fillColor}
              strokeSize={strokeSize}
              strokeOpacity={strokeOpacity}
              roughStyle={roughStyle}
              shape={shape}
              stampPreset={stampPreset}
              autoShape={autoShape}
              selectedId={selectedId}
              onSelect={onSelect}
              onChange={(next) => onUpdatePageInk(activePage, next)}
              onCommitHistory={(prev) => onCommitHistory(activePage, prev)}
              className="absolute inset-0 h-full w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

const PdfThumb: React.FC<{
  doc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  displayNum: number;
  rotation: number;
  active: boolean;
  hasInk: boolean;
  onClick: () => void;
}> = ({ doc, pageNum, displayNum, rotation, active, hasInk, onClick }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const page = await doc.getPage(pageNum);
      if (cancelled || !ref.current) return;
      const base = page.getViewport({ scale: 1, rotation });
      const vp = page.getViewport({ scale: 120 / base.width, rotation });
      ref.current.width = vp.width;
      ref.current.height = vp.height;
      await page.render({
        canvasContext: ref.current.getContext('2d')!,
        viewport: vp,
        canvas: ref.current,
      }).promise;
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, pageNum, rotation]);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full flex-col items-center gap-1 rounded-md border p-1 transition ${
        active
          ? 'border-[#7c1627] bg-[#fcf3f5] dark:border-[#e9909c] dark:bg-[#3a1a20]'
          : 'border-slate-200 bg-white hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800'
      }`}
    >
      <canvas ref={ref} className="w-full rounded-sm bg-white" />
      <span className="tabular-nums text-[11px] font-medium text-slate-600 dark:text-slate-300">
        {displayNum}
        {hasInk ? ' · Ink' : ''}
      </span>
    </button>
  );
};
