import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, FileStack, PanelLeft } from 'lucide-react';
import {
  BOARD_W,
  EraserMode,
  InkStroke,
  LessonItem,
  ShapeKind,
  StampPreset,
  ToolMode,
} from '../types';
import { InkCanvas } from './InkCanvas';

interface PptxViewerProps {
  item: LessonItem;
  slideInkMap: Record<number, InkStroke[]>;
  mode: ToolMode;
  eraserMode?: EraserMode;
  color: string;
  fillColor: string;
  strokeSize: number;
  strokeOpacity?: number;
  roughStyle?: boolean;
  shape: ShapeKind;
  stampPreset: StampPreset;
  autoShape: boolean;
  zoom: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateSlideInk: (slideNum: number, strokes: InkStroke[]) => void;
  onCommitHistory: (slideNum: number, prev: InkStroke[]) => void;
  onConvertToPages?: (item: LessonItem) => void;
}

export const PptxViewer: React.FC<PptxViewerProps> = ({
  item,
  slideInkMap,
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
  onUpdateSlideInk,
  onCommitHistory,
  onConvertToPages,
}) => {
  const slides = item.slides || [];
  const [activeIdx, setActiveIdx] = useState(0);
  const [showThumbs, setShowThumbs] = useState(true);

  if (!slides.length) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-slate-500">
        No readable slides found in this PPTX file.
      </div>
    );
  }

  const slide = slides[Math.min(activeIdx, slides.length - 1)];
  const slideH = 562;

  return (
    <div className="flex h-full w-full overflow-hidden">
      {showThumbs && slides.length > 1 && (
        <div className="thin-scroll hidden w-40 shrink-0 flex-col gap-2 overflow-y-auto border-r border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60 md:flex">
          {slides.map((s, idx) => (
            <button
              key={s.index}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`rounded-md border p-1 text-left transition ${
                idx === activeIdx
                  ? 'border-[#7c1627] bg-[#fcf3f5] dark:border-[#e9909c] dark:bg-[#3a1a20]'
                  : 'border-slate-200 bg-white hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <div
                className="relative h-16 w-full overflow-hidden rounded-sm border border-slate-200"
                style={{ backgroundColor: s.bgColor || '#ffffff' }}
              >
                {s.images[0] && (
                  <img
                    src={s.images[0].src}
                    alt=""
                    className="absolute inset-0 h-full w-full object-contain opacity-60"
                  />
                )}
                <p className="relative line-clamp-3 p-1 text-[8px] font-semibold leading-tight text-slate-800">
                  {s.texts[0]?.text || `Slide ${s.index}`}
                </p>
              </div>
              <span className="tabular-nums mt-0.5 block text-center text-[10px] font-medium text-slate-600 dark:text-slate-300">
                Slide {s.index}
                {(slideInkMap[s.index]?.length ?? 0) > 0 ? ' · Ink' : ''}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            {slides.length > 1 && (
              <button
                type="button"
                onClick={() => setShowThumbs((v) => !v)}
                className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                title="Thumbnails"
              >
                <PanelLeft className="h-3.5 w-3.5" />
              </button>
            )}
            <span className="tabular-nums text-slate-600 dark:text-slate-300">
              Slide {slide.index} / {slides.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {onConvertToPages && (
              <button
                type="button"
                onClick={() => onConvertToPages(item)}
                className="flex items-center gap-1 rounded bg-[#7c1627] px-2.5 py-1 font-semibold text-white hover:bg-[#61111e]"
                title="Convert every slide into its own editable full-page note"
              >
                <FileStack className="h-3.5 w-3.5" />
                Convert → Full Pages
              </button>
            )}
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={activeIdx >= slides.length - 1}
              onClick={() => setActiveIdx((i) => Math.min(slides.length - 1, i + 1))}
              className="flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="thin-scroll flex flex-1 items-start justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
          <div
            className="relative shrink-0 overflow-hidden rounded-lg border border-slate-300 shadow-sm dark:border-slate-700"
            style={{
              width: `${Math.round(980 * zoom)}px`,
              maxWidth: zoom <= 1 ? '100%' : undefined,
              aspectRatio: `${BOARD_W} / ${slideH}`,
              backgroundColor: slide.bgColor || '#ffffff',
            }}
          >
            {/* Rendered Slide Elements */}
            {slide.images.map((im, i) => (
              <img
                key={i}
                src={im.src}
                alt={`Slide ${slide.index} visual ${i + 1}`}
                className="pointer-events-none absolute object-contain"
                style={{
                  left: `${im.x}%`,
                  top: `${im.y}%`,
                  width: `${im.w}%`,
                  height: `${im.h}%`,
                }}
              />
            ))}
            {slide.texts.map((tb, i) => (
              <div
                key={i}
                className="pointer-events-none absolute whitespace-pre-wrap leading-snug"
                style={{
                  left: `${tb.x}%`,
                  top: `${tb.y}%`,
                  width: `${tb.w}%`,
                  fontSize: `${tb.fontSize || 18}px`,
                  fontWeight: tb.bold ? 700 : 400,
                  color: tb.color || '#14213d',
                }}
              >
                {tb.text}
              </div>
            ))}

            {/* Annotation Ink Layer */}
            <InkCanvas
              strokes={slideInkMap[slide.index] || []}
              boardW={BOARD_W}
              boardH={slideH}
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
              onChange={(next) => onUpdateSlideInk(slide.index, next)}
              onCommitHistory={(prev) => onCommitHistory(slide.index, prev)}
              className="absolute inset-0 h-full w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
