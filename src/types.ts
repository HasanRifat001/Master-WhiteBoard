export type Subject = 'Physics' | 'Chemistry' | 'Math' | 'English' | 'ICT';

export type ItemType = 'note' | 'pdf' | 'pptx' | 'img' | 'yt' | 'mindmap';

export type PaperTemplate =
  | 'grid'
  | 'fine'
  | 'ruled'
  | 'english4'
  | 'dots'
  | 'stave'
  | 'chess'
  | 'blank';

export type PageAspect = '16:9' | '16:10' | '4:3' | '10:7';

export type Language = 'en' | 'bn';

export type ToolMode =
  | 'type'
  | 'select'
  | 'lasso'
  | 'pan'
  | 'pen'
  | 'soft'
  | 'calligraphy'
  | 'brush'
  | 'highlighter'
  | 'glow'
  | 'stamp'
  | 'shape'
  | 'eraser'
  | 'laser';

export type ShapeKind =
  | 'line'
  | 'arrow'
  | 'darrow'
  | 'dotted'
  | 'wave'
  | 'rect'
  | 'ellipse'
  | 'circle'
  | 'tri'
  | 'rtri'
  | 'para'
  | 'trap'
  | 'star'
  | 'axes';

export type EraserMode = 'stroke' | 'pixel' | 'area';

export type StampPreset =
  | 'star'
  | 'check'
  | 'cross'
  | 'question'
  | 'exam_tip'
  | 'sticky';

export type InkPoint = [number, number, number?]; // [x, y, pressureOrSpeedWidth?]

export interface InkStroke {
  id: string;
  kind: 'free' | 'soft' | 'calligraphy' | 'brush' | 'shape' | 'axes' | 'stamp';
  shape?: ShapeKind;
  color: string;
  fill?: string;
  width: number;
  highlight?: boolean;
  glow?: boolean;
  points: InkPoint[];
  src?: string;
  label?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  axisRange?: number;
  locked?: boolean;
  opacity?: number; // 0.1..1
  rough?: boolean; // Excalidraw-style hand-drawn wobble
  flipX?: boolean;
  flipY?: boolean;
  rotation?: number; // degrees
  groupId?: string;
  textBox?: {
    text: string;
    fontSize: number;
    bold?: boolean;
    bg?: string;
  };
}

export interface MindNode {
  id: string;
  parentId: string | null;
  text: string;
  x: number;
  y: number;
  color: string;
}

export interface PptxSlideData {
  index: number;
  bgColor: string;
  texts: Array<{
    text: string;
    x: number; // % 0..100
    y: number; // % 0..100
    w: number; // %
    fontSize?: number;
    bold?: boolean;
    color?: string;
  }>;
  images: Array<{
    src: string;
    x: number; // %
    y: number; // %
    w: number; // %
    h: number; // %
  }>;
}

export interface LessonItem {
  id: string;
  subj: Subject;
  type: ItemType;
  title: string;
  text?: string;
  tpl?: PaperTemplate;
  bgColor?: string; // solid hex OR css gradient string
  bgKind?: 'solid' | 'gradient' | 'image';
  bgImage?: string; // custom full-page background image dataURL
  darkInkBg?: boolean; // true if dark chalkboard/navy bg
  ink?: InkStroke[];
  url?: string;
  blob?: Blob;
  vid?: string;
  nodes?: MindNode[];
  slides?: PptxSlideData[];
  audioUrl?: string; // recorded voice memo dataURL
  bookmarked?: boolean;
  tags?: string[];
  updatedAt: number;
}

export type FloatingTool =
  | 'ruler'
  | 'protractor'
  | 'set30'
  | 'set45'
  | 'compass'
  | 'spotlight'
  | 'cover'
  | 'timer'
  | 'magnifier';

export type SubjectPanel =
  | 'formulas'
  | 'graph'
  | 'geom3d'
  | 'vectors'
  | 'circuit'
  | 'optics'
  | 'periodic'
  | 'lab'
  | 'equations'
  | 'english'
  | 'ict'
  | 'code'
  | 'voice'
  | 'students'
  | 'imgsearch'
  | 'google'
  | 'table'
  | 'mcq'
  | 'emoji'
  | 'flowchart'
  | 'sticky'
  | 'help'
  | null;

export const GLOW_COLORS = [
  { hex: '#facc15', label: 'Neon Yellow' },
  { hex: '#22d3ee', label: 'Electric Cyan' },
  { hex: '#fb7185', label: 'Hot Pink' },
  { hex: '#4ade80', label: 'Neon Green' },
  { hex: '#c084fc', label: 'Electric Violet' },
  { hex: '#fb923c', label: 'Flame Orange' },
  { hex: '#60a5fa', label: 'Sky Laser' },
  { hex: '#ffffff', label: 'Bright White' },
];

export interface InstituteBrand {
  name: string;
  tagline: string;
  logoUrl: string; // dataURL
  showOnPages: boolean;
  showInExport: boolean;
}

export interface AppSettings {
  lang: Language;
  theme: 'light' | 'dark';
  defaultColor: string;
  defaultSize: number;
  defaultTpl: PaperTemplate;
  aspect: PageAspect;
  autosave: boolean;
  floatingBar: boolean;
  autoShape: boolean;
  showSymbols: boolean;
  showPageNumbers?: boolean;
  circleGame?: boolean;
  customColors?: string[];
  notebookCovers?: Partial<Record<Subject, string>>;
  brand: InstituteBrand;
}

export const NOTEBOOK_COVER_PRESETS: Array<{ id: string; label: string; css: string }> = [
  { id: 'burgundy', label: 'Burgundy Leather', css: 'linear-gradient(145deg, #7c1627 0%, #490d17 100%)' },
  { id: 'navy', label: 'Classic Navy', css: 'linear-gradient(145deg, #1e3a5f 0%, #0f172a 100%)' },
  { id: 'emerald', label: 'Forest Green', css: 'linear-gradient(145deg, #1b4332 0%, #081c15 100%)' },
  { id: 'slate', label: 'Graphite Slate', css: 'linear-gradient(145deg, #334155 0%, #0f172a 100%)' },
  { id: 'amber', label: 'Warm Ochre', css: 'linear-gradient(145deg, #92400e 0%, #451a03 100%)' },
  { id: 'cobalt', label: 'Academic Cobalt', css: 'linear-gradient(145deg, #1d4ed8 0%, #1e3a8a 100%)' },
];

export const DEFAULT_NOTEBOOK_COVERS: Record<Subject, string> = {
  Physics: NOTEBOOK_COVER_PRESETS[0].css,
  Chemistry: NOTEBOOK_COVER_PRESETS[2].css,
  Math: NOTEBOOK_COVER_PRESETS[1].css,
  English: NOTEBOOK_COVER_PRESETS[4].css,
  ICT: NOTEBOOK_COVER_PRESETS[3].css,
};

export interface BackgroundPreset {
  id: string;
  label: string;
  kind: 'solid' | 'gradient';
  value: string;
  dark: boolean;
  preview: string;
}

export const SOLID_BACKGROUNDS: BackgroundPreset[] = [
  { id: 'white', label: 'White', kind: 'solid', value: '#ffffff', dark: false, preview: '#ffffff' },
  { id: 'cream', label: 'Warm Paper', kind: 'solid', value: '#fcf8ef', dark: false, preview: '#fcf8ef' },
  { id: 'sky-solid', label: 'Soft Blue', kind: 'solid', value: '#f0f6fc', dark: false, preview: '#f0f6fc' },
  { id: 'chalk-green', label: 'Chalkboard', kind: 'solid', value: '#1b4332', dark: true, preview: '#1b4332' },
  { id: 'blackboard', label: 'Blackboard', kind: 'solid', value: '#1e242b', dark: true, preview: '#1e242b' },
  { id: 'navy', label: 'Deep Navy', kind: 'solid', value: '#0f2342', dark: true, preview: '#0f2342' },
];

export const GRADIENT_BACKGROUNDS: BackgroundPreset[] = [
  {
    id: 'grad-sky',
    label: 'Classroom Sky',
    kind: 'gradient',
    value: 'linear-gradient(135deg, #f8fbff 0%, #e0eeff 100%)',
    dark: false,
    preview: 'linear-gradient(135deg, #f8fbff 0%, #e0eeff 100%)',
  },
  {
    id: 'grad-warm',
    label: 'Warm Ivory',
    kind: 'gradient',
    value: 'linear-gradient(135deg, #fffdf8 0%, #f5e6d3 100%)',
    dark: false,
    preview: 'linear-gradient(135deg, #fffdf8 0%, #f5e6d3 100%)',
  },
  {
    id: 'grad-rose',
    label: 'Soft Blush',
    kind: 'gradient',
    value: 'linear-gradient(135deg, #ffffff 0%, #f9e6ea 100%)',
    dark: false,
    preview: 'linear-gradient(135deg, #ffffff 0%, #f9e6ea 100%)',
  },
  {
    id: 'grad-emerald',
    label: 'Emerald Board',
    kind: 'gradient',
    value: 'linear-gradient(135deg, #1b4332 0%, #081c15 100%)',
    dark: true,
    preview: 'linear-gradient(135deg, #1b4332 0%, #081c15 100%)',
  },
  {
    id: 'grad-burgundy',
    label: 'Burgundy Dusk',
    kind: 'gradient',
    value: 'linear-gradient(135deg, #5c1020 0%, #240812 100%)',
    dark: true,
    preview: 'linear-gradient(135deg, #5c1020 0%, #240812 100%)',
  },
  {
    id: 'grad-midnight',
    label: 'Midnight Slate',
    kind: 'gradient',
    value: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    dark: true,
    preview: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
  },
];

export const SUBJECTS: Subject[] = ['Physics', 'Chemistry', 'Math', 'English', 'ICT'];

export const PALETTE = [
  '#14213d', // Navy ink
  '#7c1627', // Master Burgundy
  '#c92a2a', // Crimson Red
  '#1d4ed8', // Cobalt Blue
  '#15803d', // Forest Green
  '#d97706', // Amber
  '#ffffff', // Chalk White (great on dark boards!)
  '#facc15', // Luminous Yellow
];

export const BOARD_W = 1000;

export function boardHeightForAspect(aspect: PageAspect): number {
  switch (aspect) {
    case '16:9':
      return 562;
    case '16:10':
      return 625;
    case '4:3':
      return 750;
    case '10:7':
    default:
      return 700;
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  lang: 'en',
  theme: 'light',
  defaultColor: '#14213d',
  defaultSize: 3,
  defaultTpl: 'grid',
  aspect: '10:7',
  autosave: true,
  floatingBar: true,
  autoShape: false,
  showSymbols: false,
  showPageNumbers: true,
  circleGame: false,
  brand: {
    name: '',
    tagline: '',
    logoUrl: '',
    showOnPages: true,
    showInExport: true,
  },
};
