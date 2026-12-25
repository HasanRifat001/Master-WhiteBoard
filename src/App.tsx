import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPublicShareOrigin } from './lib/shareUrl';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Atom,
  Bookmark,
  BookOpen,
  Box,
  Brush,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  History,
  Home,
  CircleDot,
  Clock,
  Code2,
  Columns2,
  Compass,
  Copy,
  Crosshair,
  Database,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus2,
  FileText,
  FileUp,
  FlaskConical,
  FlipHorizontal2,
  FlipVertical2,
  GitBranch,
  Globe,
  GraduationCap,
  GripVertical,
  Group,
  Hand,
  HelpCircle,
  Highlighter,
  Image as ImageIcon,
  Keyboard,
  Languages,
  Lasso,
  Layers,
  LineChart,
  ListChecks,
  Lock,
  Maximize2,
  Mic,
  Minimize2,
  Monitor,
  Moon,
  MoreHorizontal,
  MousePointer2,
  Network,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Pipette,
  Plus,
  Presentation,
  Printer,
  QrCode,
  Radio,
  Redo2,
  RotateCw,
  Ruler,
  ScanText,
  Search,
  Settings,
  Shapes,
  Share2,
  Sigma,
  SlidersHorizontal,
  Smartphone,
  Smile,
  Sparkles,
  Square,
  Star,
  StickyNote,
  SunMedium,
  Table2,
  Tag,
  Trash2,
  Triangle,
  Trophy,
  Type,
  Undo2,
  Ungroup,
  Unlock,
  Upload,
  UserPlus,
  Users,
  Video,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AppSettings,
  BOARD_W,
  DEFAULT_SETTINGS,
  EraserMode,
  FloatingTool,
  GLOW_COLORS,
  GRADIENT_BACKGROUNDS,
  InkStroke,
  LessonItem,
  PALETTE,
  PaperTemplate,
  SOLID_BACKGROUNDS,
  SUBJECTS,
  ShapeKind,
  StampPreset,
  Subject,
  SubjectPanel,
  ToolMode,
  boardHeightForAspect,
} from './types';
import { SUBJECT_LABELS, T } from './i18n';
import {
  PageSnapshot,
  clearAllData,
  deleteItem,
  deletePageSnapshot,
  listPageSnapshots,
  listPageSnapshotsAsync,
  loadAllData,
  saveItem,
  savePageSnapshot,
  savePdfInk,
  saveSettings,
  uid,
} from './lib/db';
import { buildStarterItems } from './lib/starterData';
import { exportItems } from './lib/exportEngine';
import { parsePptxFile } from './lib/pptxParser';
import { InkCanvas } from './components/InkCanvas';
import { PdfViewer } from './components/PdfViewer';
import { PptxViewer } from './components/PptxViewer';
import { MindMapEditor } from './components/MindMapEditor';
import { CalculatorPanel } from './components/CalculatorPanel';
import { FloatingTools, GeometryDrawPayload } from './components/FloatingTools';
import { MathLab, extractEquationsFromText } from './components/labs/MathLab';
import { PhysicsLab } from './components/labs/PhysicsLab';
import { ChemistryLab } from './components/labs/ChemistryLab';
import { EnglishIctLab } from './components/labs/EnglishIctLab';
import { FormulaLibrary } from './components/FormulaLibrary';
import { IctCodeLab } from './components/IctCodeLab';
import { VoiceStudio } from './components/VoiceStudio';
import { AiCheckResult, AiIssue } from './components/AiCheckModal';
import { AiStudioModal } from './components/AiStudioModal';
import { ImageSearchModal } from './components/ImageSearchModal';
import { GoogleSearchModal } from './components/GoogleSearchModal';
import { TableInsertModal } from './components/TableInsertModal';
import { McqBoardModal } from './components/McqBoardModal';
import { EmojiPickerModal } from './components/EmojiPickerModal';
import { GuideItem, HelpTourModal } from './components/HelpTourModal';
import { SettingsModal } from './components/SettingsModal';
import { ImageInsertDialog } from './components/ImageInsertDialog';
import { OnScreenKeyboard } from './components/OnScreenKeyboard';
import { PhoneRemoteModal, RemoteBoardCommand } from './components/PhoneRemoteModal';
import { FlowchartBuilderModal } from './components/FlowchartBuilderModal';
import { StickyEquationModal } from './components/StickyEquationModal';
import { StudentTools } from './components/StudentTools';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { NoteStudioHome } from './components/NoteStudioHome';
import { VersionHistoryModal } from './components/VersionHistoryModal';
import { OcrLangMode, OcrResultModal } from './components/OcrResultModal';
import { PresentPageRail } from './components/PresentPageRail';
import { MathSolverModal } from './components/MathSolverModal';
import { AiSummaryQuizModal } from './components/AiSummaryQuizModal';
import { PageAudioBar } from './components/PageAudioBar';
import { LiveBoardModal } from './components/LiveBoardModal';
import { Figure3DModal } from './components/Figure3DModal';
import { ScreenRecorderButton } from './components/ScreenRecorderButton';
import { BackupModal } from './components/BackupModal';
import { TutorTrackerModal } from './components/TutorTrackerModal';
import { loadLocalTutorData, type TutorBatch } from './lib/tutorStore';
import { useAuth } from './contexts/AuthContext';
import { useAutosaveSync } from './hooks/useAutosaveSync';
import { useCollabRoom } from './hooks/useCollabRoom';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { SyncStatusPill } from './components/SyncStatusPill';
import { BoardShareModal } from './components/BoardShareModal';
import { evaluateMath } from './lib/mathEval';
import {
  drawAllStrokes,
  flipStroke,
  getMultiBounds,
  recognizeAutoShape,
  renderStrokesToJpegBase64,
  renderStrokesToPngBase64,
  rotateStroke90,
  scaleStrokeAround,
  svgToDataUrl,
} from './lib/inkEngine';

const SYMBOLS =
  '∠ ∟ △ ▱ □ ○ ⊙ ⌒ ⊥ ∥ ≅ ∼ ≡ ° ∴ ∵ ∈ ⊂ ∪ ∩ ∅ ⇒ ⇔ ± × ÷ √ ∛ π θ α β γ δ φ ω λ μ σ Δ Ω ∞ ∫ ∑ ≈ ≠ ≤ ≥ → ⇌ ² ³ ⁺ ⁻ ₁ ₂ ₃ ₄ ₅'.split(
    ' '
  );

const SHAPE_OPTIONS: Array<{ id: ShapeKind; label: string }> = [
  { id: 'line', label: 'Line' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'darrow', label: 'Double Arrow' },
  { id: 'dotted', label: 'Dotted Line' },
  { id: 'wave', label: 'Wave Line' },
  { id: 'rect', label: 'Rectangle' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'circle', label: 'Circle (Radius)' },
  { id: 'tri', label: 'Triangle' },
  { id: 'rtri', label: 'Right Triangle' },
  { id: 'para', label: 'Parallelogram' },
  { id: 'trap', label: 'Trapezoid' },
  { id: 'star', label: 'Star (⭐)' },
  { id: 'axes', label: '2D Axes' },
];

const STAMP_OPTIONS: Array<{ id: StampPreset; label: string }> = [
  { id: 'star', label: 'Star' },
  { id: 'check', label: 'Correct' },
  { id: 'cross', label: 'Wrong' },
  { id: 'question', label: 'Review' },
  { id: 'exam_tip', label: 'Exam Tip' },
  { id: 'sticky', label: 'Sticky Note' },
];

const PAPER_LABELS: Record<PaperTemplate, string> = {
  grid: 'Grid',
  fine: 'Fine Graph',
  ruled: 'Ruled',
  english4: 'English 4-Line',
  dots: 'Dots',
  stave: 'Music Stave',
  chess: 'Chessboard',
  blank: 'Blank',
};

const PAPER_CLASS: Record<PaperTemplate, string> = {
  grid: 'paper-grid',
  fine: 'paper-fine',
  ruled: 'paper-ruled',
  english4: 'paper-english4',
  dots: 'paper-dots',
  stave: 'paper-stave',
  chess: 'paper-chess',
  blank: 'paper-blank',
};

interface HistoryEntry {
  kind: 'note' | 'pdf';
  itemId: string;
  pageNum?: number;
  prev: InkStroke[];
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [items, setItems] = useState<LessonItem[]>([]);
  const [pdfInk, setPdfInk] = useState<Record<string, Record<number, InkStroke[]>>>({});
  const [subject, setSubject] = useState<Subject>('Physics');
  const [activeId, setActiveId] = useState<string | null>(null);

  // Layout & UI
  const [viewMode, setViewMode] = useState<'whiteboard' | 'home'>('whiteboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMini, setSidebarMini] = useState(false);
  const [topCollapsed, setTopCollapsed] = useState(false);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [sidebarOnlyBookmarked, setSidebarOnlyBookmarked] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [showTagEditor, setShowTagEditor] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTab, setHistoryTab] = useState<'history' | 'shortcuts'>('history');
  const [snapshots, setSnapshots] = useState<PageSnapshot[]>([]);
  const [calcOpen, setCalcOpen] = useState(false);
  const [oskOpen, setOskOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showYtRow, setShowYtRow] = useState(false);
  const [ytInput, setYtInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<
    'pen' | 'shape' | 'stamp' | 'eraser' | 'bg' | 'tools' | 'labs' | 'export' | null
  >(null);

  // Drawing state
  const [mode, setMode] = useState<ToolMode>('pen');
  const [eraserMode, setEraserMode] = useState<EraserMode>('stroke');
  const [color, setColor] = useState(DEFAULT_SETTINGS.defaultColor);
  const [fillColor, setFillColor] = useState('transparent');
  const [strokeSize, setStrokeSize] = useState(DEFAULT_SETTINGS.defaultSize);
  const [strokeOpacity, setStrokeOpacity] = useState(1);
  const [roughStyle, setRoughStyle] = useState(false);
  const [shape, setShape] = useState<ShapeKind>('line');
  const [stampPreset, setStampPreset] = useState<StampPreset>('star');
  const [zoom, setZoom] = useState(1);
  const [showSymbols, setShowSymbols] = useState(false);
  const [selectedStrokeId, setSelectedStrokeId] = useState<string | null>(null);
  const [selectedStrokeIds, setSelectedStrokeIds] = useState<string[]>([]);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [ocrOpen, setOcrOpen] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState('');
  const [ocrLangMode, setOcrLangMode] = useState<OcrLangMode>('auto');
  const [ocrReplaceIds, setOcrReplaceIds] = useState<string[]>([]);
  const [mathSolverOpen, setMathSolverOpen] = useState(false);
  const [summaryQuizOpen, setSummaryQuizOpen] = useState(false);
  const [liveBoardOpen, setLiveBoardOpen] = useState(false);
  const [showAudioBar, setShowAudioBar] = useState(false);
  const [figure3dOpen, setFigure3dOpen] = useState(false);
  const [textSelectActive, setTextSelectActive] = useState(false);
  const [floatingTextEdit, setFloatingTextEdit] = useState<{
    itemId: string;
    strokeId?: string;
    x: number;
    y: number;
    w: number;
    h: number;
    text: string;
    fontSize: number;
    bold: boolean;
    color: string;
  } | null>(null);
  const [desktopShareHelpOpen, setDesktopShareHelpOpen] = useState(false);
  const [desktopCopied, setDesktopCopied] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorInitTab, setTutorInitTab] = useState<'students' | 'attendance' | 'fees' | 'reports' | 'mcq' | 'trash'>('students');
  const [tutorAutoAdd, setTutorAutoAdd] = useState(false);
  const [tutorBatches, setTutorBatches] = useState<TutorBatch[]>(() => loadLocalTutorData().batches);
  const [activeBatchId, setActiveBatchId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('mw_active_batch_id') || '';
      const batches = loadLocalTutorData().batches;
      if (saved && batches.some((b) => b.id === saved)) return saved;
      return batches[0]?.id || '';
    } catch {
      return '';
    }
  });
  const refreshTutorBatches = useCallback(() => {
    const next = loadLocalTutorData().batches;
    setTutorBatches(next);
    setActiveBatchId((prev) => (prev && next.some((b) => b.id === prev) ? prev : next[0]?.id || ''));
  }, []);
  const handleSelectActiveBatch = useCallback((id: string) => {
    setActiveBatchId(id);
    try { localStorage.setItem('mw_active_batch_id', id); } catch { /* ignore */ }
  }, []);
  const openTutorTracker = useCallback(
    (tab: 'students' | 'attendance' | 'fees' | 'reports' | 'mcq' | 'trash' = 'students', addStudent = false) => {
      refreshTutorBatches();
      setTutorInitTab(tab);
      setTutorAutoAdd(addStudent);
      setTutorOpen(true);
    },
    [refreshTutorBatches]
  );
  const activeBatchName = useMemo(
    () => tutorBatches.find((b) => b.id === activeBatchId)?.name || '',
    [tutorBatches, activeBatchId]
  );
  const [lastMcqUrl, setLastMcqUrl] = useState('');
  const [lastMcqQuestion, setLastMcqQuestion] = useState('');
  const [splitTextSelectIdx, setSplitTextSelectIdx] = useState<number | null>(null);
  useEffect(() => {
    setTextSelectActive(false);
    setSplitTextSelectIdx(null);
  }, [activeId]);
  useEffect(() => {
    if (mode !== 'select') {
      setTextSelectActive(false);
      setSplitTextSelectIdx(null);
    }
  }, [mode]);

  // Image insert FG/BG dialog & Split Dual Board & Fullscreen Drawer
  const [pendingImage, setPendingImage] = useState<{ url: string; fileName: string } | null>(null);
  const [splitCount, setSplitCount] = useState<1 | 2 | 3>(1);
  const [splitPanes, setSplitPanes] = useState<
    Array<{
      mode: 'scratch' | 'page';
      targetId: string | null;
      bg: 'grid' | 'blank' | 'dark';
      ink: InkStroke[];
      undo: InkStroke[][];
      selId: string | null;
    }>
  >([
    { mode: 'scratch', targetId: null, bg: 'grid', ink: [], undo: [], selId: null },
    { mode: 'page', targetId: null, bg: 'blank', ink: [], undo: [], selId: null },
  ]);
  const splitBoard = splitCount > 1;
  const updateSplitPane = (
    idx: 0 | 1,
    patch: Partial<(typeof splitPanes)[number]>
  ) =>
    setSplitPanes((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
  const [fsDrawerOpen, setFsDrawerOpen] = useState(false);
  const [fsDrawerTab, setFsDrawerTab] = useState<'insert' | 'labs' | 'fun' | 'pages'>('insert');
  const [fsPagesAllSubjects, setFsPagesAllSubjects] = useState(false);
  const [fsPageRailOpen, setFsPageRailOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : false
  );
  const [fsPenMenuOpen, setFsPenMenuOpen] = useState(false);
  const [fsDockHidden, setFsDockHidden] = useState(false);
  const [phoneRemoteOpen, setPhoneRemoteOpen] = useState(false);
  const [phoneRemoteActive, setPhoneRemoteActive] = useState(false);
  const [laser, setLaser] = useState<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0.5,
    y: 0.5,
  });
  const [circleToast, setCircleToast] = useState<{
    score: number;
    grade: string;
    best: number;
    prevBest: number;
    isNewBest: boolean;
  } | null>(null);
  const [circleGameActive, setCircleGameActive] = useState(false);
  const initialCircleBest = (() => {
    try {
      return Number(localStorage.getItem('mw_circle_best') || 0);
    } catch {
      return 0;
    }
  })();
  const circleBestRef = useRef<number>(initialCircleBest);
  const [circleBestScore, setCircleBestScore] = useState<number>(initialCircleBest);
  const circleTimerRef = useRef<number | null>(null);
  const handleCircleScore = useCallback((res: { score: number; grade: string }) => {
    const prevBest = circleBestRef.current;
    const isNewBest = res.score > prevBest && res.score >= 30;
    const nextBest = Math.max(prevBest, res.score);
    if (isNewBest) {
      circleBestRef.current = nextBest;
      setCircleBestScore(nextBest);
      try { localStorage.setItem('mw_circle_best', String(nextBest)); } catch { /* ignore */ }
    }
    setCircleToast({ ...res, best: nextBest, prevBest, isNewBest });
    if (circleTimerRef.current) window.clearTimeout(circleTimerRef.current);
    circleTimerRef.current = window.setTimeout(() => setCircleToast(null), isNewBest ? 4600 : 3200);
  }, []);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [autoGraphExpr, setAutoGraphExpr] = useState<string | undefined>(undefined);

  // Overlays & Subject Labs
  const [floatingTools, setFloatingTools] = useState<FloatingTool[]>([]);
  const [labPanel, setLabPanel] = useState<SubjectPanel>(null);
  const [mcqInitialView, setMcqInitialView] = useState<'edit' | 'bulk' | 'test' | 'present' | 'live'>('edit');

  // AI Studio state (Check Mistakes, Translate EN/BN, Question -> Diagram)
  const [aiOpen, setAiOpen] = useState(false);
  const [aiTab, setAiTab] = useState<'check' | 'translate' | 'diagram'>('check');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiCheckResult | null>(null);

  // Live Desktop Screen Share / Annotate Mode
  const [desktopStream, setDesktopStream] = useState<MediaStream | null>(null);
  const [desktopInk, setDesktopInk] = useState<InkStroke[]>([]);
  const [desktopSelId, setDesktopSelId] = useState<string | null>(null);
  const desktopVideoRef = useRef<HTMLVideoElement | null>(null);

  // Draggable floating fullscreen toolbar offset
  const [fsBarPos, setFsBarPos] = useState<{ x: number; y: number } | null>(null);
  const fsDragRef = useRef<{ dx: number; dy: number } | null>(null);

  // Undo / Redo stacks (ref-backed to prevent stale closures & side effects in updaters)
  const [undoStack, setUndoStack] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);
  const undoStackRef = useRef<HistoryEntry[]>([]);
  const redoStackRef = useRef<HistoryEntry[]>([]);
  const itemsRef = useRef<LessonItem[]>(items);
  itemsRef.current = items;
  const pdfInkRef = useRef<Record<string, Record<number, InkStroke[]>>>(pdfInk);
  pdfInkRef.current = pdfInk;

  // Cloud auth, offline-first autosave sync, and live WebSocket collaboration
  const { user, signingIn, signInWithGoogle } = useAuth();
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const { syncState, schedulePageSync, schedulePageDelete, flushQueue } = useAutosaveSync(
    user?.uid ?? null,
    Boolean(user?.emailVerified)
  );
  const collab = useCollabRoom({
    userName: user?.displayName || settings.brand.name || 'Teacher',
    onRemoteStrokeCreate: (pageId, stroke) => {
      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== pageId || it.type !== 'note') return it;
          const ink = it.ink || [];
          if (ink.some((s) => s.id === stroke.id)) return it;
          const nextItem = { ...it, ink: [...ink, stroke], updatedAt: Date.now() };
          saveItem(nextItem);
          return nextItem;
        })
      );
    },
    onRemoteStrokeUpdate: (pageId, stroke) => {
      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== pageId || it.type !== 'note') return it;
          const nextItem = {
            ...it,
            ink: (it.ink || []).map((s) => (s.id === stroke.id ? stroke : s)),
            updatedAt: Date.now(),
          };
          saveItem(nextItem);
          return nextItem;
        })
      );
    },
    onRemoteStrokeDelete: (pageId, strokeId) => {
      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== pageId || it.type !== 'note') return it;
          const nextItem = {
            ...it,
            ink: (it.ink || []).filter((s) => s.id !== strokeId),
            updatedAt: Date.now(),
          };
          saveItem(nextItem);
          return nextItem;
        })
      );
    },
    onRemotePageClear: (pageId) => {
      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== pageId || it.type !== 'note') return it;
          const nextItem = { ...it, ink: [], updatedAt: Date.now() };
          saveItem(nextItem);
          return nextItem;
        })
      );
    },
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgImageInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const clipboardStrokeRef = useRef<InkStroke | null>(null);
  const pendingPasteTimerRef = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const t = T[settings.lang];
  const boardH = boardHeightForAspect(settings.aspect);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const toggleCircleGame = useCallback(() => {
    setCircleGameActive((prev) => {
      const next = !prev;
      if (next) {
        setMode((m) => (['pen', 'soft', 'calligraphy', 'brush'].includes(m) ? m : 'pen'));
        notify('Circle % Game ON — draw a freehand circle on the board to see your score!');
      } else {
        setCircleToast(null);
        notify('Circle % Game closed.');
      }
      return next;
    });
  }, [notify]);

  useEffect(() => {
    loadAllData().then(({ items: stored, pdfInk: storedInk, settings: s }) => {
      const initial = stored.length ? stored : buildStarterItems();
      if (!stored.length) {
        initial.forEach((it) => saveItem(it));
      }
      setItems(initial);
      setPdfInk(storedInk);
      setSettings(s);
      setColor(s.defaultColor);
      setStrokeSize(s.defaultSize);
      const firstPhysics = initial.find((i) => i.subj === 'Physics') || initial[0];
      setActiveId(firstPhysics?.id ?? null);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setFullscreen(false);
        setFsDockHidden(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const subjectItems = useMemo(
    () => items.filter((i) => i.subj === subject),
    [items, subject]
  );

  const visibleSidebarItems = useMemo(() => {
    const q = sidebarQuery.trim().toLowerCase();
    return subjectItems.filter((it) => {
      if (sidebarOnlyBookmarked && !it.bookmarked) return false;
      if (!q) return true;
      return (
        (it.title || '').toLowerCase().includes(q) ||
        (it.text || '').toLowerCase().includes(q) ||
        (it.tags || []).some((tg) => tg.toLowerCase().includes(q))
      );
    });
  }, [subjectItems, sidebarQuery, sidebarOnlyBookmarked]);

  const activeItem = useMemo(
    () => items.find((i) => i.id === activeId) || null,
    [items, activeId]
  );

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const updateItem = useCallback((updated: LessonItem) => {
    const prev = itemsRef.current.find((it) => it.id === updated.id);
    const stamped = { ...updated, updatedAt: Date.now() };
    setItems((list) => list.map((it) => (it.id === stamped.id ? stamped : it)));
    saveItem(stamped);
    schedulePageSync(stamped);
    if (prev && stamped.type === 'note' && prev.ink !== stamped.ink) {
      collab.emitStrokeDiff(stamped.id, prev.ink || [], stamped.ink || []);
    }
  }, [schedulePageSync, collab.emitStrokeDiff]);

  const handleSelectSubject = (s: Subject) => {
    setSubject(s);
    setViewMode('whiteboard');
    setOpenMenu(null);
    setSelectedStrokeId(null);
    setSelectedStrokeIds([]);
    setTextSelectActive(false);
    setPanOffset({ x: 0, y: 0 });
    const first = items.find((i) => i.subj === s);
    setActiveId(first?.id ?? null);
  };

  const handleToggleBookmark = useCallback(
    (item: LessonItem) => {
      const next = !item.bookmarked;
      updateItem({ ...item, bookmarked: next });
      notify(next ? 'Page bookmarked.' : 'Bookmark removed.');
    },
    [updateItem, notify]
  );

  const handleAddTag = (raw: string) => {
    if (!activeItem) return;
    const tag = raw.trim().replace(/^#/, '');
    if (!tag) return;
    const existing = activeItem.tags || [];
    if (existing.includes(tag)) {
      setTagInput('');
      return;
    }
    updateItem({ ...activeItem, tags: [...existing, tag] });
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    if (!activeItem) return;
    updateItem({
      ...activeItem,
      tags: (activeItem.tags || []).filter((t) => t !== tag),
    });
  };

  const handleMoveToSubject = (targetSubj: Subject) => {
    if (!activeItem || activeItem.subj === targetSubj) return;
    updateItem({ ...activeItem, subj: targetSubj });
    setSubject(targetSubj);
    notify(`Moved "${activeItem.title}" to ${targetSubj}.`);
  };

  const handleOpenHistory = (tab: 'history' | 'shortcuts' = 'history') => {
    setSnapshots(listPageSnapshots(activeItem?.id));
    setHistoryTab(tab);
    setHistoryOpen(true);
    void listPageSnapshotsAsync(activeItem?.id).then((list) => {
      if (list.length > 0) setSnapshots(list);
    });
  };

  const handleTakeSnapshot = () => {
    if (!activeItem || activeItem.type !== 'note') return;
    const saved = savePageSnapshot(activeItem);
    if (saved) {
      setSnapshots(listPageSnapshots(activeItem.id));
      notify('Snapshot saved for recovery.');
    } else {
      notify('Could not save snapshot (storage full).');
    }
  };

  const handleRestoreSnapshot = (snap: PageSnapshot) => {
    const target = items.find((i) => i.id === snap.itemId);
    if (!target) return;
    commitNoteHistory(target.id, target.ink || []);
    updateItem({
      ...target,
      title: snap.title,
      text: snap.text ?? target.text,
      ink: snap.ink ?? target.ink,
      bgColor: snap.bgColor ?? target.bgColor,
      darkInkBg: snap.darkInkBg ?? target.darkInkBg,
      tpl: snap.tpl ?? target.tpl,
    });
    setHistoryOpen(false);
    notify('Restored page snapshot.');
  };

  const handleCreateNote = useCallback(() => {
    const count = items.filter((i) => i.subj === subject && i.type === 'note').length + 1;
    const item: LessonItem = {
      id: uid(),
      subj: subject,
      type: 'note',
      title: `Page ${count}`,
      tpl: activeItem?.tpl || settings.defaultTpl,
      bgColor: activeItem?.bgColor || '#ffffff',
      bgKind: activeItem?.bgKind || 'solid',
      darkInkBg: activeItem?.darkInkBg || false,
      text: '',
      ink: [],
      updatedAt: Date.now(),
    };
    setItems((prev) => [...prev, item]);
    saveItem(item);
    setActiveId(item.id);
    setSelectedStrokeId(null);
    notify(`Created ${item.title}`);
  }, [items, subject, activeItem, settings.defaultTpl, notify]);

  const handleCreateMindMap = () => {
    const item: LessonItem = {
      id: uid(),
      subj: subject,
      type: 'mindmap',
      title: `${subject} Mind Map`,
      nodes: [
        { id: uid(), parentId: null, text: `${subject} Topic`, x: 415, y: 270, color: '#7c1627' },
      ],
      updatedAt: Date.now(),
    };
    setItems((prev) => [...prev, item]);
    saveItem(item);
    setActiveId(item.id);
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      const title = file.name.replace(/\.[^.]+$/, '');
      if (/\.pptx$/i.test(file.name)) {
        notify('Reading PPTX slides…');
        try {
          const slides = await parsePptxFile(file);
          if (!slides.length) {
            notify('No slides found in PPTX file.');
            continue;
          }
          const item: LessonItem = {
            id: uid(),
            subj: subject,
            type: 'pptx',
            title,
            slides,
            updatedAt: Date.now(),
          };
          setItems((prev) => [...prev, item]);
          saveItem(item);
          setActiveId(item.id);
          notify(
            `Opened ${slides.length} slide${slides.length > 1 ? 's' : ''}. Click "Convert → Full Pages" to turn each slide into an editable board page!`
          );
        } catch {
          notify('Could not open this PPTX file. Try saving it as PDF if it uses legacy .ppt.');
        }
      } else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        const item: LessonItem = {
          id: uid(),
          subj: subject,
          type: 'pdf',
          title,
          blob: file,
          updatedAt: Date.now(),
        };
        setItems((prev) => [...prev, item]);
        saveItem(item);
        setActiveId(item.id);
      } else if (file.type.startsWith('image/')) {
        const url = await new Promise<string>((resolve) => {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result || ''));
          fr.readAsDataURL(file);
        });
        setPendingImage({ url, fileName: file.name });
      } else {
        notify('Upload PDF, PPTX, or image (PNG, JPG, GIF).');
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const convertPptxToPages = (item: LessonItem) => {
    const slides = item.slides || [];
    if (!slides.length) {
      notify('No slides found to convert.');
      return;
    }
    const baseTime = Date.now();
    const isHexDark = (hex?: string) => {
      if (!hex || !/^#([0-9a-f]{6})$/i.test(hex)) return false;
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) < 128;
    };
    const newPages: LessonItem[] = slides.map((slide, idx) => {
      const bgColor = slide.bgColor || '#ffffff';
      const darkInkBg = isHexDark(bgColor);
      const joinedText = slide.texts
        .map((t) => t.text.trim())
        .filter(Boolean)
        .join('\n\n');
      const stamps: InkStroke[] = slide.images.map((im, i) => ({
        id: uid(),
        kind: 'stamp',
        color: '#7c1627',
        width: 2,
        points: [],
        src: im.src,
        label: `Slide ${slide.index} Visual ${i + 1}`,
        x: Math.round((im.x / 100) * BOARD_W),
        y: Math.round((im.y / 100) * boardH),
        w: Math.max(80, Math.round((im.w / 100) * BOARD_W)),
        h: Math.max(60, Math.round((im.h / 100) * boardH)),
      }));
      return {
        id: uid(),
        subj: item.subj || subject,
        type: 'note',
        title: `${item.title} — Slide ${slide.index}`,
        text: joinedText,
        ink: stamps,
        bgKind: 'solid',
        bgColor,
        darkInkBg,
        tpl: 'blank',
        updatedAt: baseTime + idx,
      };
    });
    setItems((prev) => [...prev, ...newPages]);
    newPages.forEach((p) => saveItem(p));
    setActiveId(newPages[0].id);
    notify(`Converted ${newPages.length} PPTX slide${newPages.length > 1 ? 's' : ''} into editable full pages!`);
  };

  const handleBgImageFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const url = await new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.readAsDataURL(file);
    });
    if (activeItem?.type === 'note') {
      updateItem({ ...activeItem, bgImage: url, bgKind: 'image' });
      notify('Background image applied.');
    } else {
      setPendingImage({ url, fileName: file.name });
    }
    if (bgImageInputRef.current) bgImageInputRef.current.value = '';
  };

  const applyPendingImageAsForeground = () => {
    if (!pendingImage) return;
    const { url, fileName } = pendingImage;
    const im = new Image();
    im.onload = () => {
      const maxW = 460;
      const maxH = 340;
      let w = im.naturalWidth || 320;
      let h = im.naturalHeight || 240;
      const ratio = Math.min(maxW / w, maxH / h, 1);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
      insertStampToActive(url, w, h, fileName);
      setMode('select');
      notify('Foreground image added — drag corners to resize.');
    };
    im.onerror = () => {
      insertStampToActive(url, 320, 240, fileName);
      setMode('select');
    };
    im.src = url;
    setPendingImage(null);
  };

  const applyPendingImageAsBackground = () => {
    if (!pendingImage) return;
    const { url, fileName } = pendingImage;
    if (activeItem && activeItem.type === 'note') {
      updateItem({ ...activeItem, bgImage: url, bgKind: 'image' });
    } else {
      const item: LessonItem = {
        id: uid(),
        subj: subject,
        type: 'note',
        title: fileName.replace(/\.[^.]+$/, '') || 'Image Board',
        text: '',
        tpl: 'blank',
        bgImage: url,
        bgKind: 'image',
        bgColor: '#ffffff',
        ink: [],
        updatedAt: Date.now(),
      };
      setItems((prev) => [...prev, item]);
      saveItem(item);
      setActiveId(item.id);
    }
    setPendingImage(null);
    notify('Background image set — fills full-screen present mode.');
  };

  const handleAddYouTube = () => {
    const match = /(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/.exec(ytInput.trim());
    if (!match) {
      notify('Invalid YouTube link.');
      return;
    }
    const item: LessonItem = {
      id: uid(),
      subj: subject,
      type: 'yt',
      title: 'YouTube Video',
      vid: match[1],
      updatedAt: Date.now(),
    };
    setItems((prev) => [...prev, item]);
    saveItem(item);
    setActiveId(item.id);
    setYtInput('');
    setShowYtRow(false);
  };

  const handleDeleteItem = (id: string) => {
    const doomed = itemsRef.current.find((it) => it.id === id);
    deleteItem(id);
    if (doomed) schedulePageDelete(doomed);
    setItems((prev) => {
      const next = prev.filter((it) => it.id !== id);
      if (activeId === id) {
        const fallback = next.find((it) => it.subj === subject);
        setActiveId(fallback?.id ?? null);
      }
      return next;
    });
    setConfirmDeleteId(null);
  };

  const handleDuplicateItem = (item: LessonItem) => {
    const copy: LessonItem = {
      ...item,
      id: uid(),
      title: `${item.title} (Copy)`,
      ink: item.ink ? item.ink.map((s) => ({ ...s, id: uid() })) : undefined,
      nodes: item.nodes ? item.nodes.map((n) => ({ ...n })) : undefined,
      updatedAt: Date.now(),
    };
    setItems((prev) => [...prev, copy]);
    saveItem(copy);
    setActiveId(copy.id);
  };

  const handleMoveItem = (id: string, dir: -1 | 1) => {
    const idx = items.findIndex((i) => i.id === id);
    if (idx < 0) return;
    const sameSubjIndices = items
      .map((it, i) => (it.subj === subject ? i : -1))
      .filter((i) => i >= 0);
    const pos = sameSubjIndices.indexOf(idx);
    const targetPos = pos + dir;
    if (targetPos < 0 || targetPos >= sameSubjIndices.length) return;
    const next = [...items];
    const a = sameSubjIndices[pos];
    const b = sameSubjIndices[targetPos];
    [next[a], next[b]] = [next[b], next[a]];
    setItems(next);
  };

  const commitNoteHistory = useCallback((itemId: string, prev: InkStroke[]) => {
    const nextUndo = [...undoStackRef.current.slice(-49), { kind: 'note' as const, itemId, prev }];
    undoStackRef.current = nextUndo;
    redoStackRef.current = [];
    setUndoStack(nextUndo);
    setRedoStack([]);
  }, []);

  const commitPdfHistory = useCallback(
    (itemId: string, pageNum: number, prev: InkStroke[]) => {
      const nextUndo = [...undoStackRef.current.slice(-49), { kind: 'pdf' as const, itemId, pageNum, prev }];
      undoStackRef.current = nextUndo;
      redoStackRef.current = [];
      setUndoStack(nextUndo);
      setRedoStack([]);
    },
    []
  );

  const updatePdfPageInk = useCallback(
    (itemId: string, pageNum: number, strokes: InkStroke[]) => {
      const nextItem = { ...(pdfInkRef.current[itemId] || {}), [pageNum]: strokes };
      pdfInkRef.current = { ...pdfInkRef.current, [itemId]: nextItem };
      setPdfInk((prev) => ({ ...prev, [itemId]: { ...(prev[itemId] || {}), [pageNum]: strokes } }));
      savePdfInk(itemId, nextItem);
    },
    []
  );

  const handleUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (!stack.length) return;
    const entry = stack[stack.length - 1];
    const nextUndo = stack.slice(0, -1);
    undoStackRef.current = nextUndo;
    setUndoStack(nextUndo);

    if (entry.kind === 'note') {
      const it = itemsRef.current.find((i) => i.id === entry.itemId);
      if (it) {
        const nextRedo = [...redoStackRef.current.slice(-49), { kind: 'note' as const, itemId: it.id, prev: it.ink || [] }];
        redoStackRef.current = nextRedo;
        setRedoStack(nextRedo);
        updateItem({ ...it, ink: entry.prev });
      }
    } else if (entry.pageNum) {
      const current = pdfInkRef.current[entry.itemId]?.[entry.pageNum] || [];
      const nextRedo = [...redoStackRef.current.slice(-49), { kind: 'pdf' as const, itemId: entry.itemId, pageNum: entry.pageNum, prev: current }];
      redoStackRef.current = nextRedo;
      setRedoStack(nextRedo);
      updatePdfPageInk(entry.itemId, entry.pageNum, entry.prev);
    }
  }, [updateItem, updatePdfPageInk]);

  const handleRedo = useCallback(() => {
    const stack = redoStackRef.current;
    if (!stack.length) return;
    const entry = stack[stack.length - 1];
    const nextRedo = stack.slice(0, -1);
    redoStackRef.current = nextRedo;
    setRedoStack(nextRedo);

    if (entry.kind === 'note') {
      const it = itemsRef.current.find((i) => i.id === entry.itemId);
      if (it) {
        const nextUndo = [...undoStackRef.current.slice(-49), { kind: 'note' as const, itemId: it.id, prev: it.ink || [] }];
        undoStackRef.current = nextUndo;
        setUndoStack(nextUndo);
        updateItem({ ...it, ink: entry.prev });
      }
    } else if (entry.pageNum) {
      const current = pdfInkRef.current[entry.itemId]?.[entry.pageNum] || [];
      const nextUndo = [...undoStackRef.current.slice(-49), { kind: 'pdf' as const, itemId: entry.itemId, pageNum: entry.pageNum, prev: current }];
      undoStackRef.current = nextUndo;
      setUndoStack(nextUndo);
      updatePdfPageInk(entry.itemId, entry.pageNum, entry.prev);
    }
  }, [updateItem, updatePdfPageInk]);

  const insertTextIntoActive = useCallback(
    (snippet: string) => {
      if (!activeItem || activeItem.type !== 'note') {
        notify('Open a whiteboard page to insert text.');
        return;
      }
      const ta = textareaRef.current;
      const current = activeItem.text || '';
      if (ta && typeof ta.selectionStart === 'number') {
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const nextText = current.slice(0, start) + snippet + current.slice(end);
        updateItem({ ...activeItem, text: nextText });
        requestAnimationFrame(() => {
          ta.focus();
          ta.setSelectionRange(start + snippet.length, start + snippet.length);
        });
      } else {
        updateItem({ ...activeItem, text: current + (current ? '\n' : '') + snippet });
      }
      setMode('type');
    },
    [activeItem, updateItem, notify]
  );

  // Atomic functional update so rapid Phone Remote typing & Bangla conjunct replacements never drop characters
  const replaceTextInActive = useCallback(
    (delCount: number, snippet: string) => {
      if (!activeId) return;
      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== activeId || it.type !== 'note') return it;
          const cur = it.text || '';
          const nextText = cur.slice(0, Math.max(0, cur.length - delCount)) + snippet;
          const updated = { ...it, text: nextText, updatedAt: Date.now() };
          saveItem(updated);
          return updated;
        })
      );
      setMode('type');
    },
    [activeId]
  );

  const insertStrokesToActive = useCallback(
    (strokes: InkStroke[]) => {
      if (!activeItem || (activeItem.type !== 'note' && activeItem.type !== 'img')) {
        notify('Open a whiteboard page to plot or insert diagrams.');
        return;
      }
      commitNoteHistory(activeItem.id, activeItem.ink || []);
      updateItem({ ...activeItem, ink: [...(activeItem.ink || []), ...strokes] });
    },
    [activeItem, commitNoteHistory, updateItem, notify]
  );

  const insertStampToActive = useCallback(
    (dataUrl: string, w: number, h: number, label: string) => {
      if (!activeItem || (activeItem.type !== 'note' && activeItem.type !== 'img')) {
        notify('Open a whiteboard or image page to insert diagrams.');
        return;
      }
      const scale = Math.min(1, 380 / Math.max(w, h));
      const sw = Math.round(w * scale);
      const sh = Math.round(h * scale);
      const stamp: InkStroke = {
        id: uid(),
        kind: 'stamp',
        color: '#7c1627',
        width: 2,
        points: [],
        src: dataUrl,
        label,
        x: Math.round((BOARD_W - sw) / 2),
        y: Math.round((boardH - sh) / 2),
        w: sw,
        h: sh,
      };
      insertStrokesToActive([stamp]);
      setMode('select');
      setSelectedStrokeId(stamp.id);
      notify(`${label} inserted — drag to move.`);
    },
    [activeItem, boardH, insertStrokesToActive, notify]
  );

  // Convert a real screen coordinate (from Compass/Ruler/Protractor/SetSquare)
  // into exact active board coordinates so geometry draws right where the tool sits!
  const screenToBoardCoords = useCallback(
    (originX?: number, originY?: number): [number, number] => {
      if (originX === undefined || originY === undefined) {
        return [BOARD_W / 2, boardH / 2];
      }
      const boardEl = document.querySelector('[data-main-board-wrap="true"]') as HTMLElement | null;
      if (!boardEl) return [BOARD_W / 2, boardH / 2];
      const rect = boardEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return [BOARD_W / 2, boardH / 2];
      const x = ((originX - rect.left) / rect.width) * BOARD_W;
      const y = ((originY - rect.top) / rect.height) * boardH;
      return [
        Math.round(Math.max(24, Math.min(BOARD_W - 24, x))),
        Math.round(Math.max(24, Math.min(boardH - 24, y))),
      ];
    },
    [boardH]
  );

  const escXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const handleDrawCompassCircle = useCallback(
    (radiusPx: number, originX?: number, originY?: number, labelText?: string, overrideColor?: string, showCenterDot = true) => {
      const r = Math.min(310, Math.max(18, Math.round(radiusPx)));
      const [cx, cy] = screenToBoardCoords(originX, originY);
      const drawCol = overrideColor || color;
      const pad = 28;
      const sw = r * 2 + pad * 2;
      const sh = r * 2 + pad * 2;
      const lx = sw / 2;
      const ly = sh / 2;
      const strokeW = Math.max(2, strokeSize);
      const labelW = labelText ? Math.max(70, Math.round(labelText.length * 10 + 18)) : 0;
      const radiusSvg = labelText
        ? `<line x1="${lx}" y1="${ly}" x2="${lx + r}" y2="${ly}" stroke="${drawCol}" stroke-width="1.6" stroke-dasharray="5 4"/>
           <rect x="${lx + r / 2 - labelW / 2}" y="${ly - 30}" width="${labelW}" height="24" rx="7" fill="#ffffff" fill-opacity="0.94" stroke="${drawCol}" stroke-width="1.4"/>
           <text x="${lx + r / 2}" y="${ly - 13}" text-anchor="middle" font-size="13" font-family="IBM Plex Mono, Plus Jakarta Sans, sans-serif" font-weight="700" fill="${drawCol}">${escXml(labelText)}</text>`
        : '';

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}">
        <circle cx="${lx}" cy="${ly}" r="${r}" fill="none" stroke="${drawCol}" stroke-width="${strokeW}"/>
        ${radiusSvg}
        ${showCenterDot ? `<circle cx="${lx}" cy="${ly}" r="3.5" fill="#c92a2a"/>` : ''}
      </svg>`;

      const stamp: InkStroke = {
        id: uid(),
        kind: 'stamp',
        color: drawCol,
        width: strokeW,
        points: [],
        src: svgToDataUrl(svg),
        label: labelText ? `Circle (${labelText})` : 'Compass Circle',
        x: Math.round(Math.max(4, Math.min(BOARD_W - sw - 4, cx - lx))),
        y: Math.round(Math.max(4, Math.min(boardH - sh - 4, cy - ly))),
        w: sw,
        h: sh,
      };
      insertStrokesToActive([stamp]);
      setMode('select');
      setSelectedStrokeId(stamp.id);
      notify(labelText ? `Circle drawn (${labelText}) — drag to move.` : 'Circle drawn — drag to move.');
    },
    [color, strokeSize, boardH, insertStrokesToActive, notify, screenToBoardCoords]
  );

  const handleDrawGeometry = useCallback(
    (payload: GeometryDrawPayload) => {
      const [cx, cy] = screenToBoardCoords(payload.originX, payload.originY);
      const strokeW = Math.max(2, strokeSize);
      const drawCol = payload.color || color;

      if (payload.kind === 'line') {
        const len = Math.max(20, Math.round(payload.value || 304));
        const deg = payload.angleDeg || 0;
        const rad = (deg * Math.PI) / 180;
        const dx = (Math.cos(rad) * len) / 2;
        const dy = (Math.sin(rad) * len) / 2;
        const p1 = { x: -dx, y: -dy };
        const p2 = { x: dx, y: dy };
        const labelPad = payload.labelText ? 44 : 18;
        const minX = Math.min(p1.x, p2.x) - labelPad;
        const maxX = Math.max(p1.x, p2.x) + labelPad;
        const minY = Math.min(p1.y, p2.y) - labelPad;
        const maxY = Math.max(p1.y, p2.y) + labelPad;
        const sw = Math.ceil(maxX - minX);
        const sh = Math.ceil(maxY - minY);
        const ox = -minX;
        const oy = -minY;
        const labelSvg = payload.labelText
          ? (() => {
              const nx = Math.sin(rad) * 24;
              const ny = -Math.cos(rad) * 24;
              const lw = Math.max(60, Math.round(payload.labelText.length * 9 + 18));
              return `<rect x="${ox + nx - lw / 2}" y="${oy + ny - 13}" width="${lw}" height="24" rx="7" fill="#ffffff" fill-opacity="0.94" stroke="${drawCol}" stroke-width="1.4"/>
                <text x="${ox + nx}" y="${oy + ny + 4}" text-anchor="middle" font-size="12" font-family="IBM Plex Mono, Plus Jakarta Sans, sans-serif" font-weight="700" fill="${drawCol}">${escXml(payload.labelText)}</text>`;
            })()
          : '';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}">
          <line x1="${ox + p1.x}" y1="${oy + p1.y}" x2="${ox + p2.x}" y2="${oy + p2.y}" stroke="${drawCol}" stroke-width="${strokeW}" stroke-linecap="round"/>
          <circle cx="${ox + p1.x}" cy="${oy + p1.y}" r="3.5" fill="${drawCol}"/>
          <circle cx="${ox + p2.x}" cy="${oy + p2.y}" r="3.5" fill="${drawCol}"/>
          ${labelSvg}
        </svg>`;
        const stamp: InkStroke = {
          id: uid(),
          kind: 'stamp',
          color: drawCol,
          width: strokeW,
          points: [],
          src: svgToDataUrl(svg),
          label: payload.labelText ? `Line ${payload.labelText}` : `Line ${deg}°`,
          x: Math.round(Math.max(4, Math.min(BOARD_W - sw - 4, cx - ox))),
          y: Math.round(Math.max(4, Math.min(boardH - sh - 4, cy - oy))),
          w: sw,
          h: sh,
        };
        insertStrokesToActive([stamp]);
        setMode('select');
        setSelectedStrokeId(stamp.id);
        notify(`Line drawn (${payload.labelText || `${len} px`}, ${deg}°) — drag to move.`);
      } else if (payload.kind === 'angle') {
        const deg = Math.max(1, Math.min(360, payload.value || 60));
        const rad = (deg * Math.PI) / 180;
        const arm = Math.max(48, Math.min(460, Math.round(payload.armPx || 190)));
        const arcR = Math.max(26, Math.min(62, Math.round(arm * 0.3)));
        const ax = arm * Math.cos(rad);
        const ay = -arm * Math.sin(rad);
        const midRad = ((deg / 2) * Math.PI) / 180;
        const lx = (arcR + 30) * Math.cos(midRad);
        const ly = -(arcR + 30) * Math.sin(midRad);

        const isArcOnly = Boolean(payload.arcOnly);
        // Compute tight bounding box around vertex (0,0), base arm (unless arcOnly), rotated arm, full arc & label
        const ptsX = isArcOnly ? [0, -arcR, arcR, lx - 36, lx + 36] : [0, arm, ax, -arcR, arcR, lx - 36, lx + 36];
        const ptsY = isArcOnly ? [0, -arcR, arcR, ly - 18, ly + 18] : [0, ay, -arcR, arcR, ly - 18, ly + 18];
        if (deg >= 90 && deg < 360) ptsY.push(-arcR);
        if (deg >= 180) ptsX.push(-arcR);
        if (deg >= 270) ptsY.push(arcR);
        const pad = 18;
        const minX = Math.min(...ptsX) - pad;
        const maxX = Math.max(...ptsX) + pad;
        const minY = Math.min(...ptsY) - pad;
        const maxY = Math.max(...ptsY) + pad;
        const sw = Math.ceil(maxX - minX);
        const sh = Math.ceil(maxY - minY);
        const vx = -minX;
        const vy = -minY;

        const arcSvg =
          deg < 360
            ? (() => {
                const arx = vx + arcR * Math.cos(rad);
                const ary = vy - arcR * Math.sin(rad);
                const large = deg > 180 ? 1 : 0;
                return isArcOnly
                  ? `<path d="M ${vx + arcR} ${vy} A ${arcR} ${arcR} 0 ${large} 0 ${arx} ${ary}" fill="none" stroke="#c92a2a" stroke-width="2.8" stroke-linecap="round"/>`
                  : `<path d="M ${vx} ${vy} L ${vx + arcR} ${vy} A ${arcR} ${arcR} 0 ${large} 0 ${arx} ${ary} Z" fill="rgba(201,42,42,0.14)" stroke="none"/>
                  <path d="M ${vx + arcR} ${vy} A ${arcR} ${arcR} 0 ${large} 0 ${arx} ${ary}" fill="none" stroke="#c92a2a" stroke-width="2.4"/>`;
              })()
            : `<circle cx="${vx}" cy="${vy}" r="${arcR}" fill="${isArcOnly ? 'none' : 'rgba(201,42,42,0.12)'}" stroke="#c92a2a" stroke-width="2.6"/>`;

        const labelSvg = payload.labelText
          ? (() => {
              const lw = Math.max(48, Math.round(payload.labelText.length * 10 + 16));
              return `<rect x="${vx + lx - lw / 2}" y="${vy + ly - 12}" width="${lw}" height="24" rx="7" fill="#ffffff" fill-opacity="0.94" stroke="#c92a2a" stroke-width="1.4"/>
                <text x="${vx + lx}" y="${vy + ly + 5}" text-anchor="middle" font-size="13" font-family="IBM Plex Mono, Plus Jakarta Sans, sans-serif" font-weight="700" fill="#c92a2a">${escXml(payload.labelText)}</text>`;
            })()
          : '';

        const armsSvg = isArcOnly
          ? ''
          : `<line x1="${vx}" y1="${vy}" x2="${vx + arm}" y2="${vy}" stroke="${color}" stroke-width="${strokeW}" stroke-linecap="round"/>
          <line x1="${vx}" y1="${vy}" x2="${vx + ax}" y2="${vy + ay}" stroke="${color}" stroke-width="${strokeW}" stroke-linecap="round"/>`;

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}">
          ${arcSvg}
          ${armsSvg}
          <circle cx="${vx}" cy="${vy}" r="${isArcOnly ? 3 : 4.5}" fill="#c92a2a"/>
          ${labelSvg}
        </svg>`;

        const stamp: InkStroke = {
          id: uid(),
          kind: 'stamp',
          color,
          width: strokeW,
          points: [],
          src: svgToDataUrl(svg),
          label: isArcOnly ? `Angle Arc ${deg}°` : `Angle ${deg}°`,
          // Place the vertex EXACTLY at the Protractor's crosshair center (cx, cy)!
          x: Math.round(Math.max(4, Math.min(BOARD_W - sw - 4, cx - vx))),
          y: Math.round(Math.max(4, Math.min(boardH - sh - 4, cy - vy))),
          w: sw,
          h: sh,
        };
        insertStrokesToActive([stamp]);
        setMode('select');
        setSelectedStrokeId(stamp.id);
        notify(
          isArcOnly
            ? `Angle Arc ${deg}° placed — drag or rotate onto your 2 lines!`
            : `Angle ${deg}° placed at vertex — drag anywhere to move!`
        );
      } else if (payload.kind === 'tri30' || payload.kind === 'tri45') {
        const is45 = payload.kind === 'tri45';
        const wTri = 220;
        const hTri = is45 ? 220 : Math.round(wTri * Math.sqrt(3));
        const rad = ((payload.angleDeg || 0) * Math.PI) / 180;
        const rot = (px: number, py: number) => ({
          x: px * Math.cos(rad) - py * Math.sin(rad),
          y: px * Math.sin(rad) + py * Math.cos(rad),
        });
        const p1 = rot(-wTri / 2, hTri / 3);
        const p2 = rot(-wTri / 2, (-2 * hTri) / 3);
        const p3 = rot(wTri / 2, hTri / 3);
        const pad = 16;
        const minX = Math.min(p1.x, p2.x, p3.x) - pad;
        const maxX = Math.max(p1.x, p2.x, p3.x) + pad;
        const minY = Math.min(p1.y, p2.y, p3.y) - pad;
        const maxY = Math.max(p1.y, p2.y, p3.y) + pad;
        const sw = Math.ceil(maxX - minX);
        const sh = Math.ceil(maxY - minY);
        const ox = -minX;
        const oy = -minY;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}">
          <polygon points="${ox + p1.x},${oy + p1.y} ${ox + p2.x},${oy + p2.y} ${ox + p3.x},${oy + p3.y}" fill="rgba(124,22,39,0.06)" stroke="${color}" stroke-width="${Math.max(2.2, strokeW)}" stroke-linejoin="miter"/>
        </svg>`;
        const stamp: InkStroke = {
          id: uid(),
          kind: 'stamp',
          color,
          width: strokeW,
          points: [],
          src: svgToDataUrl(svg),
          label: is45 ? '45°-45°-90° Triangle' : '30°-60°-90° Triangle',
          x: Math.round(Math.max(4, Math.min(BOARD_W - sw - 4, cx - ox))),
          y: Math.round(Math.max(4, Math.min(boardH - sh - 4, cy - oy))),
          w: sw,
          h: sh,
        };
        insertStrokesToActive([stamp]);
        setMode('select');
        setSelectedStrokeId(stamp.id);
        notify(`${stamp.label} stamped — drag to move.`);
      } else if (payload.kind === 'arc') {
        const r = Math.min(310, Math.max(18, Math.round(payload.value || 114)));
        const span = Math.max(10, Math.min(360, Math.round(payload.arcDeg || 180)));
        const startDeg = ((Math.round(payload.startAngleDeg || 0) % 360) + 360) % 360;
        const startRad = (startDeg * Math.PI) / 180;
        const endRad = ((startDeg + span) * Math.PI) / 180;
        const pad = 28;
        const sw = r * 2 + pad * 2;
        const sh = r * 2 + pad * 2;
        const ox = sw / 2;
        const oy = sh / 2;
        const sx = ox + r * Math.cos(startRad);
        const sy = oy - r * Math.sin(startRad);
        const ex = ox + r * Math.cos(endRad);
        const ey = oy - r * Math.sin(endRad);
        const large = span > 180 ? 1 : 0;
        const showDot = payload.centerDot !== false;
        const arcPath =
          span >= 360
            ? `<circle cx="${ox}" cy="${oy}" r="${r}" fill="none" stroke="${drawCol}" stroke-width="${strokeW}"/>`
            : `<path d="M ${sx} ${sy} A ${r} ${r} 0 ${large} 0 ${ex} ${ey}" fill="none" stroke="${drawCol}" stroke-width="${strokeW}" stroke-linecap="round"/>`;
        const labelSvg = payload.labelText
          ? (() => {
              const txt = `${payload.labelText} (${span}°)`;
              const mid = ((startDeg + span / 2) * Math.PI) / 180;
              const lx = ox + r * 0.55 * Math.cos(mid);
              const ly = oy - r * 0.55 * Math.sin(mid);
              const lw = Math.max(82, Math.round(txt.length * 9 + 18));
              return `<rect x="${lx - lw / 2}" y="${ly - 12}" width="${lw}" height="24" rx="7" fill="#ffffff" fill-opacity="0.94" stroke="${drawCol}" stroke-width="1.4"/>
                <text x="${lx}" y="${ly + 5}" text-anchor="middle" font-size="12" font-family="IBM Plex Mono, Plus Jakarta Sans, sans-serif" font-weight="700" fill="${drawCol}">${escXml(txt)}</text>`;
            })()
          : '';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}">
          ${arcPath}
          ${showDot ? `<circle cx="${ox}" cy="${oy}" r="3.5" fill="#c92a2a"/>` : ''}
          ${labelSvg}
        </svg>`;
        const stamp: InkStroke = {
          id: uid(),
          kind: 'stamp',
          color: drawCol,
          width: strokeW,
          points: [],
          src: svgToDataUrl(svg),
          label: `Compass Arc ${span}°`,
          x: Math.round(Math.max(4, Math.min(BOARD_W - sw - 4, cx - ox))),
          y: Math.round(Math.max(4, Math.min(boardH - sh - 4, cy - oy))),
          w: sw,
          h: sh,
        };
        insertStrokesToActive([stamp]);
        setMode('select');
        setSelectedStrokeId(stamp.id);
        notify(`Compass arc (${span}°) placed — drag to move!`);
      }
    },
    [color, strokeSize, boardH, insertStrokesToActive, notify, screenToBoardCoords]
  );

  // Real Gemini AI Mistake Checker
  const runAiCheck = async () => {
    const text =
      activeItem?.type === 'note'
        ? activeItem.text || ''
        : activeItem?.type === 'pptx'
        ? (activeItem.slides || [])
            .map((s) => s.texts.map((x) => x.text).join('\n'))
            .join('\n\n')
        : '';

    setAiTab('check');
    setAiOpen(true);
    setAiError(null);
    setAiResult(null);

    if (!text.trim()) {
      setAiError('This page has no text yet. Type notes, formulas, or code first, then click AI Check.');
      return;
    }

    setAiLoading(true);
    try {
      const resp = await fetch('/api/ai-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          subject,
          lang: settings.lang,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data?.error || 'Could not check page right now.');
      } else {
        setAiResult(data as AiCheckResult);
      }
    } catch {
      setAiError('Network error while contacting AI checker.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiSingleFix = (issue: AiIssue) => {
    if (!activeItem || activeItem.type !== 'note') {
      notify('Auto-apply works directly on whiteboard note pages.');
      return;
    }
    const current = activeItem.text || '';
    if (issue.original && current.includes(issue.original)) {
      updateItem({ ...activeItem, text: current.replace(issue.original, issue.correction) });
      notify('Fix applied.');
    } else {
      notify('Original text was already edited or not found.');
    }
  };

  const applyAiAllFixes = (correctedText: string) => {
    if (!activeItem || activeItem.type !== 'note') return;
    updateItem({ ...activeItem, text: correctedText });
    notify('All suggested corrections applied.');
  };

  const applyPageBackground = (value: string, kind: 'solid' | 'gradient', dark: boolean) => {
    if (!activeItem) return;
    if (activeItem.type !== 'note') {
      notify('Switch to a Whiteboard Note page to change background color.');
      return;
    }
    updateItem({ ...activeItem, bgColor: value, bgKind: kind, bgImage: undefined, darkInkBg: dark });
    if (dark && (color === '#14213d' || color === '#7c1627')) {
      setColor('#ffffff');
    } else if (!dark && color === '#ffffff') {
      setColor('#14213d');
    }
    setOpenMenu(null);
  };

  const handleSaveCustomColor = (hex: string) => {
    const existing = settings.customColors || [];
    if (!existing.includes(hex)) {
      updateSettings({ ...settings, customColors: [...existing.slice(-7), hex] });
      notify(`Saved color ${hex}`);
    }
  };

  const handleClearActiveInk = () => {
    if (!activeItem) return;
    if (activeItem.type === 'pdf' || activeItem.type === 'pptx') {
      const existingPages = pdfInk[activeItem.id] || {};
      if (!Object.keys(existingPages).length) {
        notify('Page ink is already clear.');
        return;
      }
      savePdfInk(activeItem.id, {});
      setPdfInk((prev) => ({ ...prev, [activeItem.id]: {} }));
      setOpenMenu(null);
      notify('Cleared all annotations on this document.');
      return;
    }
    if (activeItem.type !== 'note') return;
    if (!activeItem.ink?.length) {
      notify('Board ink is already clear.');
      return;
    }
    commitNoteHistory(activeItem.id, activeItem.ink);
    updateItem({ ...activeItem, ink: [] });
    setSelectedStrokeId(null);
    setOpenMenu(null);
    notify('Cleared ink on this page (Undo available).');
  };

  const handleClearAllOnPage = () => {
    if (!activeItem) return;
    if (activeItem.type === 'pdf' || activeItem.type === 'pptx') {
      savePdfInk(activeItem.id, {});
      setPdfInk((prev) => ({ ...prev, [activeItem.id]: {} }));
      setOpenMenu(null);
      notify('Cleared all ink annotations on this document.');
      return;
    }
    if (activeItem.type === 'img') {
      if (activeItem.ink?.length) {
        commitNoteHistory(activeItem.id, activeItem.ink);
        updateItem({ ...activeItem, ink: [] });
      }
      setSelectedStrokeId(null);
      setOpenMenu(null);
      notify('Cleared all drawings on this image page.');
      return;
    }
    if (activeItem.type !== 'note') return;
    if (!activeItem.ink?.length && !activeItem.text?.trim() && !activeItem.bgImage) {
      notify('This page is already empty.');
      setOpenMenu(null);
      return;
    }
    // Save an automatic recovery snapshot so accidental clicks can be restored from Version History
    savePageSnapshot(activeItem);
    if (activeItem.ink?.length) {
      commitNoteHistory(activeItem.id, activeItem.ink);
    }
    updateItem({ ...activeItem, ink: [], text: '', bgImage: undefined, bgKind: activeItem.bgKind === 'image' ? 'solid' : activeItem.bgKind });
    setSelectedStrokeId(null);
    setSelectedStrokeIds([]);
    setOpenMenu(null);
    notify('Page cleared (ink + text). Saved to Version History if you need to restore!');
  };

  const handleClearTextOnly = () => {
    if (!activeItem || activeItem.type !== 'note') {
      notify('Open a note page to clear typed text.');
      setOpenMenu(null);
      return;
    }
    if (!activeItem.text?.trim()) {
      notify('No typed text on this page.');
      setOpenMenu(null);
      return;
    }
    savePageSnapshot(activeItem);
    updateItem({ ...activeItem, text: '' });
    setOpenMenu(null);
    notify('Cleared typed text only. Ink & diagrams kept intact!');
  };

  const handleClearShapesOnly = () => {
    if (!activeItem || activeItem.type !== 'note') {
      notify('Open a note page to clear shapes.');
      setOpenMenu(null);
      return;
    }
    const list = activeItem.ink || [];
    const next = list.filter(
      (s) => s.kind !== 'shape' && s.kind !== 'stamp' && s.kind !== 'axes'
    );
    if (next.length === list.length) {
      notify('No shapes, stamps, or axes found on this page.');
      setOpenMenu(null);
      return;
    }
    commitNoteHistory(activeItem.id, list);
    updateItem({ ...activeItem, ink: next });
    setSelectedStrokeId(null);
    setSelectedStrokeIds([]);
    setOpenMenu(null);
    notify('Cleared shapes & diagrams only. Handwriting & text kept!');
  };

  const handleCleanDiagram = (explicitIds?: string[]) => {
    if (!activeItem || activeItem.type !== 'note') {
      notify('Open a note page to clean diagrams.');
      return;
    }
    const list = activeItem.ink || [];
    const targetSet = explicitIds && explicitIds.length > 0 ? new Set(explicitIds) : null;
    let converted = 0;
    const next = list.map((s) => {
      if (targetSet && !targetSet.has(s.id)) return s;
      if (s.locked || (s.kind !== 'free' && s.kind !== 'soft' && s.kind !== 'brush')) return s;
      const rec = recognizeAutoShape(s.points);
      if (!rec) return s;
      converted++;
      return {
        ...s,
        kind: 'shape' as const,
        shape: rec.shape,
        points: rec.pts,
        fill: s.fill && s.fill !== 'transparent' ? s.fill : undefined,
      };
    });
    if (converted === 0) {
      notify('No rough circles, rectangles, triangles, or lines detected to clean.');
      return;
    }
    commitNoteHistory(activeItem.id, list);
    updateItem({ ...activeItem, ink: next });
    setOpenMenu(null);
    notify(`Cleaned ${converted} hand-drawn shape${converted > 1 ? 's' : ''} into crisp geometry!`);
  };

  const handleRestoreBackup = async (restoredItems: LessonItem[], restoredSettings?: AppSettings) => {
    const existingIds = new Set(items.map((i) => i.id));
    const merged = [...items];
    for (const it of restoredItems) {
      if (!it || !it.id || !it.subj || !it.type) continue;
      if (!existingIds.has(it.id)) {
        merged.push(it);
        existingIds.add(it.id);
      } else {
        const idx = merged.findIndex((m) => m.id === it.id);
        if (idx >= 0) merged[idx] = it;
      }
      await saveItem(it);
    }
    setItems(merged);
    if (restoredSettings) {
      setSettings(restoredSettings);
      await saveSettings(restoredSettings);
    }
    if (!activeId && merged.length > 0) {
      setActiveId(merged[0].id);
    }
    notify(`Restored ${restoredItems.length} notes onto this device!`);
  };

  const handleGroupToggle = () => {
    if (!activeItem || activeItem.type !== 'note' || selectedStrokeIds.length < 2) return;
    const list = activeItem.ink || [];
    const selSet = new Set(selectedStrokeIds);
    const chosen = list.filter((s) => selSet.has(s.id));
    if (chosen.length < 2) return;
    const firstGid = chosen[0].groupId;
    const allGrouped = Boolean(firstGid) && chosen.every((s) => s.groupId === firstGid);
    commitNoteHistory(activeItem.id, list);
    const newGid = allGrouped ? undefined : `grp-${uid()}`;
    updateItem({
      ...activeItem,
      ink: list.map((s) => (selSet.has(s.id) ? { ...s, groupId: newGid } : s)),
    });
    notify(allGrouped ? 'Ungrouped selected objects.' : `Grouped ${chosen.length} objects together!`);
  };

  const handleDeleteMulti = () => {
    if (!activeItem || activeItem.type !== 'note' || !selectedStrokeIds.length) return;
    const list = activeItem.ink || [];
    const selSet = new Set(selectedStrokeIds);
    const next = list.filter((s) => s.locked || !selSet.has(s.id));
    if (next.length === list.length) {
      notify('Selected objects are locked.');
      return;
    }
    commitNoteHistory(activeItem.id, list);
    updateItem({ ...activeItem, ink: next });
    setSelectedStrokeIds([]);
    notify('Deleted selected objects (Undo available).');
  };

  const handleDuplicateMulti = () => {
    if (!activeItem || activeItem.type !== 'note' || !selectedStrokeIds.length) return;
    const list = activeItem.ink || [];
    const selSet = new Set(selectedStrokeIds);
    const groupMap = new Map<string, string>();
    const clones: InkStroke[] = [];
    for (const s of list) {
      if (!selSet.has(s.id)) continue;
      let nextGid: string | undefined;
      if (s.groupId) {
        if (!groupMap.has(s.groupId)) groupMap.set(s.groupId, `grp-${uid()}`);
        nextGid = groupMap.get(s.groupId);
      }
      const shifted: InkStroke =
        s.kind === 'stamp'
          ? { ...s, id: uid(), groupId: nextGid, x: (s.x ?? 0) + 24, y: (s.y ?? 0) + 24 }
          : {
              ...s,
              id: uid(),
              groupId: nextGid,
              points: s.points.map(([x, y, w]) =>
                w !== undefined ? [x + 24, y + 24, w] : [x + 24, y + 24]
              ),
            };
      clones.push(shifted);
    }
    if (!clones.length) return;
    commitNoteHistory(activeItem.id, list);
    updateItem({ ...activeItem, ink: [...list, ...clones] });
    setSelectedStrokeIds(clones.map((c) => c.id));
    notify(`Duplicated ${clones.length} objects.`);
  };

  const handleScaleMulti = (factor: number) => {
    if (!activeItem || activeItem.type !== 'note' || !selectedStrokeIds.length) return;
    const list = activeItem.ink || [];
    const selSet = new Set(selectedStrokeIds);
    const chosen = list.filter((s) => selSet.has(s.id) && !s.locked);
    if (!chosen.length) return;
    const mb = getMultiBounds(chosen, BOARD_W, boardH);
    if (!mb) return;
    const cx = mb.x + mb.w / 2;
    const cy = mb.y + mb.h / 2;
    commitNoteHistory(activeItem.id, list);
    updateItem({
      ...activeItem,
      ink: list.map((s) => (selSet.has(s.id) && !s.locked ? scaleStrokeAround(s, cx, cy, factor) : s)),
    });
  };

  const handleRunOcr = useCallback(
    async (explicitIds?: string[], langOverride?: OcrLangMode) => {
      if (!activeItem || activeItem.type !== 'note') {
        notify('Open a note page with handwriting to run OCR.');
        return;
      }
      const list = activeItem.ink || [];
      const ids = explicitIds ?? (selectedStrokeIds.length ? selectedStrokeIds : selectedStrokeId ? [selectedStrokeId] : []);
      const targetStrokes = ids.length
        ? list.filter((s) => ids.includes(s.id))
        : list.filter((s) => s.kind !== 'axes' && s.kind !== 'stamp');
      if (!targetStrokes.length) {
        notify('Select or drag a box around handwriting first.');
        return;
      }
      const jpegBase64 = renderStrokesToJpegBase64(targetStrokes, BOARD_W, boardH);
      if (!jpegBase64) {
        notify('Could not capture handwriting area.');
        return;
      }
      const effectiveLang = langOverride ?? ocrLangMode;
      setOcrReplaceIds(ids.length ? targetStrokes.map((s) => s.id) : []);
      setOcrError(null);
      setOcrText('');
      setOcrLoading(true);
      setOcrOpen(true);
      try {
        const res = await fetch('/api/ai-ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: jpegBase64,
            mimeType: 'image/jpeg',
            subject,
            lang: effectiveLang,
            mode: 'text',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || `Server returned ${res.status}`);
        }
        setOcrText(typeof data?.text === 'string' ? data.text : '');
      } catch (err) {
        setOcrError(err instanceof Error ? err.message : 'OCR request failed.');
      } finally {
        setOcrLoading(false);
      }
    },
    [activeItem, selectedStrokeIds, selectedStrokeId, boardH, subject, ocrLangMode, notify]
  );

  const handleOcrInsertToNote = () => {
    if (!activeItem || activeItem.type !== 'note' || !ocrText.trim()) return;
    const prev = activeItem.text || '';
    const sep = prev.trim() ? '\n\n' : '';
    updateItem({ ...activeItem, text: `${prev}${sep}${ocrText.trim()}` });
    setOcrOpen(false);
    setMode('type');
    notify('Inserted converted text into board notes!');
  };

  const handleOcrReplaceWithTextStamp = () => {
    if (!activeItem || activeItem.type !== 'note' || !ocrText.trim()) return;
    const list = activeItem.ink || [];
    const targetSet = new Set(ocrReplaceIds);
    const chosen = list.filter((s) => targetSet.has(s.id));
    const mb = chosen.length ? getMultiBounds(chosen, BOARD_W, boardH) : null;
    const cleanText = ocrText.trim();
    const lines = cleanText.split('\n');
    const longest = lines.reduce((m, l) => Math.max(m, l.length), 6);
    const fontSize = mb ? Math.max(18, Math.min(34, Math.round(mb.h / Math.max(1, lines.length) * 0.62))) : 24;
    const estW = Math.min(Math.max(160, BOARD_W - 40), Math.max(120, Math.round(longest * fontSize * 0.62 + 32)));
    const estH = Math.max(48, Math.round(lines.length * fontSize * 1.45 + 18));
    const inkColor = activeItem.darkInkBg ? '#f8fafc' : '#14213d';
    const boxStroke: InkStroke = {
      id: uid(),
      kind: 'stamp',
      color: inkColor,
      width: 1,
      points: [],
      x: Math.max(12, Math.min(BOARD_W - Math.min(estW, 240), Math.round(mb ? mb.x : 120))),
      y: Math.max(12, Math.min(boardH - 60, Math.round(mb ? mb.y : 120))),
      w: estW,
      h: estH,
      label: cleanText.slice(0, 32),
      textBox: {
        text: cleanText,
        fontSize,
        bold: false,
      },
    };
    commitNoteHistory(activeItem.id, list);
    const kept = ocrReplaceIds.length ? list.filter((s) => !targetSet.has(s.id)) : list;
    updateItem({ ...activeItem, ink: [...kept, boxStroke] });
    setSelectedStrokeIds([]);
    setSelectedStrokeId(boxStroke.id);
    setOcrOpen(false);
    setMode('select');
    notify('Replaced handwriting with editable text!');
  };

  const handleResetView = () => {
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const captureActiveHandwritingPng = useCallback((): string | null => {
    if (!activeItem || activeItem.type !== 'note') return null;
    const list = activeItem.ink || [];
    const target = selectedStrokeIds.length
      ? list.filter((s) => selectedStrokeIds.includes(s.id))
      : list.filter((s) => s.kind !== 'axes' && s.kind !== 'stamp');
    if (!target.length) return null;
    return renderStrokesToPngBase64(target, BOARD_W, boardH);
  }, [activeItem, selectedStrokeIds, boardH]);

  const handleStampSolutionCard = useCallback(
    (title: string, lines: string[]) => {
      if (!activeItem || activeItem.type !== 'note') return;
      const allLines = [title, ...lines].slice(0, 10);
      const longest = allLines.reduce((m, l) => Math.max(m, l.length), 12);
      const fontSize = 16;
      const lineH = 24;
      const padX = 16;
      const padY = 14;
      const w = Math.min(820, Math.max(240, longest * 9.5 + padX * 2));
      const h = Math.max(70, allLines.length * lineH + padY * 2 + 8);
      const esc = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const body = allLines
        .map(
          (ln, i) =>
            `<text x="${padX}" y="${padY + fontSize + i * lineH + (i > 0 ? 4 : 0)}" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-size="${
              i === 0 ? 17 : fontSize
            }" font-weight="${i === 0 || i === allLines.length - 1 ? 700 : 500}" fill="${
              i === 0 ? '#7c1627' : i === allLines.length - 1 ? '#15803d' : '#14213d'
            }">${esc(ln.slice(0, 88))}</text>`
        )
        .join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="10" fill="#fffdf9" stroke="#7c1627" stroke-opacity="0.35" stroke-width="2"/>${body}</svg>`;
      const list = activeItem.ink || [];
      const stamp: InkStroke = {
        id: uid(),
        kind: 'stamp',
        color: '#14213d',
        width: 2,
        points: [],
        src: svgToDataUrl(svg),
        label: title.slice(0, 32),
        x: 60,
        y: 60,
        w,
        h,
      };
      commitNoteHistory(activeItem.id, list);
      updateItem({ ...activeItem, ink: [...list, stamp] });
      setSelectedStrokeId(stamp.id);
      setMathSolverOpen(false);
      setMode('select');
      notify('Solution stamped onto the board!');
    },
    [activeItem, commitNoteHistory, updateItem, notify]
  );

  const captureLiveBoardJpeg = useCallback((): string | null => {
    if (!activeItem) return null;
    const cv = document.createElement('canvas');
    cv.width = 1000;
    cv.height = Math.round((1000 * boardH) / BOARD_W);
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle =
      activeItem.bgKind === 'solid' || !activeItem.bgKind
        ? activeItem.bgColor || '#ffffff'
        : activeItem.darkInkBg
        ? '#1e242b'
        : '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);

    // Subtle grid lines for readability
    if ((activeItem.tpl || 'grid') === 'grid') {
      ctx.strokeStyle = activeItem.darkInkBg ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';
      ctx.lineWidth = 1;
      for (let x = 0; x < cv.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cv.height);
        ctx.stroke();
      }
      for (let y = 0; y < cv.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cv.width, y);
        ctx.stroke();
      }
    }

    // Draw typed text overlay
    if (activeItem.type === 'note' && activeItem.text?.trim()) {
      ctx.fillStyle = activeItem.darkInkBg ? '#f8fafc' : '#14213d';
      ctx.font = '18px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
      const lines = activeItem.text.split('\n').slice(0, 18);
      lines.forEach((ln, idx) => {
        ctx.fillText(ln.slice(0, 95), 24, 34 + idx * 30);
      });
    }

    // Draw ink strokes & shapes
    if (activeItem.ink?.length) {
      drawAllStrokes(ctx, activeItem.ink, BOARD_W, boardH, null);
    }

    return cv.toDataURL('image/jpeg', 0.8);
  }, [activeItem, boardH]);

  const isGraphStroke = (s: InkStroke) =>
    s.kind === 'axes' ||
    s.label === 'graph-plot' ||
    (s.kind === 'stamp' && /^(Graph|y\s*=)/i.test(s.label || ''));

  const hasGraphOnPage = Boolean(activeItem?.ink?.some(isGraphStroke));

  const handleRemoveGraphs = () => {
    if (!activeItem?.ink?.length) {
      notify('No graphs on this page.');
      return;
    }
    const next = activeItem.ink.filter((s) => !isGraphStroke(s));
    if (next.length === activeItem.ink.length) {
      notify('No graph axes or plotted curves found on this page.');
      return;
    }
    commitNoteHistory(activeItem.id, activeItem.ink);
    updateItem({ ...activeItem, ink: next });
    setSelectedStrokeId(null);
    notify('Plot removed — press Undo to restore.');
  };

  const handleAutoGraph = () => {
    const eqs = extractEquationsFromText(activeItem?.text || '');
    if (eqs.length > 0 && activeItem) {
      const target = eqs[0];
      setAutoGraphExpr(target);
      // Auto-plot directly onto the board for instant present-mode teaching!
      const cx = BOARD_W / 2;
      const cy = boardH / 2;
      const step = 35;
      const maxX = cx / step;
      const maxY = cy / step;
      const segments: Array<[number, number][]> = [];
      let cur: [number, number][] = [];
      for (let x = -maxX; x <= maxX; x += 0.05) {
        let y: number;
        try {
          y = evaluateMath(target, { deg: false, x });
        } catch {
          y = NaN;
        }
        if (Number.isFinite(y) && Math.abs(y) <= maxY + 1.2) {
          cur.push([Math.round((cx + step * x) * 10) / 10, Math.round((cy - step * y) * 10) / 10]);
        } else {
          if (cur.length > 1) segments.push(cur);
          cur = [];
        }
      }
      if (cur.length > 1) segments.push(cur);
      if (segments.length) {
        const newStrokes: InkStroke[] = [
          {
            id: uid(),
            kind: 'axes',
            color: activeItem.darkInkBg ? '#e2e8f0' : '#14213d',
            width: 2,
            points: [[0, 0], [BOARD_W, boardH]],
            label: 'graph-plot',
          },
          ...segments.map((pts) => ({
            id: uid(),
            kind: 'free' as const,
            color: activeItem.darkInkBg ? '#facc15' : '#c92a2a',
            width: 3,
            points: pts,
            label: 'graph-plot',
          })),
        ];
        insertStrokesToActive(newStrokes);
        notify(`Plotted y = ${target}`);
      }
    }
    setLabPanel((p) => (p === 'graph' && !eqs.length ? null : 'graph'));
  };

  const pickEyedropperColor = async () => {
    const eyeDropperCtor = (window as unknown as {
      EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
    }).EyeDropper;
    if (!eyeDropperCtor) {
      notify('Eyedropper is available in Chrome/Edge desktop. Use the color picker swatch instead.');
      return;
    }
    try {
      const picker = new eyeDropperCtor();
      const result = await picker.open();
      if (result?.sRGBHex) {
        setColor(result.sRGBHex);
        notify(`Picked color ${result.sRGBHex}`);
      }
    } catch {
      // Cancelled
    }
  };

  const toggleScreenRecord = async () => {
    if (isRecording && mediaRecRef.current) {
      mediaRecRef.current.stop();
      setIsRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') {
      notify('Screen recording requires a desktop browser (Chrome/Edge/Firefox).');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      recordedChunksRef.current = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `master-whiteboard-lesson-${Date.now()}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        stream.getTracks().forEach((tr) => tr.stop());
        setIsRecording(false);
        notify('Lesson recording saved (.webm).');
      };
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (rec.state !== 'inactive') rec.stop();
      });
      rec.start();
      mediaRecRef.current = rec;
      setIsRecording(true);
      notify('Recording lesson screen... tap Stop Rec when finished.');
    } catch {
      notify('Screen recording cancelled.');
    }
  };

  const modifySelectedStroke = (
    action: 'delete' | 'duplicate' | 'front' | 'back' | 'lock' | 'flipX' | 'flipY' | 'rotate'
  ) => {
    if (!activeItem || !selectedStrokeId || !activeItem.ink) return;
    const list = activeItem.ink;
    const target = list.find((s) => s.id === selectedStrokeId);
    if (!target) return;
    commitNoteHistory(activeItem.id, list);

    if (action === 'delete') {
      if (target.locked) {
        notify('Unlock the object before deleting it.');
        return;
      }
      updateItem({ ...activeItem, ink: list.filter((s) => s.id !== selectedStrokeId) });
      setSelectedStrokeId(null);
    } else if (action === 'duplicate') {
      const dup: InkStroke =
        target.kind === 'stamp'
          ? { ...target, id: uid(), locked: false, x: (target.x ?? 350) + 24, y: (target.y ?? 200) + 24 }
          : {
              ...target,
              id: uid(),
              locked: false,
              points: target.points.map(([x, y, w]) =>
                w !== undefined ? [x + 24, y + 24, w] : [x + 24, y + 24]
              ),
            };
      updateItem({ ...activeItem, ink: [...list, dup] });
      setSelectedStrokeId(dup.id);
    } else if (action === 'front') {
      updateItem({ ...activeItem, ink: [...list.filter((s) => s.id !== selectedStrokeId), target] });
    } else if (action === 'back') {
      updateItem({ ...activeItem, ink: [target, ...list.filter((s) => s.id !== selectedStrokeId)] });
    } else if (action === 'lock') {
      updateItem({
        ...activeItem,
        ink: list.map((s) => (s.id === selectedStrokeId ? { ...s, locked: !s.locked } : s)),
      });
    } else if (action === 'flipX') {
      updateItem({
        ...activeItem,
        ink: list.map((s) => (s.id === selectedStrokeId ? flipStroke(s, 'x') : s)),
      });
    } else if (action === 'flipY') {
      updateItem({
        ...activeItem,
        ink: list.map((s) => (s.id === selectedStrokeId ? flipStroke(s, 'y') : s)),
      });
    } else if (action === 'rotate') {
      updateItem({
        ...activeItem,
        ink: list.map((s) => (s.id === selectedStrokeId ? rotateStroke90(s) : s)),
      });
    }
  };

  // Keyboard shortcuts (single mount listener via ref-backed hook)
  useKeyboardShortcuts((e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (!inInput) {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (!inInput) {
          e.preventDefault();
          handleRedo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (!inInput && selectedStrokeId) {
          e.preventDefault();
          modifySelectedStroke('duplicate');
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (!inInput && selectedStrokeId && activeItem?.ink) {
          const found = activeItem.ink.find((s) => s.id === selectedStrokeId);
          if (found) {
            e.preventDefault();
            clipboardStrokeRef.current = JSON.parse(JSON.stringify(found)) as InkStroke;
            notify('Copied object — press Ctrl+V on any page to paste.');
          }
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
        if (!inInput && selectedStrokeId && activeItem?.ink) {
          const found = activeItem.ink.find((s) => s.id === selectedStrokeId);
          if (found) {
            e.preventDefault();
            clipboardStrokeRef.current = JSON.parse(JSON.stringify(found)) as InkStroke;
            modifySelectedStroke('delete');
            notify('Cut object — press Ctrl+V to paste.');
          }
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (!inInput && clipboardStrokeRef.current) {
          if (pendingPasteTimerRef.current) window.clearTimeout(pendingPasteTimerRef.current);
          pendingPasteTimerRef.current = window.setTimeout(() => {
            pendingPasteTimerRef.current = null;
            const orig = clipboardStrokeRef.current;
            if (!orig) return;
            const shifted: InkStroke = {
              ...JSON.parse(JSON.stringify(orig)),
              id: uid(),
              locked: false,
              x: orig.x !== undefined ? orig.x + 24 : undefined,
              y: orig.y !== undefined ? orig.y + 24 : undefined,
              points: orig.points.map(([px, py, pw]) => [px + 24, py + 24, pw] as [number, number, number?]),
            };
            clipboardStrokeRef.current = shifted;
            insertStrokesToActive([shifted]);
            setSelectedStrokeId(shifted.id);
            notify('Pasted object onto board.');
          }, 45);
        }
        return;
      }
      if (inInput) return;
      const k = e.key.toLowerCase();
      if (k === 'v') setMode('select');
      else if (k === 'p') setMode('pen');
      else if (k === 'h') setMode('highlighter');
      else if (k === 'g') setMode('glow');
      else if (k === 'e') setMode('eraser');
      else if (k === 'l') setMode('laser');
      else if (k === 's') setMode('shape');
      else if ((k === 'delete' || k === 'backspace') && selectedStrokeId) {
        modifySelectedStroke('delete');
      }
  });

  // Global Ctrl+V direct image paste from screenshot / WhatsApp / Google / Snipping Tool
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.type.startsWith('image/')) {
          const file = it.getAsFile();
          if (!file) continue;
          if (pendingPasteTimerRef.current) {
            window.clearTimeout(pendingPasteTimerRef.current);
            pendingPasteTimerRef.current = null;
          }
          e.preventDefault();
          const fr = new FileReader();
          fr.onload = () => {
            const url = String(fr.result || '');
            if (url) {
              setPendingImage({ url, fileName: file.name || 'pasted-image.png' });
              notify('Image pasted — choose Foreground or Background.');
            }
          };
          fr.readAsDataURL(file);
          return;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [notify]);

  const toggleFloatingTool = (tool: FloatingTool) => {
    setFloatingTools((prev) =>
      prev.includes(tool) ? prev.filter((x) => x !== tool) : [...prev, tool]
    );
    setOpenMenu(null);
  };

  const commitFloatingText = () => {
    if (!floatingTextEdit) return;
    const target = items.find((it) => it.id === floatingTextEdit.itemId);
    if (!target) {
      setFloatingTextEdit(null);
      return;
    }
    const trimmed = floatingTextEdit.text.replace(/\s+$/g, '');
    const prevInk = target.ink || [];
    if (!trimmed) {
      // Remove existing box if emptied
      if (floatingTextEdit.strokeId) {
        commitNoteHistory(target.id, prevInk);
        updateItem({
          ...target,
          ink: prevInk.filter((s) => s.id !== floatingTextEdit.strokeId),
        });
        setSelectedStrokeId(null);
      }
      setFloatingTextEdit(null);
      return;
    }
    const lines = trimmed.split('\n');
    const longest = Math.max(8, ...lines.map((l) => l.length));
    const estW = Math.min(
      Math.max(160, Math.round(longest * floatingTextEdit.fontSize * 0.62 + 28)),
      Math.max(180, BOARD_W - floatingTextEdit.x - 16)
    );
    const estH = Math.max(
      48,
      Math.round(lines.length * floatingTextEdit.fontSize * 1.42 + 22)
    );
    commitNoteHistory(target.id, prevInk);
    if (floatingTextEdit.strokeId) {
      updateItem({
        ...target,
        ink: prevInk.map((s) =>
          s.id === floatingTextEdit.strokeId
            ? {
                ...s,
                color: floatingTextEdit.color,
                x: floatingTextEdit.x,
                y: floatingTextEdit.y,
                w: Math.max(floatingTextEdit.w, estW),
                h: Math.max(floatingTextEdit.h, estH),
                textBox: {
                  text: trimmed,
                  fontSize: floatingTextEdit.fontSize,
                  bold: floatingTextEdit.bold,
                },
              }
            : s
        ),
      });
      setSelectedStrokeId(floatingTextEdit.strokeId);
    } else {
      const id = uid();
      const boxStroke: InkStroke = {
        id,
        kind: 'stamp',
        color: floatingTextEdit.color,
        width: 1,
        points: [],
        x: Math.max(12, Math.min(BOARD_W - 180, Math.round(floatingTextEdit.x))),
        y: Math.max(12, Math.min(boardH - 60, Math.round(floatingTextEdit.y))),
        w: estW,
        h: estH,
        label: 'Text Box',
        textBox: {
          text: trimmed,
          fontSize: floatingTextEdit.fontSize,
          bold: floatingTextEdit.bold,
        },
      };
      updateItem({ ...target, ink: [...prevInk, boxStroke] });
      setSelectedStrokeId(id);
    }
    setFloatingTextEdit(null);
  };

  const toggleDesktopShare = async () => {
    if (desktopStream) {
      desktopStream.getTracks().forEach((tr) => tr.stop());
      setDesktopStream(null);
      notify('Returned to whiteboard.');
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setDesktopShareHelpOpen(true);
      return;
    }
    // Exit browser fullscreen first so the OS/browser screen-picker popup isn't hidden behind Present Mode
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
    if (fullscreen) {
      setFullscreen(false);
      setFsDockHidden(false);
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener('ended', () => {
          setDesktopStream(null);
        });
      }
      setDesktopStream(stream);
      notify('Desktop screen live — draw annotations right on top!');
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      if (inIframe || name === 'NotAllowedError' || name === 'SecurityError' || name === 'NotSupportedError') {
        setDesktopShareHelpOpen(true);
      } else {
        notify('Could not start Desktop Share. Open this app in its own Chrome/Edge tab.');
      }
    }
  };

  useEffect(() => {
    if (desktopVideoRef.current && desktopStream) {
      desktopVideoRef.current.srcObject = desktopStream;
    }
  }, [desktopStream]);

  const toggleFullscreen = () => {
    const next = !fullscreen;
    setFullscreen(next);
    if (!next) setFsDockHidden(false);
    try {
      if (next) document.documentElement.requestFullscreen?.().catch(() => {});
      else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } catch {
      // ignore
    }
  };

  const handleExport = async (
    format: 'pdf' | 'pptx' | 'png' | 'jpg' | 'svg',
    scope: 'current' | 'subject'
  ) => {
    const list = scope === 'subject' ? subjectItems : activeItem ? [activeItem] : [];
    if (!list.length) {
      notify('Nothing to export.');
      return;
    }
    notify(`Preparing ${format.toUpperCase()}…`);
    try {
      const name = (scope === 'subject' ? subject : activeItem?.title || 'page').replace(
        /[^a-zA-Z0-9_-]+/g,
        '_'
      );
      const count = await exportItems(
        format,
        list,
        pdfInk,
        name,
        settings.aspect,
        settings.brand,
        settings.showPageNumbers !== false
      );
      notify(
        count
          ? `Exported ${count} page${count > 1 ? 's' : ''} as ${format.toUpperCase()}.`
          : 'No printable pages.'
      );
    } catch {
      notify('Export failed. Try another page.');
    }
    setOpenMenu(null);
  };

  const handleBackupJson = () => {
    const serializable = items.filter((i) => i.type !== 'pdf').map((i) => ({ ...i }));
    const payload = { version: 2, exportedAt: new Date().toISOString(), items: serializable };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `master-whiteboard-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Backup JSON downloaded.');
  };

  const handleRestoreJson = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as { items?: LessonItem[] };
      if (!Array.isArray(data.items)) throw new Error('Invalid');
      for (const it of data.items) {
        if (it.id && it.subj && it.type) await saveItem(it);
      }
      const { items: refreshed } = await loadAllData();
      setItems(refreshed);
      notify(`Restored ${data.items.length} lessons.`);
    } catch {
      notify('Could not read backup file.');
    }
    if (backupInputRef.current) backupInputRef.current.value = '';
  };

  const stepPage = (delta: -1 | 1) => {
    if (!activeItem) return;
    const idx = subjectItems.findIndex((i) => i.id === activeItem.id);
    const next = subjectItems[idx + delta];
    if (next) {
      setActiveId(next.id);
      setSelectedStrokeId(null);
    }
  };

  const isPenActive = ['pen', 'soft', 'calligraphy', 'brush'].includes(mode);
  const showBrand =
    settings.brand.showOnPages && (settings.brand.name || settings.brand.logoUrl);

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f4f6f9] text-sm font-medium text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        Loading Master Whiteboard…
      </div>
    );
  }

  return (
    <div
      className="relative flex h-screen flex-col overflow-hidden bg-[#f4f6f9] text-slate-900 dark:bg-slate-950 dark:text-slate-100"
      onClick={() => openMenu && setOpenMenu(null)}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          if (!dragOver) setDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer?.files?.length) {
          handleUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-[#7c1627]/25 backdrop-blur-xs">
          <div className="rounded-2xl border-2 border-dashed border-[#7c1627] bg-white/95 px-8 py-6 text-center shadow-2xl dark:bg-slate-900/95">
            <div className="text-lg font-extrabold text-[#7c1627] dark:text-[#f1a7b3]">
              Drop Image, PDF, or PPTX Here
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Release to import directly onto Master Whiteboard
            </div>
          </div>
        </div>
      )}
      {/* Top Bar Contract: collapsible without Present Mode */}
      {!fullscreen && !topCollapsed && (
        <header className="no-print flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setViewMode((v) => (v === 'home' ? 'whiteboard' : 'home'))}
              className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition ${
                viewMode === 'home'
                  ? 'bg-[#7c1627] text-white'
                  : 'border border-slate-200 text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-200'
              }`}
              title="Note Studio Home Dashboard (Notebooks, PDF Library, Search)"
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Studio</span>
            </button>
            <span className="shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-[#7c1627] dark:text-[#f1a7b3]">
              {settings.brand.name || t.brand}
            </span>
          </div>

          <nav className="thin-scroll flex items-center gap-6 overflow-x-auto">
            {SUBJECTS.map((s) => {
              const active = s === subject;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSelectSubject(s)}
                  className={`shrink-0 whitespace-nowrap border-b-2 py-4 text-sm font-medium transition-colors ${
                    active
                      ? 'border-[#7c1627] text-[#7c1627] dark:border-[#e9909c] dark:text-[#f1a7b3]'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {SUBJECT_LABELS[settings.lang][s]}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Standalone Tutor Tracker Pill + Active Batch Switcher + Quick Add Student */}
            <div className="flex items-center overflow-hidden rounded-lg border border-emerald-300 bg-emerald-50/90 dark:border-emerald-800 dark:bg-emerald-950/50">
              <button
                type="button"
                onClick={() => openTutorTracker('students', false)}
                className="flex h-8 items-center gap-1 whitespace-nowrap px-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
                title="Open Tutor Tracker (Batches, Attendance, Fees, CSV, MCQ Share)"
              >
                <GraduationCap className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden lg:inline">Tutor Tracker</span>
              </button>
              {tutorBatches.length > 0 && (
                <select
                  value={activeBatchId}
                  onChange={(e) => handleSelectActiveBatch(e.target.value)}
                  className="block h-8 max-w-[110px] border-l border-emerald-200 bg-white/90 px-1.5 text-[11px] font-bold text-emerald-900 outline-none sm:max-w-[140px] dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-200"
                  title="Select which batch you are teaching right now"
                >
                  {tutorBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => openTutorTracker('students', true)}
                className="flex h-8 items-center border-l border-emerald-200 bg-emerald-600 px-2 text-[11px] font-bold text-white hover:bg-emerald-700 dark:border-emerald-800"
                title="Quick Add New Student"
              >
                <UserPlus className="h-3.5 w-3.5" />
              </button>
            </div>
            <SyncStatusPill
              syncState={syncState}
              userEmail={user?.email ?? null}
              signingIn={signingIn}
              onSignIn={() => void signInWithGoogle()}
              onRetry={() => void flushQueue()}
            />
            <button
              type="button"
              onClick={() => setLabPanel((p) => (p === 'google' ? null : 'google'))}
              className={`flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs font-semibold transition ${
                labPanel === 'google'
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 text-sky-700 hover:border-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:text-sky-300 dark:hover:bg-sky-950/40'
              }`}
              title="Search Google (Web Notes, Formulas & Diagrams — Offline Cached)"
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Google</span>
            </button>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 transition hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-200"
              title="Cloud Sync, Board Sharing & Live Collaboration"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Share</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
                updateSettings({ ...settings, theme: nextTheme });
                notify(nextTheme === 'dark' ? 'Dark theme enabled.' : 'Light theme enabled.');
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-amber-300 dark:hover:border-amber-400"
              title={settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle dark or light theme"
            >
              {settings.theme === 'dark' ? (
                <SunMedium className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setLabPanel((p) => (p === 'help' ? null : 'help'))}
              className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-200"
              title="Help & Auto Guided Tour"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">Help</span>
            </button>
            <button
              type="button"
              onClick={() => setOskOpen((v) => !v)}
              className={`flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs font-semibold transition ${
                oskOpen
                  ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                  : 'border-slate-200 text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-200'
              }`}
              title="On-Screen Keyboard (EN / বাংলা / Math)"
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPhoneRemoteOpen(true)}
              className={`flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs font-semibold transition ${
                phoneRemoteActive
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-slate-200 text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-200'
              }`}
              title="Connect Phone QR Remote & ICT Code Input"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
            <ScreenRecorderButton onNotify={notify} />
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-200"
              title="Backup & Restore Notes across PC / Phone"
            >
              <Database className="h-3.5 w-3.5" />
            </button>
            <PWAInstallButton onOpenBackup={() => setBackupOpen(true)} />
            <button
              type="button"
              onClick={() => setCalcOpen((v) => !v)}
              className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7c1627] px-2.5 text-xs font-semibold text-white transition hover:bg-[#61111e]"
              title={t.calculator}
            >
              <Calculator className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{t.calculator}</span>
            </button>
          </div>
        </header>
      )}

      {/* Hidden Background Image Input */}
      <input
        ref={bgImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleBgImageFile(e.target.files)}
      />

      {/* Main Split Workspace */}
      {viewMode === 'home' && !fullscreen ? (
        <NoteStudioHome
          items={items}
          activeSubject={subject}
          lang={settings.lang}
          brandName={settings.brand.name}
          notebookCovers={settings.notebookCovers}
          onChangeNotebookCover={(subj, css) =>
            updateSettings({
              ...settings,
              notebookCovers: { ...(settings.notebookCovers || {}), [subj]: css },
            })
          }
          onOpenItem={(it) => {
            setSubject(it.subj);
            setActiveId(it.id);
            setSelectedStrokeId(null);
            setViewMode('whiteboard');
          }}
          onOpenSubject={(subj) => {
            handleSelectSubject(subj);
          }}
          onCreateNote={(subj) => {
            const count = items.filter((i) => i.subj === subj && i.type === 'note').length + 1;
            const created: LessonItem = {
              id: uid(),
              subj,
              type: 'note',
              title: `Page ${count}`,
              tpl: settings.defaultTpl,
              bgColor: '#ffffff',
              bgKind: 'solid',
              darkInkBg: false,
              text: '',
              ink: [],
              updatedAt: Date.now(),
            };
            setItems((prev) => [...prev, created]);
            saveItem(created);
            setSubject(subj);
            setActiveId(created.id);
            setViewMode('whiteboard');
            notify(`Created ${created.title} in ${subj}`);
          }}
          onTriggerUpload={() => {
            setViewMode('whiteboard');
            setTimeout(() => fileInputRef.current?.click(), 50);
          }}
          onToggleBookmark={handleToggleBookmark}
          onCloseToWhiteboard={() => setViewMode('whiteboard')}
          onOpenTutorTracker={() => openTutorTracker('students', false)}
          onQuickAddStudent={() => openTutorTracker('students', true)}
          activeBatchName={activeBatchName}
        />
      ) : (
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pptx,image/*"
          multiple
          hidden
          onChange={(e) => handleUploadFiles(e.target.files)}
        />
        <input
          ref={backupInputRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => handleRestoreJson(e.target.files)}
        />
        {/* Left Sidebar (Full w-64 ↔ Mini Icon Rail w-14 ↔ Hidden) */}
        {!fullscreen && !sidebarOpen && (
          <button
            type="button"
            onClick={() => { setSidebarOpen(true); setSidebarMini(false); }}
            className="no-print flex w-5 shrink-0 items-center justify-center border-r border-slate-200 bg-slate-50 text-slate-500 transition hover:bg-[#fcf3f5] hover:text-[#7c1627] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            title="Show side navigation"
          >
            <PanelLeftOpen className="h-3.5 w-3.5" />
          </button>
        )}
        {!fullscreen && sidebarOpen && sidebarMini && (
          <aside className="no-print flex w-14 shrink-0 flex-col items-center gap-1.5 border-r border-slate-200 bg-white py-2 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSidebarMini(false)}
              className="flex h-8 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-300"
              title="Expand side panel"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="flex h-6 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              title="Hide side panel completely"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="my-0.5 h-px w-8 bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              onClick={handleCreateNote}
              className="flex h-9 w-9 items-center justify-center rounded-md bg-[#7c1627] text-white hover:bg-[#61111e]"
              title={t.newNote}
            >
              <FilePlus2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-8 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300"
              title="Upload PDF/PPTX/Image"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <div className="thin-scroll flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-1.5 pt-1">
              {visibleSidebarItems.map((it, idx) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => { setActiveId(it.id); setSelectedStrokeId(null); }}
                  title={it.title || `Page ${idx + 1}`}
                  className={`flex h-8 w-full shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold transition ${
                    it.id === activeId
                      ? 'bg-[#7c1627] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          </aside>
        )}
        {!fullscreen && sidebarOpen && !sidebarMini && (
          <aside className="no-print flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white sm:w-64 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-3 py-1.5 dark:border-slate-800">
              <span className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {SUBJECT_LABELS[settings.lang][subject]}
              </span>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setSidebarMini(true)}
                  className="flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-[#7c1627] dark:hover:bg-slate-800"
                  title="Shrink side panel to mini bar"
                >
                  <PanelLeftClose className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  title="Hide side panel completely"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="border-b border-slate-100 p-2.5 dark:border-slate-800">
              <div className="mb-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleCreateNote}
                  className="flex items-center justify-center gap-1.5 rounded-md bg-[#7c1627] px-2.5 py-2 text-xs font-medium text-white hover:bg-[#61111e]"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span className="truncate">{t.newNote}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span className="truncate">PDF/PPTX/Img</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowYtRow((v) => !v)}
                  className="flex items-center justify-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
                >
                  <Video className="h-3.5 w-3.5" />
                  <span className="truncate">{t.addYouTube}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCreateMindMap}
                  className="flex items-center justify-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
                >
                  <Network className="h-3.5 w-3.5" />
                  <span className="truncate">{t.newMindMap}</span>
                </button>
              </div>

              {showYtRow && (
                <div className="mt-2 flex gap-1">
                  <input
                    type="text"
                    value={ytInput}
                    onChange={(e) => setYtInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddYouTube()}
                    placeholder={t.ytPlaceholder}
                    className="min-w-0 flex-1 rounded-md border border-slate-200 px-2 py-1 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={handleAddYouTube}
                    className="rounded-md bg-[#7c1627] px-2.5 py-1 text-xs font-medium text-white"
                  >
                    {t.add}
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {SUBJECT_LABELS[settings.lang][subject]} ·{' '}
                <span className="tabular-nums">
                  {subjectItems.length} {subjectItems.length === 1 ? t.page : t.pages}
                </span>
              </span>
              <span className="text-[11px]">{t.saved}</span>
            </div>

            <div className="flex items-center gap-1 px-2 pb-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={sidebarQuery}
                  onChange={(e) => setSidebarQuery(e.target.value)}
                  placeholder="Filter pages..."
                  className="h-7 w-full rounded-md border border-slate-200 bg-slate-50 pl-6 pr-2 text-[11px] text-slate-700 outline-none focus:border-[#7c1627] focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
              </div>
              <button
                type="button"
                onClick={() => setSidebarOnlyBookmarked((v) => !v)}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition ${
                  sidebarOnlyBookmarked
                    ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]'
                    : 'border-slate-200 text-slate-400 hover:text-slate-700 dark:border-slate-700 dark:hover:text-slate-200'
                }`}
                title="Show bookmarked pages only"
              >
                <Bookmark
                  className="h-3.5 w-3.5"
                  fill={sidebarOnlyBookmarked ? 'currentColor' : 'none'}
                />
              </button>
            </div>

            <div className="thin-scroll flex-1 overflow-y-auto px-2 pb-2">
              {visibleSidebarItems.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs text-slate-400">
                  {sidebarQuery || sidebarOnlyBookmarked ? 'No matching pages.' : t.emptyList}
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {visibleSidebarItems.map((it, idx) => {
                    const isActive = it.id === activeId;
                    const Icon =
                      it.type === 'pdf'
                        ? FileText
                        : it.type === 'pptx'
                        ? Presentation
                        : it.type === 'img'
                        ? ImageIcon
                        : it.type === 'yt'
                        ? Video
                        : it.type === 'mindmap'
                        ? Network
                        : Layers;
                    return (
                      <li
                        key={it.id}
                        className={`group flex items-center gap-1 rounded-md px-2 py-1.5 transition ${
                          isActive
                            ? 'bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveId(it.id);
                            setSelectedStrokeId(null);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium"
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0 opacity-75" />
                          <span className="truncate">{it.title || 'Untitled'}</span>
                          {it.bookmarked && (
                            <Bookmark
                              className="h-2.5 w-2.5 shrink-0 text-[#7c1627] dark:text-[#f1a7b3]"
                              fill="currentColor"
                            />
                          )}
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                          {!sidebarQuery && !sidebarOnlyBookmarked && idx > 0 && (
                            <button
                              type="button"
                              onClick={() => handleMoveItem(it.id, -1)}
                              className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700"
                              title="Move up"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                          )}
                          {!sidebarQuery && !sidebarOnlyBookmarked && idx < subjectItems.length - 1 && (
                            <button
                              type="button"
                              onClick={() => handleMoveItem(it.id, 1)}
                              className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700"
                              title="Move down"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDuplicateItem(it)}
                            className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700"
                            title={t.duplicate}
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirmDeleteId === it.id) {
                                handleDeleteItem(it.id);
                              } else {
                                setConfirmDeleteId(it.id);
                                setTimeout(
                                  () => setConfirmDeleteId((c) => (c === it.id ? null : c)),
                                  3000
                                );
                              }
                            }}
                            className="rounded px-1 py-0.5 text-[10px] hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-950"
                            title="Delete"
                          >
                            {confirmDeleteId === it.id ? (
                              t.deleteConfirm
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-1.5 border-t border-slate-200 p-2.5 text-xs dark:border-slate-800">
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => handleExport('pdf', 'subject')}
                  className="flex items-center justify-center gap-0.5 rounded border border-slate-200 py-1.5 font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
                  title="Export all pages as PDF"
                >
                  <Download className="h-3 w-3 shrink-0" />
                  <span className="truncate">PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('pptx', 'subject')}
                  className="flex items-center justify-center gap-0.5 rounded border border-slate-200 py-1.5 font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
                  title="Export all pages as PPTX"
                >
                  <Download className="h-3 w-3 shrink-0" />
                  <span className="truncate">PPTX</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('png', 'subject')}
                  className="flex items-center justify-center gap-0.5 rounded border border-slate-200 py-1.5 font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
                  title="Export pages as PNG Images"
                >
                  <Download className="h-3 w-3 shrink-0" />
                  <span className="truncate">IMG</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={handleBackupJson}
                  className="rounded px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  {t.backup}
                </button>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="rounded px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  {t.restore}
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="ml-auto flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Settings className="h-3.5 w-3.5" />
                  {t.settings}
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* Main Stage */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {!activeItem ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.emptyView}</p>
              <button
                type="button"
                onClick={handleCreateNote}
                className="flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
              >
                <Plus className="h-4 w-4" />
                {t.newNote}
              </button>
            </div>
          ) : (
            <>
              {/* Title & Quick Power Actions */}
              {!fullscreen && (
                <div className="no-print border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!sidebarOpen) {
                          setSidebarOpen(true);
                          setSidebarMini(false);
                        } else if (!sidebarMini) {
                          setSidebarMini(true);
                        } else {
                          setSidebarOpen(false);
                        }
                      }}
                      className="flex h-8 shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      title={
                        !sidebarOpen
                          ? 'Show side panel'
                          : !sidebarMini
                            ? 'Shrink side panel to mini rail'
                            : 'Hide side panel completely'
                      }
                    >
                      {sidebarOpen && !sidebarMini ? (
                        <PanelLeftClose className="h-4 w-4" />
                      ) : (
                        <PanelLeftOpen className="h-4 w-4" />
                      )}
                      <span className="hidden md:inline">
                        {!sidebarOpen ? 'Sidebar' : !sidebarMini ? 'Mini' : 'Hide'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTopCollapsed((v) => !v)}
                      className={`flex h-8 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition ${
                        topCollapsed
                          ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                      title={topCollapsed ? 'Expand top bar & full toolbar' : 'Shrink top bar & toolbar for more writing space'}
                    >
                      {topCollapsed ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronUp className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden sm:inline">{topCollapsed ? 'Expand' : 'Compact'}</span>
                    </button>
                    <input
                      type="text"
                      value={activeItem.title}
                      onChange={(e) => updateItem({ ...activeItem, title: e.target.value })}
                      placeholder={t.renamePlaceholder}
                      className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-base font-semibold text-slate-900 outline-none hover:border-slate-200 focus:border-[#7c1627] focus:bg-slate-50 dark:text-white dark:hover:border-slate-700 dark:focus:bg-slate-950"
                    />
                    <div className="hidden items-center gap-1 lg:flex">
                      <select
                        value={activeItem.subj}
                        onChange={(e) => handleMoveToSubject(e.target.value as Subject)}
                        className="h-8 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 outline-none hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        title="Move page to another notebook"
                      >
                        {SUBJECTS.map((s) => (
                          <option key={s} value={s}>
                            {SUBJECT_LABELS[settings.lang][s]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(activeItem)}
                        className={`flex h-8 w-8 items-center justify-center rounded-md border transition ${
                          activeItem.bookmarked
                            ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]'
                            : 'border-slate-200 text-slate-500 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300'
                        }`}
                        title={activeItem.bookmarked ? 'Remove bookmark' : 'Bookmark page'}
                      >
                        <Bookmark
                          className="h-3.5 w-3.5"
                          fill={activeItem.bookmarked ? 'currentColor' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowTagEditor((v) => !v)}
                        className={`flex h-8 w-8 items-center justify-center rounded-md border transition ${
                          showTagEditor || activeItem.tags?.length
                            ? 'border-[#7c1627]/50 bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1a7b3]'
                            : 'border-slate-200 text-slate-500 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300'
                        }`}
                        title="Add or edit tags"
                      >
                        <Tag className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenHistory('history')}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-300"
                        title="Version History & Shortcuts"
                      >
                        <History className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAiTab('check');
                          setAiOpen(true);
                        }}
                        className="flex h-8 items-center gap-1.5 rounded-md border border-[#7c1627]/40 bg-[#fcf3f5] px-2.5 text-xs font-semibold text-[#7c1627] hover:bg-[#f8e4e8] dark:border-[#e9909c]/40 dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                        title="AI Studio: Mistake Check, Translate EN/BN & Question→Diagram"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>AI Studio</span>
                      </button>
                      <button
                        type="button"
                        onClick={toggleDesktopShare}
                        className={`flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium ${
                          desktopStream
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-slate-200 text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200'
                        }`}
                        title="Show & annotate desktop screen"
                      >
                        <Monitor className="h-3.5 w-3.5" />
                        <span className="hidden md:inline">{desktopStream ? 'Back to Board' : 'Desktop'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateNote}
                        className="flex h-8 items-center gap-1 rounded-md bg-[#7c1627] px-2.5 text-xs font-semibold text-white hover:bg-[#61111e]"
                        title="Add new page"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Page</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => stepPage(-1)}
                        disabled={subjectItems.findIndex((i) => i.id === activeItem.id) <= 0}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepPage(1)}
                        disabled={
                          subjectItems.findIndex((i) => i.id === activeItem.id) >=
                          subjectItems.length - 1
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={toggleFullscreen}
                        className="flex h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-200"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{t.fullscreen}</span>
                      </button>
                    </div>
                  </div>

                  {(showTagEditor || (activeItem.tags && activeItem.tags.length > 0)) && (
                    <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
                      <Tag className="h-3 w-3 text-slate-400" />
                      {(activeItem.tags || []).map((tg) => (
                        <button
                          key={tg}
                          type="button"
                          onClick={() => handleRemoveTag(tg)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700 hover:border-red-300 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          title="Click to remove tag"
                        >
                          <span>{tg}</span>
                          <X className="h-2.5 w-2.5" />
                        </button>
                      ))}
                      {showTagEditor && (
                        <form
                          className="inline-flex items-center gap-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleAddTag(tagInput);
                          }}
                        >
                          <input
                            type="text"
                            value={tagInput}
                            onChange={(e) => setTagInput(e.target.value)}
                            placeholder="Add tag (e.g. Chapter-1)"
                            className="h-6 w-36 rounded border border-slate-200 bg-white px-2 text-[11px] outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                          />
                          <button
                            type="submit"
                            className="h-6 rounded bg-[#7c1627] px-2 text-[11px] font-medium text-white hover:bg-[#61111e]"
                          >
                            Add
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Drawing & Classroom Tool Controls (auto-hidden when Compact/Minimized) */}
                  {!topCollapsed && activeItem.type !== 'yt' && activeItem.type !== 'mindmap' && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <ToolBtn
                        active={mode === 'type'}
                        onClick={() => setMode('type')}
                        icon={<Type className="h-3.5 w-3.5" />}
                        label={activeItem.type === 'note' ? t.type : t.scroll}
                      />
                      <ToolBtn
                        active={mode === 'select'}
                        onClick={() => setMode('select')}
                        icon={<MousePointer2 className="h-3.5 w-3.5" />}
                        label={t.select}
                      />
                      <ToolBtn
                        active={mode === 'lasso'}
                        onClick={() => {
                          setSelectedStrokeId(null);
                          setMode('lasso');
                        }}
                        icon={<Lasso className="h-3.5 w-3.5" />}
                        label="Lasso"
                      />
                      <ToolBtn
                        active={mode === 'pan'}
                        onClick={() => setMode('pan')}
                        icon={<Hand className="h-3.5 w-3.5" />}
                        label="Pan"
                      />
                      {activeItem.type === 'note' && (
                        <>
                          <ToolBtn
                            active={ocrOpen}
                            onClick={() => handleRunOcr()}
                            icon={<ScanText className="h-3.5 w-3.5" />}
                            label="OCR"
                          />
                          <ToolBtn
                            active={mathSolverOpen}
                            onClick={() => setMathSolverOpen(true)}
                            icon={<Sigma className="h-3.5 w-3.5" />}
                            label="Solve"
                          />
                          <ToolBtn
                            active={summaryQuizOpen}
                            onClick={() => setSummaryQuizOpen(true)}
                            icon={<BookOpen className="h-3.5 w-3.5" />}
                            label="Quiz"
                          />
                          <ToolBtn
                            active={showAudioBar || Boolean(activeItem.audioUrl)}
                            onClick={() => setShowAudioBar((v) => !v)}
                            icon={<Mic className="h-3.5 w-3.5" />}
                            label="Memo"
                          />
                          <ToolBtn
                            active={liveBoardOpen}
                            onClick={() => setLiveBoardOpen(true)}
                            icon={<Radio className="h-3.5 w-3.5" />}
                            label="Live"
                          />
                        </>
                      )}

                      {/* Pen Styles */}
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <div className="flex">
                          <button
                            type="button"
                            onClick={() => setMode(isPenActive ? mode : 'pen')}
                            className={`flex h-8 items-center gap-1.5 rounded-l-md border px-2.5 font-medium transition ${
                              isPenActive
                                ? 'border-[#7c1627] bg-[#7c1627] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {mode === 'brush' ? (
                              <Brush className="h-3.5 w-3.5" />
                            ) : (
                              <PenTool className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {mode === 'soft'
                                ? t.softPen
                                : mode === 'calligraphy'
                                ? t.calligraphy
                                : mode === 'brush'
                                ? t.brush
                                : t.pen}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenMenu((m) => (m === 'pen' ? null : 'pen'))}
                            className={`flex h-8 items-center rounded-r-md border border-l-0 px-1.5 ${
                              isPenActive
                                ? 'border-[#7c1627] bg-[#61111e] text-white'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </div>
                        {openMenu === 'pen' && (
                          <div className="absolute left-0 top-9 z-40 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                            {(
                              [
                                ['pen', t.pen],
                                ['soft', t.softPen],
                                ['calligraphy', t.calligraphy],
                                ['brush', t.brush],
                              ] as Array<[ToolMode, string]>
                            ).map(([id, label]) => (
                              <LabItem
                                key={id}
                                label={label}
                                active={mode === id}
                                onClick={() => {
                                  setMode(id);
                                  setOpenMenu(null);
                                }}
                              />
                            ))}
                            <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Writing Mode
                              </div>
                              <div className="grid grid-cols-2 gap-1 px-1 pb-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateSettings({ ...settings, autoShape: false });
                                    setOpenMenu(null);
                                  }}
                                  className={`rounded px-1.5 py-1 text-[10px] font-bold ${
                                    !settings.autoShape
                                      ? 'bg-[#7c1627] text-white'
                                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  Normal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateSettings({ ...settings, autoShape: true });
                                    setOpenMenu(null);
                                  }}
                                  className={`rounded px-1.5 py-1 text-[10px] font-bold ${
                                    settings.autoShape
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  Smart Shape
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  toggleCircleGame();
                                  setOpenMenu(null);
                                }}
                                className={`mt-1 w-full rounded px-1.5 py-1 text-[10px] font-bold transition ${
                                  circleGameActive
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                ◯% Circle Game: {circleGameActive ? 'ON' : 'OFF'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <ToolBtn
                        active={mode === 'highlighter'}
                        onClick={() => setMode('highlighter')}
                        icon={<Highlighter className="h-3.5 w-3.5" />}
                        label="HL"
                      />
                      <ToolBtn
                        active={mode === 'glow'}
                        onClick={() => setMode('glow')}
                        icon={<SunMedium className="h-3.5 w-3.5" />}
                        label="Glow"
                      />

                      {/* Clean Star & Stamp Menu */}
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <div className="flex">
                          <button
                            type="button"
                            onClick={() => {
                              setStampPreset('star');
                              setMode('stamp');
                            }}
                            className={`flex h-8 items-center gap-1 rounded-l-md border px-2 font-medium transition ${
                              mode === 'stamp'
                                ? 'border-[#7c1627] bg-[#7c1627] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                            title="Tap board to place a clean Star"
                          >
                            <Star className={`h-3.5 w-3.5 ${mode === 'stamp' ? 'fill-amber-300 text-amber-300' : 'text-amber-500'}`} />
                            <span>Star</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenMenu((m) => (m === 'stamp' ? null : 'stamp'))}
                            className={`flex h-8 items-center rounded-r-md border border-l-0 px-1.5 ${
                              mode === 'stamp'
                                ? 'border-[#7c1627] bg-[#61111e] text-white'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </div>
                        {openMenu === 'stamp' && (
                          <div className="absolute left-0 top-9 z-40 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                            {STAMP_OPTIONS.map((opt) => (
                              <LabItem
                                key={opt.id}
                                label={opt.label}
                                active={stampPreset === opt.id && mode === 'stamp'}
                                onClick={() => {
                                  setStampPreset(opt.id);
                                  setMode('stamp');
                                  setOpenMenu(null);
                                  notify(`Click anywhere on the board to place "${opt.label}".`);
                                }}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Shapes */}
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <div className="flex">
                          <button
                            type="button"
                            onClick={() => setMode('shape')}
                            className={`flex h-8 items-center gap-1 rounded-l-md border px-2 font-medium ${
                              mode === 'shape'
                                ? 'border-[#7c1627] bg-[#7c1627] text-white'
                                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <Shapes className="h-3.5 w-3.5" />
                            <span>{SHAPE_OPTIONS.find((s) => s.id === shape)?.label}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenMenu((m) => (m === 'shape' ? null : 'shape'))}
                            className={`flex h-8 items-center rounded-r-md border border-l-0 px-1.5 ${
                              mode === 'shape'
                                ? 'border-[#7c1627] bg-[#61111e] text-white'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </div>
                        {openMenu === 'shape' && (
                          <div className="absolute left-0 top-9 z-40 w-48 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                            {SHAPE_OPTIONS.map((opt) => (
                              <LabItem
                                key={opt.id}
                                label={opt.label}
                                active={shape === opt.id}
                                onClick={() => {
                                  setShape(opt.id);
                                  setMode('shape');
                                  setOpenMenu(null);
                                }}
                              />
                            ))}
                            <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                              <div className="flex flex-wrap items-center gap-1 px-1">
                                <button
                                  type="button"
                                  onClick={() => setFillColor('transparent')}
                                  className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] dark:border-slate-700"
                                >
                                  No Fill
                                </button>
                                {['#f8e4e8', '#dbeafe', '#dcfce7', '#fef3c7'].map((fc) => (
                                  <button
                                    key={fc}
                                    type="button"
                                    onClick={() => setFillColor(fc)}
                                    className={`h-4 w-4 rounded-full border ${
                                      fillColor === fc ? 'border-slate-900' : 'border-slate-300'
                                    }`}
                                    style={{ backgroundColor: fc }}
                                  />
                                ))}
                              </div>
                              <div className="mt-1.5 space-y-1 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFigure3dOpen(true);
                                    setOpenMenu(null);
                                  }}
                                  className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[#7c1627] px-2 py-1.5 text-[11px] font-bold text-white hover:bg-[#61111e]"
                                >
                                  <Box className="h-3.5 w-3.5" />
                                  2D → 3D Converter
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCleanDiagram()}
                                  className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#7c1627]/35 bg-[#fcf3f5] px-2 py-1.5 text-[11px] font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                                >
                                  <Wand2 className="h-3.5 w-3.5" />
                                  Auto-Clean Hand Shapes
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Eraser Menu (Stroke, Area Box, Clear Full Screen) */}
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <div className="flex">
                          <button
                            type="button"
                            onClick={() => setMode('eraser')}
                            className={`flex h-8 items-center gap-1 rounded-l-md border px-2 font-medium ${
                              mode === 'eraser'
                                ? 'border-[#7c1627] bg-[#7c1627] text-white'
                                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <Eraser className="h-3.5 w-3.5" />
                            <span>
                              {eraserMode === 'area'
                                ? 'Area'
                                : eraserMode === 'pixel'
                                ? 'Pixel'
                                : t.eraser}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenMenu((m) => (m === 'eraser' ? null : 'eraser'))}
                            className={`flex h-8 items-center rounded-r-md border border-l-0 px-1.5 ${
                              mode === 'eraser'
                                ? 'border-[#7c1627] bg-[#61111e] text-white'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </div>
                        {openMenu === 'eraser' && (
                          <div className="absolute left-0 top-9 z-40 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                            <LabItem
                              label="Stroke Eraser"
                              active={mode === 'eraser' && eraserMode === 'stroke'}
                              onClick={() => {
                                setEraserMode('stroke');
                                setMode('eraser');
                                setOpenMenu(null);
                              }}
                            />
                            <LabItem
                              label="Pixel / Partial Eraser"
                              active={mode === 'eraser' && eraserMode === 'pixel'}
                              onClick={() => {
                                setEraserMode('pixel');
                                setMode('eraser');
                                setOpenMenu(null);
                              }}
                            />
                            <LabItem
                              label="Select Area Eraser"
                              active={mode === 'eraser' && eraserMode === 'area'}
                              onClick={() => {
                                setEraserMode('area');
                                setMode('eraser');
                                setOpenMenu(null);
                              }}
                            />
                            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                            <button
                              type="button"
                              onClick={handleClearActiveInk}
                              className="flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                            >
                              <Eraser className="h-3.5 w-3.5" />
                              Clear Ink Only
                            </button>
                            <button
                              type="button"
                              onClick={handleClearTextOnly}
                              className="flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-left text-xs font-medium text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/40"
                            >
                              <Type className="h-3.5 w-3.5" />
                              Clear Text Only
                            </button>
                            <button
                              type="button"
                              onClick={handleClearShapesOnly}
                              className="flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-left text-xs font-medium text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950/40"
                            >
                              <Shapes className="h-3.5 w-3.5" />
                              Clear Shapes Only
                            </button>
                            <button
                              type="button"
                              onClick={handleClearAllOnPage}
                              className="mt-0.5 flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-left text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                              title="One-click clear ink, shapes, stamps & text (auto-saved to Version History)"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Clear Whole Page (All)
                            </button>
                          </div>
                        )}
                      </div>

                      <ToolBtn
                        active={mode === 'laser'}
                        onClick={() => setMode('laser')}
                        icon={
                          <CircleDot
                            className={`h-3.5 w-3.5 ${
                              mode === 'laser' ? 'text-white' : 'text-red-600'
                            }`}
                          />
                        }
                        label={t.laser}
                      />

                      <span className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-700" />

                      {/* Ink Color Swatches + Saved Custom Colors + Picker */}
                      <div className="flex flex-wrap items-center gap-1">
                        {[...PALETTE.slice(0, 7), ...(settings.customColors || [])].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setColor(c)}
                            className={`h-5 w-5 rounded-full border-2 transition ${
                              color === c
                                ? 'scale-110 border-[#7c1627] dark:border-[#f1a7b3]'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                        <input
                          type="color"
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                          className="h-6 w-6 cursor-pointer rounded border border-slate-200 bg-transparent p-0"
                          title="Pick any custom pen color"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveCustomColor(color)}
                          className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 text-slate-600 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:text-slate-300"
                          title="Save current custom color to palette"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <select
                        value={strokeSize}
                        onChange={(e) => setStrokeSize(Number(e.target.value))}
                        className="h-8 rounded-md border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value={2}>{t.thin}</option>
                        <option value={3.5}>{t.medium}</option>
                        <option value={6}>{t.thick}</option>
                        <option value={10}>{t.heavy}</option>
                      </select>

                      <button
                        type="button"
                        disabled={!undoStack.length}
                        onClick={handleUndo}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:hover:bg-slate-800"
                        title={t.undo}
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!redoStack.length}
                        onClick={handleRedo}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:hover:bg-slate-800"
                        title={t.redo}
                      >
                        <Redo2 className="h-3.5 w-3.5" />
                      </button>

                      {/* Background Solid / Gradient Picker */}
                      {activeItem.type === 'note' && (
                        <>
                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setOpenMenu((m) => (m === 'bg' ? null : 'bg'))}
                              className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 font-medium hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800"
                              title="Screen color & gradient"
                            >
                              <Palette className="h-3.5 w-3.5" />
                              <span>BG</span>
                            </button>
                            {openMenu === 'bg' && (
                              <div className="absolute left-0 top-9 z-40 w-64 rounded-lg border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                                <p className="mb-1.5 text-[10px] font-semibold text-slate-500">
                                  Solid Colors
                                </p>
                                <div className="mb-2.5 grid grid-cols-3 gap-1.5">
                                  {SOLID_BACKGROUNDS.map((bg) => (
                                    <button
                                      key={bg.id}
                                      type="button"
                                      onClick={() =>
                                        applyPageBackground(bg.value, bg.kind, bg.dark)
                                      }
                                      className="flex flex-col items-center gap-0.5 rounded border border-slate-200 p-1 hover:border-[#7c1627] dark:border-slate-700"
                                    >
                                      <span
                                        className="block h-5 w-full rounded-sm border border-slate-300/60"
                                        style={{ background: bg.preview }}
                                      />
                                      <span className="text-[9px]">{bg.label}</span>
                                    </button>
                                  ))}
                                </div>
                                <p className="mb-1.5 text-[10px] font-semibold text-slate-500">
                                  Gradients
                                </p>
                                <div className="mb-2 grid grid-cols-3 gap-1.5">
                                  {GRADIENT_BACKGROUNDS.map((bg) => (
                                    <button
                                      key={bg.id}
                                      type="button"
                                      onClick={() =>
                                        applyPageBackground(bg.value, bg.kind, bg.dark)
                                      }
                                      className="flex flex-col items-center gap-0.5 rounded border border-slate-200 p-1 hover:border-[#7c1627] dark:border-slate-700"
                                    >
                                      <span
                                        className="block h-5 w-full rounded-sm border border-slate-300/60"
                                        style={{ background: bg.preview }}
                                      />
                                      <span className="text-[9px]">{bg.label}</span>
                                    </button>
                                  ))}
                                </div>
                                <label className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
                                  <span>Custom Solid</span>
                                  <input
                                    type="color"
                                    defaultValue="#ffffff"
                                    onChange={(e) =>
                                      applyPageBackground(e.target.value, 'solid', false)
                                    }
                                    className="h-6 w-8 cursor-pointer rounded border border-slate-200 p-0"
                                  />
                                </label>
                                <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenu(null);
                                      bgImageInputRef.current?.click();
                                    }}
                                    className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-[#7c1627]/50 bg-[#fcf3f5] py-1.5 text-[11px] font-semibold text-[#7c1627] hover:bg-[#f8e4e8] dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                                  >
                                    <ImageIcon className="h-3.5 w-3.5" />
                                    Upload Background Image
                                  </button>
                                  {activeItem.bgImage && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateItem({ ...activeItem, bgImage: undefined, bgKind: 'solid' })
                                      }
                                      className="w-full rounded py-1 text-[10px] font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                    >
                                      Remove Background Image
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          <select
                            value={activeItem.tpl || 'grid'}
                            onChange={(e) =>
                              updateItem({ ...activeItem, tpl: e.target.value as PaperTemplate })
                            }
                            className="h-8 rounded-md border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          >
                            {Object.entries(PAPER_LABELS).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setShowSymbols((v) => !v)}
                            className={`h-8 rounded-md border px-2 text-xs font-medium ${
                              showSymbols
                                ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                                : 'border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800'
                            }`}
                          >
                            Ω
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (!activeItem.ink?.length) return;
                              commitNoteHistory(activeItem.id, activeItem.ink);
                              updateItem({ ...activeItem, ink: [] });
                              setSelectedStrokeId(null);
                            }}
                            className="h-8 rounded-md border border-slate-200 px-2 text-xs hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            {t.clearInk}
                          </button>
                        </>
                      )}

                      <span className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-700" />

                      {/* Direct High-Demand Classroom Buttons */}
                      <ToolBtn
                        active={labPanel === 'graph'}
                        onClick={handleAutoGraph}
                        icon={<LineChart className="h-3.5 w-3.5" />}
                        label="Graph"
                      />
                      <ToolBtn
                        active={circleGameActive}
                        onClick={toggleCircleGame}
                        icon={<CircleDot className="h-3.5 w-3.5" />}
                        label="Circle %"
                      />
                      {hasGraphOnPage && (
                        <button
                          type="button"
                          onClick={handleRemoveGraphs}
                          className="flex h-8 items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                          title="Remove Graph Axes & Plotted Curves"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Del Graph</span>
                        </button>
                      )}
                      <ToolBtn
                        active={labPanel === 'formulas'}
                        onClick={() =>
                          setLabPanel((p) => (p === 'formulas' ? null : 'formulas'))
                        }
                        icon={<BookOpen className="h-3.5 w-3.5" />}
                        label="Formulas"
                      />
                      <ToolBtn
                        active={labPanel === 'periodic'}
                        onClick={() =>
                          setLabPanel((p) => (p === 'periodic' ? null : 'periodic'))
                        }
                        icon={<FlaskConical className="h-3.5 w-3.5" />}
                        label="Periodic"
                      />
                      <ToolBtn
                        active={labPanel === 'code'}
                        onClick={() => setLabPanel((p) => (p === 'code' ? null : 'code'))}
                        icon={<Code2 className="h-3.5 w-3.5" />}
                        label="ICT"
                      />
                      <ToolBtn
                        active={labPanel === 'imgsearch'}
                        onClick={() => setLabPanel((p) => (p === 'imgsearch' ? null : 'imgsearch'))}
                        icon={<Search className="h-3.5 w-3.5" />}
                        label="Images"
                      />
                      <ToolBtn
                        active={labPanel === 'table'}
                        onClick={() => setLabPanel((p) => (p === 'table' ? null : 'table'))}
                        icon={<Table2 className="h-3.5 w-3.5" />}
                        label="Table"
                      />
                      <ToolBtn
                        active={labPanel === 'mcq'}
                        onClick={() => setLabPanel((p) => (p === 'mcq' ? null : 'mcq'))}
                        icon={<ListChecks className="h-3.5 w-3.5" />}
                        label="MCQ"
                      />
                      <ToolBtn
                        active={labPanel === 'emoji'}
                        onClick={() => setLabPanel((p) => (p === 'emoji' ? null : 'emoji'))}
                        icon={<Smile className="h-3.5 w-3.5" />}
                        label="Emoji"
                      />
                      <ToolBtn
                        active={floatingTools.includes('timer')}
                        onClick={() => toggleFloatingTool('timer')}
                        icon={<Clock className="h-3.5 w-3.5" />}
                        label="Clock"
                      />
                      <ToolBtn
                        active={labPanel === 'voice'}
                        onClick={() => setLabPanel((p) => (p === 'voice' ? null : 'voice'))}
                        icon={<Mic className="h-3.5 w-3.5" />}
                        label="Voice"
                      />
                      <div className="flex items-center overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800" title="Split Screen: 1, 2, or 3 screens together">
                        <span className="flex items-center gap-1 px-1.5 text-[10px] font-bold text-slate-500">
                          <Columns2 className="h-3.5 w-3.5" />
                        </span>
                        {([1, 2, 3] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setSplitCount(cnt)}
                            className={`h-8 px-2 text-xs font-bold transition ${
                              splitCount === cnt
                                ? 'bg-[#7c1627] text-white'
                                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                      <ToolBtn
                        active={labPanel === 'flowchart'}
                        onClick={() => setLabPanel((p) => (p === 'flowchart' ? null : 'flowchart'))}
                        icon={<GitBranch className="h-3.5 w-3.5" />}
                        label="Flow"
                      />
                      <ToolBtn
                        active={labPanel === 'sticky'}
                        onClick={() => setLabPanel((p) => (p === 'sticky' ? null : 'sticky'))}
                        icon={<StickyNote className="h-3.5 w-3.5" />}
                        label="Sticky"
                      />
                      <ToolBtn
                        active={labPanel === 'students'}
                        onClick={() => setLabPanel((p) => (p === 'students' ? null : 'students'))}
                        icon={<Users className="h-3.5 w-3.5" />}
                        label="Class"
                      />

                      {/* Geometry Instruments Dropdown */}
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setOpenMenu((m) => (m === 'tools' ? null : 'tools'))}
                          className={`flex h-8 items-center gap-1 rounded-md border px-2 font-medium ${
                            floatingTools.length
                              ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                              : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
                          }`}
                        >
                          <Ruler className="h-3.5 w-3.5" />
                          <span>{t.instruments}</span>
                        </button>
                        {openMenu === 'tools' && (
                          <div className="absolute left-0 top-9 z-40 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                            {(
                              [
                                ['ruler', t.ruler],
                                ['protractor', t.protractor],
                                ['set30', t.set30],
                                ['set45', t.set45],
                                ['compass', t.compass],
                                ['spotlight', t.spotlight],
                                ['cover', t.cover],
                                ['timer', t.timer],
                                ['magnifier', t.magnifier],
                              ] as Array<[FloatingTool, string]>
                            ).map(([id, label]) => (
                              <LabItem
                                key={id}
                                label={floatingTools.includes(id) ? `${label} (On)` : label}
                                active={floatingTools.includes(id)}
                                onClick={() => toggleFloatingTool(id)}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* More Subject Labs Dropdown */}
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setOpenMenu((m) => (m === 'labs' ? null : 'labs'))}
                          className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 font-medium hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800"
                        >
                          <span>Labs</span>
                          <ChevronDown className="h-3 w-3" />
                        </button>
                        {openMenu === 'labs' && (
                          <div className="absolute right-0 top-9 z-40 w-52 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                            <LabItem label={t.graphPlotter} onClick={() => { setLabPanel('graph'); setOpenMenu(null); }} />
                            <LabItem label={t.geom3d} onClick={() => { setLabPanel('geom3d'); setOpenMenu(null); }} />
                            <LabItem label={t.forceVectors} onClick={() => { setLabPanel('vectors'); setOpenMenu(null); }} />
                            <LabItem label={t.circuitLab} onClick={() => { setLabPanel('circuit'); setOpenMenu(null); }} />
                            <LabItem label={t.opticsLab} onClick={() => { setLabPanel('optics'); setOpenMenu(null); }} />
                            <LabItem label={t.labGlassware} onClick={() => { setLabPanel('lab'); setOpenMenu(null); }} />
                            <LabItem label={t.chemEquations} onClick={() => { setLabPanel('equations'); setOpenMenu(null); }} />
                            <LabItem label={t.englishTemplates} onClick={() => { setLabPanel('english'); setOpenMenu(null); }} />
                            <LabItem label={t.ictDiagrams} onClick={() => { setLabPanel('ict'); setOpenMenu(null); }} />
                          </div>
                        )}
                      </div>

                      {/* Right Zoom & Export */}
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
                          className="flex h-8 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700"
                        >
                          <ZoomOut className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleResetView}
                          className="tabular-nums h-8 rounded border border-slate-200 px-1.5 font-mono text-[11px] dark:border-slate-700"
                          title="Reset Zoom & Pan"
                        >
                          {Math.round(zoom * 100)}%
                        </button>
                        <button
                          type="button"
                          onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.15).toFixed(2)))}
                          className="flex h-8 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleResetView}
                          className={`flex h-8 w-7 items-center justify-center rounded border ${
                            panOffset.x !== 0 || panOffset.y !== 0 || zoom !== 1
                              ? 'border-[#7c1627] text-[#7c1627] dark:border-[#f28496] dark:text-[#f28496]'
                              : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'
                          }`}
                          title="Center & Reset Canvas View"
                        >
                          <Crosshair className="h-3.5 w-3.5" />
                        </button>
                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setOpenMenu((m) => (m === 'export' ? null : 'export'))}
                            className="flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2 font-medium hover:border-[#7c1627] dark:border-slate-700"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          {openMenu === 'export' && (
                            <div className="absolute right-0 top-9 z-40 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                              <LabItem label="Page as PDF" onClick={() => handleExport('pdf', 'current')} />
                              <LabItem label="Page as PPTX" onClick={() => handleExport('pptx', 'current')} />
                              <LabItem label="Page as PNG (Image)" onClick={() => handleExport('png', 'current')} />
                              <LabItem label="Page as JPG (Image)" onClick={() => handleExport('jpg', 'current')} />
                              <LabItem label="Page as SVG (Vector)" onClick={() => handleExport('svg', 'current')} />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenu(null);
                                  window.print();
                                }}
                                className="flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Printer className="h-3 w-3" />
                                {t.print}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedStrokeIds.length > 0 && activeItem.type === 'note' && (() => {
                    const selSet = new Set(selectedStrokeIds);
                    const chosen = (activeItem.ink || []).filter((s) => selSet.has(s.id));
                    const firstGid = chosen[0]?.groupId;
                    const isGrouped =
                      chosen.length >= 2 &&
                      Boolean(firstGid) &&
                      chosen.every((s) => s.groupId === firstGid);
                    return (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                        <span className="font-semibold text-[#7c1627] dark:text-[#f28496]">
                          {chosen.length} Selected (Drag box to move):
                        </span>
                        {chosen.length >= 2 && (
                          <button
                            type="button"
                            onClick={handleGroupToggle}
                            className="flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 hover:border-[#7c1627] dark:border-slate-700"
                          >
                            {isGrouped ? <Ungroup className="h-3 w-3" /> : <Group className="h-3 w-3" />}
                            {isGrouped ? 'Ungroup' : 'Group'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleScaleMulti(0.88)}
                          className="rounded border border-slate-200 px-2 py-0.5 hover:border-[#7c1627] dark:border-slate-700"
                          title="Shrink selection"
                        >
                          Size -
                        </button>
                        <button
                          type="button"
                          onClick={() => handleScaleMulti(1.14)}
                          className="rounded border border-slate-200 px-2 py-0.5 hover:border-[#7c1627] dark:border-slate-700"
                          title="Enlarge selection"
                        >
                          Size +
                        </button>
                        <button
                          type="button"
                          onClick={handleDuplicateMulti}
                          className="flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 hover:border-[#7c1627] dark:border-slate-700"
                        >
                          <Copy className="h-3 w-3" />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCleanDiagram(selectedStrokeIds)}
                          className="flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                          title="Auto-snap selected rough drawings into crisp geometric shapes"
                        >
                          <Wand2 className="h-3 w-3" />
                          Clean Shapes
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRunOcr(selectedStrokeIds)}
                          className="flex items-center gap-1 rounded border border-[#7c1627]/40 bg-[#7c1627]/10 px-2 py-0.5 font-semibold text-[#7c1627] hover:bg-[#7c1627]/20 dark:border-[#f28496]/40 dark:text-[#f28496]"
                        >
                          <ScanText className="h-3 w-3" />
                          OCR → Text
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteMulti}
                          className="flex items-center gap-1 rounded border border-red-200 px-2 py-0.5 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedStrokeIds([])}
                          className="rounded border border-slate-200 px-2 py-0.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                        >
                          Done
                        </button>
                      </div>
                    );
                  })()}

                  {selectedStrokeId && activeItem.type !== 'pdf' && activeItem.type !== 'pptx' && (() => {
                    const selObj = activeItem.ink?.find((s) => s.id === selectedStrokeId);
                    const isHandwriting =
                      selObj &&
                      (selObj.kind === 'free' ||
                        selObj.kind === 'soft' ||
                        selObj.kind === 'calligraphy' ||
                        selObj.kind === 'brush');
                    return (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                        <span className="text-slate-500">Selected:</span>
                        {isHandwriting && (
                          <button
                            type="button"
                            onClick={() => handleRunOcr([selObj.id])}
                            className="flex items-center gap-1 rounded border border-[#7c1627] bg-[#fcf3f5] px-2.5 py-0.5 font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                            title="Convert this selected handwritten stroke to editable text (on-demand)"
                          >
                            <ScanText className="h-3 w-3" />
                            To Text
                          </button>
                        )}
                        {selObj?.textBox && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setFloatingTextEdit({
                                  itemId: activeItem.id,
                                  strokeId: selObj.id,
                                  x: selObj.x ?? 120,
                                  y: selObj.y ?? 120,
                                  w: selObj.w ?? 260,
                                  h: selObj.h ?? 60,
                                  text: selObj.textBox!.text,
                                  fontSize: selObj.textBox!.fontSize || 22,
                                  bold: Boolean(selObj.textBox!.bold),
                                  color: selObj.color || '#14213d',
                                })
                              }
                              className="flex items-center gap-1 rounded border border-[#7c1627] bg-[#fcf3f5] px-2.5 py-0.5 font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                            >
                              <Type className="h-3 w-3" />
                              Edit Text
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateItem({
                                  ...activeItem,
                                  ink: (activeItem.ink || []).map((s) =>
                                    s.id === selObj.id && s.textBox
                                      ? { ...s, textBox: { ...s.textBox, fontSize: Math.max(12, s.textBox.fontSize - 3) } }
                                      : s
                                  ),
                                })
                              }
                              className="rounded border border-slate-200 px-2 py-0.5 font-bold hover:border-[#7c1627] dark:border-slate-700"
                              title="Smaller font"
                            >
                              A-
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateItem({
                                  ...activeItem,
                                  ink: (activeItem.ink || []).map((s) =>
                                    s.id === selObj.id && s.textBox
                                      ? { ...s, textBox: { ...s.textBox, fontSize: Math.min(72, s.textBox.fontSize + 3) } }
                                      : s
                                  ),
                                })
                              }
                              className="rounded border border-slate-200 px-2 py-0.5 font-bold hover:border-[#7c1627] dark:border-slate-700"
                              title="Larger font"
                            >
                              A+
                            </button>
                          </>
                        )}
                        <button type="button" onClick={() => modifySelectedStroke('duplicate')} className="rounded border border-slate-200 px-2 py-0.5 hover:border-[#7c1627] dark:border-slate-700">Duplicate</button>
                        {selObj?.kind === 'shape' && (
                          <button
                            type="button"
                            onClick={() => setFigure3dOpen(true)}
                            className="flex items-center gap-1 rounded border border-[#7c1627] bg-[#fcf3f5] px-2 py-0.5 font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                            title="Convert this 2D shape into an interactive 3D figure"
                          >
                            <Box className="h-3 w-3" />
                            2D → 3D
                          </button>
                        )}
                        <button type="button" onClick={() => modifySelectedStroke('rotate')} className="flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 hover:border-[#7c1627] dark:border-slate-700" title="Rotate 90°"><RotateCw className="h-3 w-3" />90°</button>
                        <button type="button" onClick={() => modifySelectedStroke('flipX')} className="flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 hover:border-[#7c1627] dark:border-slate-700" title="Flip horizontal"><FlipHorizontal2 className="h-3 w-3" />Flip H</button>
                        <button type="button" onClick={() => modifySelectedStroke('flipY')} className="flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 hover:border-[#7c1627] dark:border-slate-700" title="Flip vertical"><FlipVertical2 className="h-3 w-3" />Flip V</button>
                        <button type="button" onClick={() => modifySelectedStroke('lock')} className={`flex items-center gap-1 rounded border px-2 py-0.5 ${selObj?.locked ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200' : 'border-slate-200 dark:border-slate-700'}`}>
                          {selObj?.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                          {selObj?.locked ? 'Unlock' : 'Lock'}
                        </button>
                        <button type="button" onClick={() => modifySelectedStroke('front')} className="rounded border border-slate-200 px-2 py-0.5 dark:border-slate-700">Front</button>
                        <button type="button" onClick={() => modifySelectedStroke('back')} className="rounded border border-slate-200 px-2 py-0.5 dark:border-slate-700">Back</button>
                        <button type="button" onClick={() => modifySelectedStroke('delete')} className="rounded border border-red-200 px-2 py-0.5 text-red-700 dark:border-red-900 dark:text-red-400">Delete</button>
                      </div>
                    );
                  })()}

                  {mode === 'select' && activeItem.type === 'note' && Boolean(activeItem.text?.trim()) && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                      {!textSelectActive ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStrokeId(null);
                            setSelectedStrokeIds([]);
                            setTextSelectActive(true);
                            window.setTimeout(() => {
                              textareaRef.current?.focus();
                            }, 20);
                          }}
                          className="flex items-center gap-1 rounded border border-[#7c1627]/40 bg-[#fcf3f5] px-2.5 py-1 font-semibold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                          title="Select, highlight, cut, or delete typed text on this page"
                        >
                          <Type className="h-3.5 w-3.5" />
                          Select / Delete Text
                        </button>
                      ) : (
                        <>
                          <span className="font-semibold text-[#7c1627] dark:text-[#f1a7b3]">
                            Text Select:
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const ta = textareaRef.current;
                              if (ta) {
                                ta.focus();
                                ta.select();
                              }
                            }}
                            className="rounded border border-slate-200 px-2 py-0.5 font-medium hover:border-[#7c1627] dark:border-slate-700"
                          >
                            Select All
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ta = textareaRef.current;
                              if (!ta) return;
                              const s = ta.selectionStart ?? 0;
                              const e = ta.selectionEnd ?? 0;
                              const picked = e > s ? ta.value.slice(s, e) : ta.value;
                              if (!picked) return;
                              try {
                                await navigator.clipboard.writeText(picked);
                                notify('Copied selected text.');
                              } catch {
                                notify('Highlight text & press Ctrl+C to copy.');
                              }
                            }}
                            className="rounded border border-slate-200 px-2 py-0.5 font-medium hover:border-[#7c1627] dark:border-slate-700"
                          >
                            Copy
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ta = textareaRef.current;
                              if (!ta) return;
                              const s = ta.selectionStart ?? 0;
                              const e = ta.selectionEnd ?? 0;
                              if (e > s) {
                                const picked = ta.value.slice(s, e);
                                try {
                                  await navigator.clipboard.writeText(picked);
                                } catch {
                                  // still cut text even if clipboard denied
                                }
                                const next = ta.value.slice(0, s) + ta.value.slice(e);
                                updateItem({ ...activeItem, text: next });
                                window.setTimeout(() => {
                                  ta.focus();
                                  ta.setSelectionRange(s, s);
                                }, 10);
                                notify('Cut selected text.');
                              } else {
                                try {
                                  await navigator.clipboard.writeText(ta.value);
                                } catch {
                                  // ignore
                                }
                                updateItem({ ...activeItem, text: '' });
                                setTextSelectActive(false);
                                notify('Cut all text from page.');
                              }
                            }}
                            className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                          >
                            Cut
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const ta = textareaRef.current;
                              const s = ta?.selectionStart ?? 0;
                              const e = ta?.selectionEnd ?? 0;
                              if (ta && e > s) {
                                const next = ta.value.slice(0, s) + ta.value.slice(e);
                                updateItem({ ...activeItem, text: next });
                                window.setTimeout(() => {
                                  ta.focus();
                                  ta.setSelectionRange(s, s);
                                }, 10);
                                notify('Deleted selected text.');
                              } else {
                                handleClearTextOnly();
                                setTextSelectActive(false);
                              }
                            }}
                            className="flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setTextSelectActive(false)}
                            className="rounded bg-[#7c1627] px-2.5 py-0.5 font-semibold text-white hover:bg-[#61111e]"
                          >
                            Done
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {mode === 'glow' && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                      <span className="font-semibold text-amber-600 dark:text-amber-300">Glow Color:</span>
                      {GLOW_COLORS.map((gc) => (
                        <button
                          key={gc.hex}
                          type="button"
                          onClick={() => setColor(gc.hex)}
                          className={`h-6 w-6 rounded-full border-2 transition ${
                            color === gc.hex ? 'scale-110 border-slate-900 dark:border-white' : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: gc.hex, boxShadow: `0 0 8px ${gc.hex}` }}
                          title={gc.label}
                        />
                      ))}
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        className="h-6 w-6 cursor-pointer rounded border border-slate-200 bg-transparent p-0"
                        title="Custom glow color"
                      />
                    </div>
                  )}

                  {showSymbols && activeItem.type === 'note' && (
                    <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                      {SYMBOLS.map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => insertTextIntoActive(sym)}
                          className="min-w-[30px] rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800"
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Active Page Canvas / Viewer */}
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {/* Institute Branding Banner shown automatically on all pages */}
                {showBrand && (
                  <div className="flex shrink-0 items-center gap-3 border-b border-slate-200/80 bg-white/95 px-5 py-1.5 dark:border-slate-800 dark:bg-slate-900/95">
                    {settings.brand.logoUrl && (
                      <img
                        src={settings.brand.logoUrl}
                        alt="Institute logo"
                        className="h-7 w-7 rounded object-contain"
                      />
                    )}
                    <div className="flex min-w-0 items-baseline gap-2 truncate">
                      {settings.brand.name && (
                        <span className="text-sm font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                          {settings.brand.name}
                        </span>
                      )}
                      {settings.brand.tagline && (
                        <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                          · {settings.brand.tagline}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Universal Split-Screen Container (Exact 50%/50% or 33.3%/33.3%/33.3% Grid) */}
                <div
                  className={`grid min-h-0 flex-1 overflow-hidden ${
                    splitCount === 3
                      ? 'grid-cols-3'
                      : splitCount === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-1'
                  }`}
                >
                  <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
                    {activeItem.type === 'note' && (
                      <div
                        onPointerDown={(e) => {
                          if (mode !== 'pan') return;
                          e.preventDefault();
                          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
                          panDragRef.current = {
                            pointerId: e.pointerId,
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: panOffset.x,
                            origY: panOffset.y,
                          };
                        }}
                        onPointerMove={(e) => {
                          const d = panDragRef.current;
                          if (!d || d.pointerId !== e.pointerId) return;
                          setPanOffset({
                            x: d.origX + (e.clientX - d.startX),
                            y: d.origY + (e.clientY - d.startY),
                          });
                        }}
                        onPointerUp={(e) => {
                          if (panDragRef.current?.pointerId === e.pointerId) panDragRef.current = null;
                        }}
                        onPointerCancel={() => { panDragRef.current = null; }}
                        className={`relative flex flex-1 ${
                          mode === 'pan' ? 'cursor-grab touch-none select-none active:cursor-grabbing' : ''
                        } ${
                          fullscreen && !splitBoard
                            ? zoom > 1
                              ? 'thin-scroll items-start justify-start overflow-auto bg-[#f1f4f8] p-0 dark:bg-slate-950'
                              : 'h-full w-full overflow-hidden p-0'
                            : splitBoard
                            ? 'thin-scroll items-center justify-center overflow-auto bg-[#f1f4f8] p-2 dark:bg-slate-950'
                            : 'thin-scroll items-start justify-center overflow-auto bg-[#f1f4f8] p-4 dark:bg-slate-950'
                        }`}
                      >
                        <div
                          data-main-board-wrap="true"
                          className={`relative shrink-0 overflow-hidden ${
                            fullscreen && !splitBoard
                              ? zoom > 1
                                ? 'rounded-none border-0 shadow-none'
                                : 'h-full w-full rounded-none border-0 shadow-none'
                              : 'rounded-lg border border-slate-300 shadow-sm dark:border-slate-700'
                          }`}
                          style={{
                            transform:
                              panOffset.x !== 0 || panOffset.y !== 0
                                ? `translate(${panOffset.x}px, ${panOffset.y}px)`
                                : undefined,
                            width: splitBoard
                              ? zoom > 1
                                ? `${Math.round(zoom * 100)}%`
                                : '100%'
                              : fullscreen
                              ? zoom > 1
                                ? `${Math.round(zoom * 100)}%`
                                : '100%'
                              : `${Math.round(980 * zoom)}px`,
                            height:
                              fullscreen && !splitBoard
                                ? zoom > 1
                                  ? `${Math.round(zoom * 100)}%`
                                  : '100%'
                                : undefined,
                            maxWidth: !fullscreen && !splitBoard && zoom <= 1 ? '100%' : undefined,
                            aspectRatio:
                              fullscreen && !splitBoard ? undefined : `${BOARD_W} / ${boardH}`,
                            backgroundColor:
                              activeItem.bgKind === 'solid' || !activeItem.bgKind
                                ? activeItem.bgColor || '#ffffff'
                                : '#ffffff',
                            backgroundImage: activeItem.bgImage
                              ? `url(${activeItem.bgImage})`
                              : activeItem.bgKind === 'gradient'
                              ? activeItem.bgColor
                              : 'none',
                            backgroundSize: activeItem.bgImage ? 'cover' : undefined,
                            backgroundPosition: activeItem.bgImage ? 'center' : undefined,
                          }}
                        >
                          {/* Independent Grid/Box Pattern Overlay sitting cleanly above Solid/Gradient/Image */}
                          <div
                            className={`pointer-events-none absolute inset-0 ${
                              PAPER_CLASS[activeItem.tpl || 'grid']
                            } ${activeItem.darkInkBg ? 'paper-on-dark' : ''}`}
                          />
                          {/* Per-page Institute Logo + Name Badge (visible in Normal, Present & Split modes) */}
                          {showBrand && (
                            <div className="pointer-events-none absolute bottom-2.5 right-3 z-[25] flex max-w-[60%] items-center gap-2 rounded-lg border border-slate-200/70 bg-white/85 px-2.5 py-1 shadow-xs backdrop-blur-xs dark:border-slate-700/70 dark:bg-slate-900/80">
                              {settings.brand.logoUrl && (
                                <img
                                  src={settings.brand.logoUrl}
                                  alt="Institute logo"
                                  className="h-5 w-5 shrink-0 rounded object-contain"
                                />
                              )}
                              {settings.brand.name && (
                                <span className="truncate text-[11px] font-bold text-[#7c1627] dark:text-[#f1a7b3]">
                                  {settings.brand.name}
                                </span>
                              )}
                            </div>
                          )}
                          {/* Small Automatic Page Number Footer */}
                          {settings.showPageNumbers !== false && (() => {
                            const pIdx = Math.max(0, subjectItems.findIndex((i) => i.id === activeItem.id));
                            return (
                              <div
                                className={`pointer-events-none absolute bottom-2 left-3 z-[25] rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                  activeItem.darkInkBg
                                    ? 'bg-black/30 text-white/75'
                                    : 'bg-white/75 text-slate-500'
                                }`}
                              >
                                Page {pIdx + 1} / {Math.max(1, subjectItems.length)}
                              </div>
                            );
                          })()}
                          {/* Active Circle % Game HUD + New Best Record Achievement */}
                          {circleGameActive && (
                            <div className="no-print absolute left-1/2 top-2.5 z-40 flex w-max max-w-[94%] -translate-x-1/2 flex-col items-center gap-1.5">
                              <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-300/80 bg-slate-900/95 px-3 py-1.5 text-white shadow-xl backdrop-blur">
                                <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                                  <CircleDot className="h-3.5 w-3.5 shrink-0" />
                                  <span>Circle Game</span>
                                </div>
                                <span className="hidden h-4 w-px bg-white/20 sm:block" />
                                <span className="flex items-center gap-1 font-mono text-[11px] tabular-nums text-slate-200">
                                  <Trophy className="h-3 w-3 shrink-0 text-amber-400" />
                                  Best: <strong className="text-amber-300">{circleBestScore}%</strong>
                                </span>
                                {circleToast && (
                                  <>
                                    <span className="hidden h-4 w-px bg-white/20 sm:block" />
                                    <span className="font-mono text-xs font-bold tabular-nums text-emerald-300">
                                      {circleToast.score}% · {circleToast.grade}
                                    </span>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={toggleCircleGame}
                                  className="flex h-6 items-center gap-1 rounded-md bg-white/15 px-2 text-[11px] font-medium text-white hover:bg-white/25"
                                  title="Exit Circle % Game"
                                >
                                  <X className="h-3 w-3" />
                                  Stop
                                </button>
                              </div>
                              {circleToast?.isNewBest && (
                                <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-500 px-3 py-1 text-center text-[11px] font-extrabold text-slate-950 shadow-2xl">
                                  <Trophy className="h-3.5 w-3.5 shrink-0 text-slate-950" />
                                  <span>
                                    NEW BEST RECORD: {circleToast.score}%!
                                    {circleToast.prevBest > 0 ? ` (Prev: ${circleToast.prevBest}%)` : ''}
                                  </span>
                                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-slate-950" />
                                </div>
                              )}
                            </div>
                          )}
                          {/* Floating One-Tap Remove Plot Control (visible in both Normal & Present Mode whenever a graph exists) */}
                          {hasGraphOnPage && (
                            <button
                              type="button"
                              onClick={handleRemoveGraphs}
                              className="no-print absolute right-3 top-3 z-30 flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg transition hover:bg-red-700 active:scale-95"
                              title="Remove Plot / Graph Axes from Board (Undoable)"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove Plot
                            </button>
                          )}
                          <textarea
                            ref={textareaRef}
                            value={activeItem.text || ''}
                            onChange={(e) => updateItem({ ...activeItem, text: e.target.value })}
                            placeholder=""
                            className={`relative h-full w-full resize-none bg-transparent px-6 py-4 text-[18px] leading-[34px] outline-none ${
                              mode === 'select' && textSelectActive
                                ? 'z-30 cursor-text rounded-md ring-2 ring-inset ring-[#7c1627]/60'
                                : 'z-10 border-0'
                            } ${
                              mode === 'pan' || mode === 'type' ? 'pointer-events-none select-none' : ''
                            } ${
                              activeItem.darkInkBg
                                ? 'text-slate-50 placeholder:text-slate-300/70'
                                : 'text-[#14213d] placeholder:text-slate-400'
                            }`}
                          />
                          {/* Click-Anywhere Floating Text Placement Overlay (when Type tool is active) */}
                          {mode === 'type' && (
                            <div
                              onClick={(e) => {
                                if (floatingTextEdit) {
                                  commitFloatingText();
                                  return;
                                }
                                const rect = e.currentTarget.getBoundingClientRect();
                                const bx = Math.round(((e.clientX - rect.left) / rect.width) * BOARD_W);
                                const by = Math.round(((e.clientY - rect.top) / rect.height) * boardH);
                                setSelectedStrokeId(null);
                                setFloatingTextEdit({
                                  itemId: activeItem.id,
                                  x: Math.max(12, Math.min(BOARD_W - 220, bx)),
                                  y: Math.max(12, Math.min(boardH - 60, by)),
                                  w: 240,
                                  h: 56,
                                  text: '',
                                  fontSize: 22,
                                  bold: false,
                                  color: activeItem.darkInkBg
                                    ? color === '#14213d'
                                      ? '#f8fafc'
                                      : color
                                    : color,
                                });
                              }}
                              className="absolute inset-0 z-30 cursor-text"
                              title="Click anywhere on the board to add text right there"
                            />
                          )}
                          {/* Active Inline Text Box Editor */}
                          {floatingTextEdit && floatingTextEdit.itemId === activeItem.id && (
                            <div
                              style={{
                                left: `${(floatingTextEdit.x / BOARD_W) * 100}%`,
                                top: `${(floatingTextEdit.y / boardH) * 100}%`,
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="no-print absolute z-40 min-w-[200px] max-w-[85%] rounded-lg border-2 border-[#7c1627] bg-white/95 p-1.5 shadow-2xl backdrop-blur dark:bg-slate-900/95"
                            >
                              <textarea
                                autoFocus
                                rows={2}
                                value={floatingTextEdit.text}
                                onChange={(e) =>
                                  setFloatingTextEdit({ ...floatingTextEdit, text: e.target.value })
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    e.preventDefault();
                                    commitFloatingText();
                                  } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                    e.preventDefault();
                                    commitFloatingText();
                                  }
                                }}
                                style={{
                                  fontSize: `${Math.min(34, Math.max(14, floatingTextEdit.fontSize * 0.85))}px`,
                                  color:
                                    floatingTextEdit.color === '#f8fafc'
                                      ? '#14213d'
                                      : floatingTextEdit.color,
                                  fontWeight: floatingTextEdit.bold ? 700 : 500,
                                }}
                                className="w-60 max-w-full resize bg-transparent px-1.5 py-1 leading-snug outline-none dark:text-slate-100"
                              />
                              <div className="mt-1 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200 pt-1 text-[10px] dark:border-slate-700">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFloatingTextEdit((f) =>
                                        f ? { ...f, fontSize: Math.max(12, f.fontSize - 3) } : f
                                      )
                                    }
                                    className="rounded border border-slate-200 px-1.5 py-0.5 font-bold hover:border-[#7c1627] dark:border-slate-700"
                                  >
                                    A-
                                  </button>
                                  <span className="font-mono text-slate-500">{floatingTextEdit.fontSize}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFloatingTextEdit((f) =>
                                        f ? { ...f, fontSize: Math.min(72, f.fontSize + 3) } : f
                                      )
                                    }
                                    className="rounded border border-slate-200 px-1.5 py-0.5 font-bold hover:border-[#7c1627] dark:border-slate-700"
                                  >
                                    A+
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFloatingTextEdit((f) => (f ? { ...f, bold: !f.bold } : f))
                                    }
                                    className={`rounded border px-1.5 py-0.5 font-extrabold ${
                                      floatingTextEdit.bold
                                        ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627]'
                                        : 'border-slate-200 dark:border-slate-700'
                                    }`}
                                  >
                                    B
                                  </button>
                                </div>
                                <div className="flex items-center gap-1">
                                  {floatingTextEdit.strokeId && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const target = items.find((it) => it.id === floatingTextEdit.itemId);
                                        if (target && floatingTextEdit.strokeId) {
                                          commitNoteHistory(target.id, target.ink || []);
                                          updateItem({
                                            ...target,
                                            ink: (target.ink || []).filter(
                                              (s) => s.id !== floatingTextEdit.strokeId
                                            ),
                                          });
                                        }
                                        setSelectedStrokeId(null);
                                        setFloatingTextEdit(null);
                                      }}
                                      className="rounded bg-red-50 px-1.5 py-0.5 font-bold text-red-600 hover:bg-red-100"
                                    >
                                      Delete
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={commitFloatingText}
                                    className="rounded bg-[#7c1627] px-2 py-0.5 font-bold text-white hover:bg-[#61111e]"
                                  >
                                    Done
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                          <InkCanvas
                            strokes={activeItem.ink || []}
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
                            autoShape={settings.autoShape}
                            circleGame={circleGameActive}
                            onCircleScore={handleCircleScore}
                            selectedId={selectedStrokeId}
                            onSelect={(id) => {
                              if (id) setTextSelectActive(false);
                              setSelectedStrokeId(id);
                            }}
                            selectedIds={selectedStrokeIds}
                            onSelectMany={(ids) => {
                              if (ids.length > 0) setTextSelectActive(false);
                              setSelectedStrokeIds(ids);
                            }}
                            onSelectEmpty={() => {
                              if (activeItem.type === 'note' && activeItem.text?.trim()) {
                                setTextSelectActive(true);
                                window.setTimeout(() => {
                                  textareaRef.current?.focus();
                                }, 15);
                              }
                            }}
                            onChange={(next) => updateItem({ ...activeItem, ink: next })}
                            onCommitHistory={(prev) => commitNoteHistory(activeItem.id, prev)}
                            className={`absolute inset-0 h-full w-full ${
                              mode === 'select' && textSelectActive ? 'z-10 pointer-events-none' : 'z-20'
                            }`}
                          />
                          {(showAudioBar || Boolean(activeItem.audioUrl)) && (
                            <PageAudioBar
                              audioUrl={activeItem.audioUrl}
                              onSaveAudio={(url) => updateItem({ ...activeItem, audioUrl: url })}
                              onClose={() => setShowAudioBar(false)}
                            />
                          )}
                        </div>
                      </div>
                    )}

                    {activeItem.type === 'img' && activeItem.url && (
                      <div
                        className={`thin-scroll flex flex-1 overflow-auto bg-[#f1f4f8] dark:bg-slate-950 ${
                          fullscreen ? 'items-center justify-center p-0' : 'items-start justify-center p-4'
                        }`}
                      >
                        <div
                          className={`relative shrink-0 overflow-hidden bg-white shadow-sm dark:border-slate-700 ${
                            fullscreen ? 'rounded-none border-0' : 'rounded-lg border border-slate-300'
                          }`}
                          style={{
                            width: fullscreen
                              ? `${Math.round(zoom * 100)}%`
                              : `${Math.round((splitBoard ? 680 : 920) * zoom)}px`,
                            height: fullscreen && zoom <= 1 ? '100%' : undefined,
                            maxWidth: !fullscreen && !splitBoard && zoom <= 1 ? '100%' : undefined,
                            aspectRatio: fullscreen && zoom <= 1 ? undefined : `${BOARD_W} / ${boardH}`,
                          }}
                        >
                          <img
                            src={activeItem.url}
                            alt={activeItem.title}
                            className="h-full w-full object-contain"
                          />
                          <InkCanvas
                            strokes={activeItem.ink || []}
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
                            autoShape={settings.autoShape}
                            selectedId={selectedStrokeId}
                            onSelect={setSelectedStrokeId}
                            onChange={(next) => updateItem({ ...activeItem, ink: next })}
                            onCommitHistory={(prev) => commitNoteHistory(activeItem.id, prev)}
                            className="absolute inset-0 h-full w-full"
                          />
                        </div>
                      </div>
                    )}

                    {activeItem.type === 'pdf' && (
                      <PdfViewer
                        item={activeItem}
                        pageInkMap={pdfInk[activeItem.id] || {}}
                        mode={mode}
                        eraserMode={eraserMode}
                        color={color}
                        fillColor={fillColor}
                        strokeSize={strokeSize}
                        strokeOpacity={strokeOpacity}
                        roughStyle={roughStyle}
                        shape={shape}
                        stampPreset={stampPreset}
                        autoShape={settings.autoShape}
                        zoom={zoom}
                        selectedId={selectedStrokeId}
                        onSelect={setSelectedStrokeId}
                        onUpdatePageInk={(pageNum, next) =>
                          updatePdfPageInk(activeItem.id, pageNum, next)
                        }
                        onCommitHistory={(pageNum, prev) =>
                          commitPdfHistory(activeItem.id, pageNum, prev)
                        }
                        t={t}
                      />
                    )}

                    {activeItem.type === 'pptx' && (
                      <PptxViewer
                        item={activeItem}
                        slideInkMap={pdfInk[activeItem.id] || {}}
                        mode={mode}
                        eraserMode={eraserMode}
                        color={color}
                        fillColor={fillColor}
                        strokeSize={strokeSize}
                        strokeOpacity={strokeOpacity}
                        roughStyle={roughStyle}
                        shape={shape}
                        stampPreset={stampPreset}
                        autoShape={settings.autoShape}
                        zoom={zoom}
                        selectedId={selectedStrokeId}
                        onSelect={setSelectedStrokeId}
                        onUpdateSlideInk={(slideNum, next) =>
                          updatePdfPageInk(activeItem.id, slideNum, next)
                        }
                        onCommitHistory={(slideNum, prev) =>
                          commitPdfHistory(activeItem.id, slideNum, prev)
                        }
                        onConvertToPages={convertPptxToPages}
                      />
                    )}

                    {activeItem.type === 'yt' && activeItem.vid && (
                      <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-auto p-6">
                        <div className="aspect-video w-full max-w-4xl overflow-hidden rounded-xl border border-slate-200 bg-black shadow-lg dark:border-slate-700">
                          <iframe
                            src={`https://www.youtube.com/embed/${activeItem.vid}`}
                            title={activeItem.title}
                            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                            allowFullScreen
                            className="h-full w-full border-0"
                          />
                        </div>
                      </div>
                    )}

                    {activeItem.type === 'mindmap' && (
                      <MindMapEditor
                        nodes={activeItem.nodes || []}
                        onChange={(nodes) => updateItem({ ...activeItem, nodes })}
                        t={t}
                      />
                    )}
                  </div>

                  {/* Multi-Pane Split Screen (2 or 3 Screens Side-by-Side!) */}
                  {splitCount > 1 &&
                    ([0, 1] as const).slice(0, splitCount - 1).map((paneIdx) => {
                      const pane = splitPanes[paneIdx];
                      const splitNoteCandidates = items.filter((it) => it.type === 'note');
                      const groupedNotes = splitNoteCandidates.reduce<Record<string, LessonItem[]>>((acc, it) => {
                        const k = it.subj || 'Other';
                        if (!acc[k]) acc[k] = [];
                        acc[k].push(it);
                        return acc;
                      }, {});
                      const nonActiveNotes = splitNoteCandidates.filter((it) => it.id !== activeItem.id);
                      const fallbackPool = nonActiveNotes.length ? nonActiveNotes : splitNoteCandidates;
                      const fallbackIdx = Math.min(paneIdx, Math.max(0, fallbackPool.length - 1));
                      const splitTarget =
                        splitNoteCandidates.find((it) => it.id === pane.targetId) ||
                        fallbackPool[fallbackIdx] ||
                        null;
                      return (
                        <div
                          key={paneIdx}
                          className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden border-l-2 border-[#7c1627]/50 bg-white dark:bg-slate-900"
                        >
                          <div className="no-print flex shrink-0 flex-nowrap items-center justify-between gap-1 overflow-x-auto border-b border-slate-200 bg-[#fcf3f5] px-2 py-1 text-[10px] dark:border-slate-700 dark:bg-slate-800">
                            <div className="flex items-center gap-1">
                              <span className="rounded bg-[#7c1627]/10 px-1.5 py-0.5 font-extrabold text-[#7c1627] dark:text-[#f1a7b3]">
                                S{paneIdx + 2}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateSplitPane(paneIdx, { mode: 'scratch' })}
                                className={`rounded px-1.5 py-0.5 font-bold ${
                                  pane.mode === 'scratch'
                                    ? 'bg-[#7c1627] text-white'
                                    : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-200'
                                }`}
                              >
                                Board
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSplitPane(paneIdx, { mode: 'page' })}
                                className={`rounded px-1.5 py-0.5 font-bold ${
                                  pane.mode === 'page'
                                    ? 'bg-[#7c1627] text-white'
                                    : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-200'
                                }`}
                              >
                                Page
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              {pane.mode === 'scratch' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSplitPane(paneIdx, {
                                        bg:
                                          pane.bg === 'grid'
                                            ? 'blank'
                                            : pane.bg === 'blank'
                                            ? 'dark'
                                            : 'grid',
                                      })
                                    }
                                    className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                                  >
                                    {pane.bg === 'grid' ? 'Grid' : pane.bg === 'blank' ? 'Blank' : 'Dark'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!pane.undo.length}
                                    onClick={() => {
                                      const prev = pane.undo[pane.undo.length - 1];
                                      if (!prev) return;
                                      updateSplitPane(paneIdx, {
                                        ink: prev,
                                        undo: pane.undo.slice(0, -1),
                                      });
                                    }}
                                    className="rounded border border-slate-300 bg-white px-1 py-0.5 text-slate-700 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                                    title="Undo"
                                  >
                                    <Undo2 className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!pane.ink.length) return;
                                      updateSplitPane(paneIdx, {
                                        undo: [...pane.undo.slice(-24), pane.ink],
                                        ink: [],
                                        selId: null,
                                      });
                                    }}
                                    className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                                  >
                                    Clear
                                  </button>
                                </>
                              ) : (
                                splitNoteCandidates.length > 0 && (
                                  <select
                                    value={splitTarget?.id || ''}
                                    onChange={(e) =>
                                      updateSplitPane(paneIdx, { targetId: e.target.value })
                                    }
                                    className="max-w-[205px] rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10.5px] font-medium dark:border-slate-600 dark:bg-slate-900"
                                    title="Select any page from any subject"
                                  >
                                    {Object.entries(groupedNotes).map(([subjName, list]) => (
                                      <optgroup key={subjName} label={subjName}>
                                        {list.map((it) => (
                                          <option key={it.id} value={it.id}>
                                            {it.title || 'Untitled'}
                                            {it.id === activeItem.id ? ' (Current)' : ''}
                                          </option>
                                        ))}
                                      </optgroup>
                                    ))}
                                  </select>
                                )
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setSplitCount((c) => (c === 3 ? 2 : 1))
                                }
                                className="rounded p-0.5 text-slate-600 hover:bg-red-100 hover:text-red-700 dark:text-slate-300"
                                title="Remove Split Pane"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {pane.mode === 'scratch' ? (
                            <div className="thin-scroll flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#f1f4f8] p-2 dark:bg-slate-950">
                              <div
                                className={`relative w-full shrink-0 overflow-hidden rounded-lg border border-slate-300 shadow-sm dark:border-slate-700 ${
                                  pane.bg === 'dark' ? 'bg-[#0f291e]' : 'bg-white'
                                }`}
                                style={{
                                  aspectRatio: `${BOARD_W} / ${boardH}`,
                                }}
                              >
                                {showBrand && (
                                  <div className="pointer-events-none absolute bottom-2 right-2.5 z-[25] flex items-center gap-1.5 rounded-md border border-slate-200/70 bg-white/85 px-2 py-0.5 text-[10px] font-bold text-[#7c1627] shadow-xs backdrop-blur-xs">
                                    {settings.brand.logoUrl && (
                                      <img
                                        src={settings.brand.logoUrl}
                                        alt=""
                                        className="h-4 w-4 rounded object-contain"
                                      />
                                    )}
                                    {settings.brand.name && <span className="truncate">{settings.brand.name}</span>}
                                  </div>
                                )}
                                {pane.bg !== 'blank' && (
                                  <div
                                    className={`pointer-events-none absolute inset-0 ${
                                      pane.bg === 'dark' ? 'paper-grid paper-on-dark' : 'paper-grid'
                                    }`}
                                  />
                                )}
                                <InkCanvas
                                  strokes={pane.ink}
                                  boardW={BOARD_W}
                                  boardH={boardH}
                                  mode={mode === 'type' ? 'pen' : mode}
                                  eraserMode={eraserMode}
                                  color={pane.bg === 'dark' && color === '#14213d' ? '#ffffff' : color}
                                  fillColor={fillColor}
                                  strokeSize={strokeSize}
                                  strokeOpacity={strokeOpacity}
                                  roughStyle={roughStyle}
                                  shape={shape}
                                  stampPreset={stampPreset}
                                  autoShape={settings.autoShape}
                                  selectedId={pane.selId}
                                  onSelect={(id) => updateSplitPane(paneIdx, { selId: id })}
                                  onChange={(next) => updateSplitPane(paneIdx, { ink: next })}
                                  onCommitHistory={(prev) =>
                                    updateSplitPane(paneIdx, {
                                      undo: [...pane.undo.slice(-24), prev],
                                    })
                                  }
                                  className="absolute inset-0 z-10 h-full w-full"
                                />
                              </div>
                            </div>
                          ) : splitTarget ? (
                            <div className="thin-scroll flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#f1f4f8] p-2 dark:bg-slate-950">
                              <div
                                className="relative w-full shrink-0 overflow-hidden rounded-lg border border-slate-300 shadow-sm dark:border-slate-700"
                                style={{
                                  aspectRatio: `${BOARD_W} / ${boardH}`,
                                  background: splitTarget.bgColor || '#ffffff',
                                  backgroundImage: splitTarget.bgImage
                                    ? `url(${splitTarget.bgImage})`
                                    : splitTarget.bgKind === 'gradient'
                                    ? splitTarget.bgColor
                                    : undefined,
                                  backgroundSize: splitTarget.bgImage ? 'cover' : undefined,
                                  backgroundPosition: splitTarget.bgImage ? 'center' : undefined,
                                }}
                              >
                                <div
                                  className={`pointer-events-none absolute inset-0 ${
                                    PAPER_CLASS[splitTarget.tpl || 'grid']
                                  } ${splitTarget.darkInkBg ? 'paper-on-dark' : ''}`}
                                />
                                <textarea
                                  value={splitTarget.text || ''}
                                  onChange={(e) =>
                                    updateItem({ ...splitTarget, text: e.target.value })
                                  }
                                  placeholder={t.notePlaceholder}
                                  className={`relative h-full w-full resize-none bg-transparent px-3 py-2.5 text-[14px] leading-[24px] outline-none ${
                                    mode === 'select' && splitTextSelectIdx === paneIdx
                                      ? 'z-30 cursor-text ring-2 ring-inset ring-[#7c1627]/60'
                                      : 'z-10 border-0'
                                  } ${
                                    mode === 'pan' ? 'pointer-events-none select-none' : ''
                                  } ${
                                    splitTarget.darkInkBg
                                      ? 'text-slate-50 placeholder:text-slate-300/70'
                                      : 'text-[#14213d] placeholder:text-slate-400'
                                  }`}
                                />
                                {mode === 'select' && splitTextSelectIdx === paneIdx && (
                                  <div className="no-print absolute right-2 top-2 z-40 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 px-2 py-1 text-[10px] font-semibold shadow-md dark:border-slate-700 dark:bg-slate-900">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateItem({ ...splitTarget, text: '' });
                                        setSplitTextSelectIdx(null);
                                        notify('Cleared text in split pane.');
                                      }}
                                      className="rounded bg-red-50 px-1.5 py-0.5 text-red-700 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300"
                                    >
                                      Clear Text
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setSplitTextSelectIdx(null)}
                                      className="rounded bg-[#7c1627] px-2 py-0.5 text-white"
                                    >
                                      Done
                                    </button>
                                  </div>
                                )}
                                <InkCanvas
                                  strokes={splitTarget.ink || []}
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
                                  autoShape={settings.autoShape}
                                  selectedId={pane.selId}
                                  onSelect={(id) => {
                                    if (id) setSplitTextSelectIdx(null);
                                    updateSplitPane(paneIdx, { selId: id });
                                  }}
                                  onSelectEmpty={() => {
                                    if (splitTarget.text?.trim()) {
                                      setSplitTextSelectIdx(paneIdx);
                                    }
                                  }}
                                  onChange={(next) => updateItem({ ...splitTarget, ink: next })}
                                  onCommitHistory={(prev) => commitNoteHistory(splitTarget.id, prev)}
                                  className={`absolute inset-0 h-full w-full ${
                                    mode === 'select' && splitTextSelectIdx === paneIdx
                                      ? 'z-10 pointer-events-none'
                                      : 'z-20'
                                  }`}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center text-xs text-slate-500">
                              <p>No extra note page yet.</p>
                              <button
                                type="button"
                                onClick={handleCreateNote}
                                className="rounded-lg bg-[#7c1627] px-3 py-1.5 font-semibold text-white"
                              >
                                + New Page
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
      )}

      {/* Live Desktop Screen Share Annotation Mode */}
      {desktopStream && (
        <div className="no-print fixed inset-0 z-[80] bg-black">
          <video
            ref={desktopVideoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-contain"
          />
          <InkCanvas
            strokes={desktopInk}
            boardW={BOARD_W}
            boardH={boardH}
            mode={mode === 'type' ? 'pen' : mode}
            eraserMode={eraserMode}
            color={color}
            fillColor={fillColor}
            strokeSize={strokeSize}
            strokeOpacity={strokeOpacity}
            roughStyle={roughStyle}
            shape={shape}
            stampPreset={stampPreset}
            autoShape={settings.autoShape}
            selectedId={desktopSelId}
            onSelect={setDesktopSelId}
            onChange={setDesktopInk}
            onCommitHistory={() => {}}
            className="absolute inset-0 h-full w-full"
          />
          <div className="fixed bottom-4 left-1/2 z-[85] flex max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur">
            <span className="font-semibold text-emerald-400">Desktop Live</span>
            <button type="button" onClick={() => setMode('pen')} className={`rounded-lg px-2.5 py-1 font-medium ${mode === 'pen' ? 'bg-[#7c1627]' : 'bg-white/10 hover:bg-white/20'}`}>Pen</button>
            <button type="button" onClick={() => setMode('glow')} className={`rounded-lg px-2.5 py-1 font-medium ${mode === 'glow' ? 'bg-[#7c1627]' : 'bg-white/10 hover:bg-white/20'}`}>Glow</button>
            <button type="button" onClick={() => setMode('eraser')} className={`rounded-lg px-2.5 py-1 font-medium ${mode === 'eraser' ? 'bg-[#7c1627]' : 'bg-white/10 hover:bg-white/20'}`}>Erase</button>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0" />
            <button type="button" onClick={() => setDesktopInk([])} className="rounded-lg bg-white/10 px-2.5 py-1 hover:bg-white/20">Clear</button>
            <span className="hidden text-[10px] text-slate-400 sm:inline">Esc / Alt+Tab = PC Desktop</span>
            <button type="button" onClick={toggleDesktopShare} className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 font-bold hover:bg-red-700">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Whiteboard
            </button>
          </div>
        </div>
      )}

      {/* Floating Multi-Select Handwriting Action Bar inside Fullscreen Present Mode */}
      {fullscreen && selectedStrokeIds.length > 0 && activeItem?.type === 'note' && (
        <div className="no-print fixed left-1/2 top-4 z-[60] flex max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[#7c1627]/40 bg-white/95 px-3 py-1.5 text-xs shadow-2xl backdrop-blur dark:border-[#f1a7b3]/40 dark:bg-slate-900/95">
          <span className="font-bold text-[#7c1627] dark:text-[#f1a7b3]">
            {selectedStrokeIds.length} Selected
          </span>
          <button
            type="button"
            onClick={() => handleRunOcr(selectedStrokeIds)}
            className="flex items-center gap-1 rounded-lg bg-[#7c1627] px-2.5 py-1 font-bold text-white hover:bg-[#61111e]"
            title="Convert selected Bangla or English handwriting into editable text"
          >
            <ScanText className="h-3.5 w-3.5" />
            To Text (BN/EN)
          </button>
          <button
            type="button"
            onClick={() => handleCleanDiagram(selectedStrokeIds)}
            className="flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <Wand2 className="h-3 w-3" />
            Shapes
          </button>
          <button
            type="button"
            onClick={handleDuplicateMulti}
            className="rounded-lg border border-slate-200 px-2 py-1 font-medium hover:border-[#7c1627] dark:border-slate-700"
          >
            Dup
          </button>
          <button
            type="button"
            onClick={handleDeleteMulti}
            className="rounded-lg border border-red-200 px-2 py-1 font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setSelectedStrokeIds([])}
            className="rounded-lg border border-slate-200 px-2 py-1 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
          >
            Done
          </button>
        </div>
      )}

      {/* Left Collapsible Page Thumbnail Preview Rail inside Fullscreen Present Mode */}
      {fullscreen && (
        <PresentPageRail
          open={fsPageRailOpen}
          onToggle={() => setFsPageRailOpen((v) => !v)}
          items={items}
          subjectItems={subjectItems}
          subject={subject}
          activeId={activeItem?.id}
          allSubjects={fsPagesAllSubjects}
          onToggleAllSubjects={setFsPagesAllSubjects}
          confirmDeleteId={confirmDeleteId}
          onRequestDelete={(id) => {
            setConfirmDeleteId(id);
            window.setTimeout(
              () => setConfirmDeleteId((c) => (c === id ? null : c)),
              4000
            );
          }}
          onCancelDelete={() => setConfirmDeleteId(null)}
          onConfirmDelete={(it) => {
            handleDeleteItem(it.id);
            notify(`Deleted "${it.title || 'Page'}"`);
          }}
          onJump={(it) => {
            if (it.subj && it.subj !== subject) setSubject(it.subj);
            setActiveId(it.id);
            setSelectedStrokeId(null);
            setSelectedStrokeIds([]);
          }}
          onNewPage={handleCreateNote}
          boardW={BOARD_W}
          boardH={boardH}
        />
      )}

      {/* Floating Selected Shape/Image Action Bar inside Fullscreen Present Mode */}
      {fullscreen && selectedStrokeId && activeItem?.type !== 'pdf' && activeItem?.type !== 'pptx' && (() => {
        const selObj = activeItem?.ink?.find((s) => s.id === selectedStrokeId);
        const isHandwriting =
          selObj &&
          (selObj.kind === 'free' ||
            selObj.kind === 'soft' ||
            selObj.kind === 'calligraphy' ||
            selObj.kind === 'brush');
        return (
          <div className="no-print fixed left-1/2 top-4 z-[60] flex max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
            <span className="font-semibold text-slate-500">Selected:</span>
            {isHandwriting && (
              <button
                type="button"
                onClick={() => handleRunOcr([selObj.id])}
                className="flex items-center gap-1 rounded border border-[#7c1627] bg-[#fcf3f5] px-2.5 py-1 font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
                title="Convert selected handwriting to text"
              >
                <ScanText className="h-3 w-3" />
                To Text
              </button>
            )}
            {selObj?.textBox && activeItem && (
              <button
                type="button"
                onClick={() =>
                  setFloatingTextEdit({
                    itemId: activeItem.id,
                    strokeId: selObj.id,
                    x: selObj.x ?? 120,
                    y: selObj.y ?? 120,
                    w: selObj.w ?? 260,
                    h: selObj.h ?? 60,
                    text: selObj.textBox!.text,
                    fontSize: selObj.textBox!.fontSize || 22,
                    bold: Boolean(selObj.textBox!.bold),
                    color: selObj.color || '#14213d',
                  })
                }
                className="flex items-center gap-1 rounded border border-[#7c1627] bg-[#fcf3f5] px-2 py-1 font-bold text-[#7c1627] hover:bg-[#7c1627] hover:text-white dark:bg-[#3a1a20] dark:text-[#f1c4cb]"
              >
                <Type className="h-3 w-3" />
                Edit
              </button>
            )}
            <button type="button" onClick={() => modifySelectedStroke('duplicate')} className="rounded border border-slate-200 px-2 py-1 font-medium hover:border-[#7c1627] dark:border-slate-700">Dup</button>
            <button type="button" onClick={() => modifySelectedStroke('rotate')} className="flex items-center gap-0.5 rounded border border-slate-200 px-2 py-1 hover:border-[#7c1627] dark:border-slate-700"><RotateCw className="h-3 w-3" />90°</button>
            <button type="button" onClick={() => modifySelectedStroke('flipX')} className="rounded border border-slate-200 px-2 py-1 hover:border-[#7c1627] dark:border-slate-700" title="Flip H"><FlipHorizontal2 className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => modifySelectedStroke('flipY')} className="rounded border border-slate-200 px-2 py-1 hover:border-[#7c1627] dark:border-slate-700" title="Flip V"><FlipVertical2 className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => modifySelectedStroke('lock')} className={`flex items-center gap-0.5 rounded border px-2 py-1 ${selObj?.locked ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-200 dark:border-slate-700'}`}>
              {selObj?.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {selObj?.locked ? 'Unlock' : 'Lock'}
            </button>
            <button type="button" onClick={() => modifySelectedStroke('front')} className="rounded border border-slate-200 px-2 py-1 hover:border-[#7c1627] dark:border-slate-700">Front</button>
            <button type="button" onClick={() => modifySelectedStroke('back')} className="rounded border border-slate-200 px-2 py-1 hover:border-[#7c1627] dark:border-slate-700">Back</button>
            <button type="button" onClick={() => modifySelectedStroke('delete')} className="rounded border border-red-200 px-2 py-1 font-medium text-red-600 hover:bg-red-50 dark:border-red-900">Delete</button>
          </div>
        );
      })()}

      {/* All-in-One Draggable Fullscreen Floating Dock + Hide/Show Toggle */}
      {fullscreen && settings.floatingBar && fsDockHidden && (
        <div className="no-print fixed bottom-3 right-3 z-50 flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
          <button
            type="button"
            onClick={() => setFsDockHidden(false)}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#7c1627] px-3 text-xs font-bold text-white shadow hover:bg-[#61111e]"
            title="Show Present Toolbar"
          >
            <Eye className="h-4 w-4" />
            Show Tools
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex h-9 items-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
            title="Exit Present Mode (Esc)"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      )}

      {fullscreen && settings.floatingBar && !fsDockHidden && (
        <div
          style={
            fsBarPos
              ? { left: fsBarPos.x, top: fsBarPos.y, transform: 'none' }
              : { bottom: 14, left: '50%', transform: 'translateX(-50%)' }
          }
          onPointerMove={(e) => {
            if (!fsDragRef.current) return;
            setFsBarPos({
              x: Math.max(8, Math.min(window.innerWidth - 320, e.clientX - fsDragRef.current.dx)),
              y: Math.max(8, Math.min(window.innerHeight - 60, e.clientY - fsDragRef.current.dy)),
            });
          }}
          onPointerUp={() => (fsDragRef.current = null)}
          className="no-print fixed z-50 flex max-w-[97vw] flex-col items-center gap-2"
        >
          {/* Full Present Mode PEN STUDIO (Brush Type, Size, Opacity, Color Palette, Eyedropper, Shapes, Rough Style) */}
          {fsPenMenuOpen && (
            <div className="w-[min(95vw,660px)] space-y-2.5 rounded-2xl border border-slate-200 bg-white/95 p-3 text-xs shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Pen, Brush Size &amp; Color Studio
                </span>
                <button type="button" onClick={() => setFsPenMenuOpen(false)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Row 1: Brush Styles */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-12 text-[11px] font-semibold text-slate-500">Brush:</span>
                {(
                  [
                    ['pen', 'Pen'],
                    ['soft', 'Soft'],
                    ['calligraphy', 'Calligraphy'],
                    ['brush', 'Brush'],
                    ['highlighter', 'Highlight'],
                    ['glow', 'Glow'],
                  ] as Array<[ToolMode, string]>
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      mode === m
                        ? 'border-[#7c1627] bg-[#7c1627] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Row 2: Brush Size Slider + Touch Presets + Opacity */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-12 text-[11px] font-semibold text-slate-500">Size:</span>
                  <input
                    type="range"
                    min={1}
                    max={18}
                    value={strokeSize}
                    onChange={(e) => setStrokeSize(Number(e.target.value))}
                    className="w-28 accent-[#7c1627]"
                  />
                  <span className="w-8 font-mono text-[11px] font-bold">{strokeSize}px</span>
                  {[2, 4, 7, 11, 16].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setStrokeSize(sz)}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                        strokeSize === sz
                          ? 'border-[#7c1627] bg-[#fcf3f5] dark:bg-[#3a1a20]'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                      title={`${sz}px`}
                    >
                      <span
                        className="block rounded-full"
                        style={{
                          width: Math.max(4, Math.min(18, sz)),
                          height: Math.max(4, Math.min(18, sz)),
                          backgroundColor: color,
                        }}
                      />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">Opacity:</span>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={5}
                    value={Math.round(strokeOpacity * 100)}
                    onChange={(e) => setStrokeOpacity(Number(e.target.value) / 100)}
                    className="w-20 accent-[#7c1627]"
                  />
                  <span className="w-8 font-mono text-[10px]">{Math.round(strokeOpacity * 100)}%</span>
                </div>
              </div>

              {/* Row 3: Color Swatches + Custom Picker + Eyedropper */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-12 text-[11px] font-semibold text-slate-500">Color:</span>
                {(mode === 'glow' ? GLOW_COLORS.map((g) => g.hex) : [...PALETTE, ...(settings.customColors || [])]).map((cHex, i) => (
                  <button
                    key={`${cHex}-${i}`}
                    type="button"
                    onClick={() => setColor(cHex)}
                    className={`h-6 w-6 rounded-full border-2 transition ${
                      color === cHex ? 'scale-110 border-[#7c1627] ring-2 ring-[#7c1627]/30' : 'border-slate-300 dark:border-slate-600'
                    }`}
                    style={{
                      backgroundColor: cHex,
                      boxShadow: mode === 'glow' ? `0 0 8px ${cHex}` : undefined,
                    }}
                    title={cHex}
                  />
                ))}
                <label className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[10px] font-semibold hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800">
                  <Palette className="h-3.5 w-3.5" /> Pick
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => {
                      setColor(e.target.value);
                      handleSaveCustomColor(e.target.value);
                    }}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
                <button
                  type="button"
                  onClick={pickEyedropperColor}
                  className="flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[10px] font-semibold hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800"
                  title="Eyedropper (pick color from screen)"
                >
                  <Pipette className="h-3.5 w-3.5" /> Dropper
                </button>
              </div>

              {/* Row 4: Fill, Sketchy/Rough (Excalidraw), Auto-Shape (Xournal++) */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-slate-500">Fill:</span>
                {['transparent', '#fef08a', '#bfdbfe', '#bbf7d0', '#fecaca', '#e9d5ff', '#ffffff'].map((fc) => (
                  <button
                    key={fc}
                    type="button"
                    onClick={() => setFillColor(fc)}
                    className={`h-5 w-5 rounded border ${
                      fillColor === fc ? 'scale-110 border-[#7c1627] ring-1 ring-[#7c1627]' : 'border-slate-300'
                    }`}
                    style={{
                      background:
                        fc === 'transparent'
                          ? 'repeating-linear-gradient(45deg,#eee,#eee 3px,#fff 3px,#fff 6px)'
                          : fc,
                    }}
                    title={fc === 'transparent' ? 'No fill' : fc}
                  />
                ))}
                <div className="ml-auto flex items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-bold dark:border-slate-700 dark:bg-slate-800" title="Choose Normal Freehand Writing or Smart Auto-Shape">
                  <button
                    type="button"
                    onClick={() => updateSettings({ ...settings, autoShape: false })}
                    className={`px-2 py-1 transition ${
                      !settings.autoShape
                        ? 'bg-[#7c1627] text-white'
                        : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300'
                    }`}
                  >
                    Normal Pen
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ ...settings, autoShape: true })}
                    className={`px-2 py-1 transition ${
                      settings.autoShape
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300'
                    }`}
                  >
                    Smart Shape
                  </button>
                </div>
                <button
                  type="button"
                  onClick={toggleCircleGame}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                    circleGameActive
                      ? 'border-amber-500 bg-amber-400 text-slate-950'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                  title="Perfect Circle % Game: draw a freehand circle to get your score"
                >
                  ◯% {circleGameActive ? 'ON' : 'Game'}
                </button>
                <button
                  type="button"
                  onClick={() => setRoughStyle((v) => !v)}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-semibold ${
                    roughStyle
                      ? 'border-[#7c1627] bg-[#7c1627] text-white'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  Sketchy
                </button>
              </div>

              {/* Row 5: Quick Shape Picker when Shape tool is selected */}
              {mode === 'shape' && (
                <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                  <span className="mr-1 text-[11px] font-semibold text-slate-500">Shape:</span>
                  {(
                    [
                      ['line', 'Line'],
                      ['arrow', 'Arrow'],
                      ['darrow', '⇄'],
                      ['dotted', 'Dotted'],
                      ['wave', 'Wave'],
                      ['rect', 'Rect'],
                      ['circle', 'Circle'],
                      ['ellipse', 'Ellipse'],
                      ['tri', '△'],
                      ['rtri', '∟'],
                      ['para', '▱'],
                      ['trap', 'Trap'],
                      ['star', '⭐'],
                    ] as Array<[ShapeKind, string]>
                  ).map(([sk, sl]) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => setShape(sk)}
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                        shape === sk
                          ? 'border-[#7c1627] bg-[#7c1627] text-white'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {sl}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Glow Color Bar inside Present Mode when Glow is active and Pen Studio is closed */}
          {mode === 'glow' && !fsPenMenuOpen && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 text-[11px] shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
              <span className="font-semibold text-amber-600 dark:text-amber-300">Glow:</span>
              {GLOW_COLORS.map((gc) => (
                <button
                  key={gc.hex}
                  type="button"
                  onClick={() => setColor(gc.hex)}
                  className={`h-5 w-5 rounded-full border-2 ${
                    color === gc.hex ? 'scale-110 border-slate-900 dark:border-white' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: gc.hex, boxShadow: `0 0 8px ${gc.hex}` }}
                  title={gc.label}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value);
                  handleSaveCustomColor(e.target.value);
                }}
                className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
              />
            </div>
          )}

          {/* Clean Tabbed Present Mode Drawer */}
          {fsDrawerOpen && (
            <div className="w-[min(94vw,640px)] overflow-hidden rounded-2xl border border-slate-200 bg-white/97 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/97">
              <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['insert', 'Insert'],
                      ['labs', 'Labs & AI'],
                      ['fun', 'Tools & Games'],
                      ['pages', `Pages (${subjectItems.length})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFsDrawerTab(id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        fsDrawerTab === id
                          ? 'bg-[#7c1627] text-white'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setFsDrawerOpen(false)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-3 text-xs">
                {fsDrawerTab === 'insert' && (
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Pages &amp; Text
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {([
                          ['Blank Page', <FilePlus2 className="h-3.5 w-3.5 shrink-0 text-[#7c1627] dark:text-[#f1a7b3]" />, () => { handleCreateNote(); setFsDrawerOpen(false); }],
                          ['Type Anywhere', <Type className="h-3.5 w-3.5 shrink-0 text-[#7c1627] dark:text-[#f1a7b3]" />, () => { setMode('type'); setFsDrawerOpen(false); }],
                          ['Handwriting OCR', <ScanText className="h-3.5 w-3.5 shrink-0 text-[#7c1627] dark:text-[#f1a7b3]" />, () => { handleRunOcr(); setFsDrawerOpen(false); }],
                        ] as Array<[string, React.ReactNode, () => void]>).map(([label, icon, fn]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={fn}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left font-semibold text-slate-800 transition hover:border-[#7c1627] hover:bg-[#fcf3f5] hover:text-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            {icon}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Media &amp; Diagrams
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {([
                          ['Image (FG/BG)', <ImageIcon className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />, () => { fileInputRef.current?.click(); setFsDrawerOpen(false); }],
                          ['BG Image', <Layers className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />, () => { bgImageInputRef.current?.click(); setFsDrawerOpen(false); }],
                          ['Web Images', <Search className="h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-300" />, () => { setLabPanel('imgsearch'); setFsDrawerOpen(false); }],
                          ['Flowchart', <GitBranch className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />, () => { setLabPanel('flowchart'); setFsDrawerOpen(false); }],
                          ['Table', <Table2 className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />, () => { setLabPanel('table'); setFsDrawerOpen(false); }],
                          ['3D Figure', <Box className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-purple-400" />, () => { setFigure3dOpen(true); setFsDrawerOpen(false); }],
                          ['Mind Map', <Network className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />, () => { handleCreateMindMap(); setFsDrawerOpen(false); }],
                          ['Sticky Note', <StickyNote className="h-3.5 w-3.5 shrink-0 text-amber-500" />, () => { setLabPanel('sticky'); setFsDrawerOpen(false); }],
                        ] as Array<[string, React.ReactNode, () => void]>).map(([label, icon, fn]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={fn}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left font-semibold text-slate-800 transition hover:border-[#7c1627] hover:bg-[#fcf3f5] hover:text-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            {icon}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Quiz &amp; Stickers
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {([
                          ['Dynamic MCQ', <ListChecks className="h-3.5 w-3.5 shrink-0 text-[#7c1627] dark:text-[#f1a7b3]" />, () => { setMcqInitialView('edit'); setLabPanel('mcq'); setFsDrawerOpen(false); }],
                          ['PDF/Word/Img MCQ', <FileUp className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />, () => { setMcqInitialView('test'); setLabPanel('mcq'); setFsDrawerOpen(false); }],
                          ['Emoji Sticker', <Smile className="h-3.5 w-3.5 shrink-0 text-amber-500" />, () => { setLabPanel('emoji'); setFsDrawerOpen(false); }],
                        ] as Array<[string, React.ReactNode, () => void]>).map(([label, icon, fn]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={fn}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left font-semibold text-slate-800 transition hover:border-[#7c1627] hover:bg-[#fcf3f5] hover:text-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            {icon}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/50">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        <Columns2 className="h-3.5 w-3.5" />
                        Split Screen Layout
                      </span>
                      <div className="flex gap-1">
                        {([1, 2, 3] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => { setSplitCount(cnt); setFsDrawerOpen(false); }}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              splitCount === cnt
                                ? 'bg-[#7c1627] text-white'
                                : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                            }`}
                          >
                            {cnt} Screen{cnt > 1 ? 's' : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {fsDrawerTab === 'labs' && (
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        AI Helpers
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {([
                          ['AI Check', <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />, () => { setAiTab('check'); setAiOpen(true); setFsDrawerOpen(false); }],
                          ['Translate EN↔BN', <Languages className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />, () => { setAiTab('translate'); setAiOpen(true); setFsDrawerOpen(false); }],
                          ['Q→Diagram', <Wand2 className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-purple-400" />, () => { setAiTab('diagram'); setAiOpen(true); setFsDrawerOpen(false); }],
                          ['Math Solver', <Sigma className="h-3.5 w-3.5 shrink-0 text-[#7c1627] dark:text-[#f1a7b3]" />, () => { setMathSolverOpen(true); setFsDrawerOpen(false); }],
                          ['Summary / Quiz', <BookOpen className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />, () => { setSummaryQuizOpen(true); setFsDrawerOpen(false); }],
                          ['Voice Studio', <Mic className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />, () => { setLabPanel('voice'); setFsDrawerOpen(false); }],
                        ] as Array<[string, React.ReactNode, () => void]>).map(([label, icon, fn]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={fn}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left font-semibold text-slate-800 transition hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            {icon}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Science, Math &amp; ICT Labs
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {([
                          ['ICT Logic Lab', <Code2 className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />, () => { setLabPanel('code'); setFsDrawerOpen(false); }],
                          ['Periodic + 1s 2s', <Atom className="h-3.5 w-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" />, () => { setLabPanel('periodic'); setFsDrawerOpen(false); }],
                          ['Formulas + Google', <FlaskConical className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />, () => { setLabPanel('formulas'); setFsDrawerOpen(false); }],
                          ['Auto Graph', <LineChart className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />, () => { handleAutoGraph(); setFsDrawerOpen(false); }],
                          ['fx-991EX Calc', <Calculator className="h-3.5 w-3.5 shrink-0 text-[#7c1627] dark:text-[#f1a7b3]" />, () => { setCalcOpen(true); setFsDrawerOpen(false); }],
                          ['On-Screen Keyboard', <Keyboard className="h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-300" />, () => { setOskOpen((v) => !v); setFsDrawerOpen(false); }],
                        ] as Array<[string, React.ReactNode, () => void]>).map(([label, icon, fn]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={fn}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left font-semibold text-slate-800 transition hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            {icon}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Devices &amp; Theme
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {([
                          ['Phone QR Remote', <QrCode className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />, () => { setPhoneRemoteOpen(true); setFsDrawerOpen(false); }],
                          ['Live Board Share', <Radio className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />, () => { setLiveBoardOpen(true); setFsDrawerOpen(false); }],
                          [settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode', settings.theme === 'dark' ? <SunMedium className="h-3.5 w-3.5 shrink-0 text-amber-400" /> : <Moon className="h-3.5 w-3.5 shrink-0 text-slate-600" />, () => { updateSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' }); }],
                        ] as Array<[string, React.ReactNode, () => void]>).map(([label, icon, fn]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={fn}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left font-semibold text-slate-800 transition hover:border-[#7c1627] hover:bg-[#fcf3f5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            {icon}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-800 dark:bg-emerald-950/30">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                        <GraduationCap className="h-4 w-4" />
                        Tutor Tracker {activeBatchName ? `· ${activeBatchName}` : ''}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => { openTutorTracker('students', true); setFsDrawerOpen(false); }}
                          className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-100 dark:bg-slate-900 dark:text-emerald-300"
                        >
                          <UserPlus className="h-3 w-3" />
                          Student
                        </button>
                        <button
                          type="button"
                          onClick={() => { openTutorTracker('students', false); setFsDrawerOpen(false); }}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          Open Tracker
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {fsDrawerTab === 'fun' && (
                  <div className="space-y-3">
                    {/* Featured Circle % Game Card inside Present Mode */}
                    <button
                      type="button"
                      onClick={() => { toggleCircleGame(); setFsDrawerOpen(false); }}
                      className={`flex w-full items-center justify-between rounded-xl border-2 px-3.5 py-2.5 text-left transition ${
                        circleGameActive
                          ? 'border-amber-500 bg-amber-100 text-amber-950 dark:bg-amber-950/50 dark:text-amber-100'
                          : 'border-amber-300 bg-amber-50/70 text-slate-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/30 dark:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <CircleDot className="h-5 w-5 text-amber-600" />
                        <div>
                          <div className="text-xs font-extrabold">
                            Perfect Circle % Game — {circleGameActive ? 'ACTIVE (Tap to Stop)' : 'Tap to Play'}
                          </div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-300">
                            Draw a freehand circle on the board to unlock New Best achievements!
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950">
                        <Trophy className="h-3.5 w-3.5" />
                        Best {circleBestScore}%
                      </div>
                    </button>

                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Geometry Instruments
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                        {([
                          ['Ruler', <Ruler className="h-3.5 w-3.5 shrink-0 text-amber-600" />, () => toggleFloatingTool('ruler')],
                          ['Protractor', <Compass className="h-3.5 w-3.5 shrink-0 text-sky-600" />, () => toggleFloatingTool('protractor')],
                          ['Compass', <CircleDot className="h-3.5 w-3.5 shrink-0 text-indigo-600" />, () => toggleFloatingTool('compass')],
                          ['Set 30°', <Triangle className="h-3.5 w-3.5 shrink-0 text-emerald-600" />, () => toggleFloatingTool('set30')],
                          ['Set 45°', <Triangle className="h-3.5 w-3.5 shrink-0 text-teal-600" />, () => toggleFloatingTool('set45')],
                        ] as Array<[string, React.ReactNode, () => void]>).map(([label, icon, fn]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={fn}
                            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-left font-semibold text-slate-800 transition hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            {icon}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Presentation Utilities
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {([
                          ['Curtain', <EyeOff className="h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-300" />, () => { toggleFloatingTool('cover'); setFsDrawerOpen(false); }],
                          ['Magnifier', <ZoomIn className="h-3.5 w-3.5 shrink-0 text-blue-600" />, () => toggleFloatingTool('magnifier')],
                          ['Spotlight', <SunMedium className="h-3.5 w-3.5 shrink-0 text-amber-500" />, () => toggleFloatingTool('spotlight')],
                          ['Clock / Timer', <Clock className="h-3.5 w-3.5 shrink-0 text-[#7c1627] dark:text-[#f1a7b3]" />, () => toggleFloatingTool('timer')],
                          ['Eyedropper', <Pipette className="h-3.5 w-3.5 shrink-0 text-purple-600" />, () => { pickEyedropperColor(); setFsDrawerOpen(false); }],
                          ['Screen Share', <Monitor className="h-3.5 w-3.5 shrink-0 text-indigo-600" />, () => { toggleDesktopShare(); setFsDrawerOpen(false); }],
                          [isRecording ? 'Stop Rec' : 'Record', <Video className={`h-3.5 w-3.5 shrink-0 ${isRecording ? 'text-white' : 'text-red-600'}`} />, () => { toggleScreenRecord(); setFsDrawerOpen(false); }],
                        ] as Array<[string, React.ReactNode, () => void]>).map(([label, icon, fn]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={fn}
                            className={`flex items-center gap-1.5 rounded-xl border px-2 py-2 text-left font-semibold transition ${
                              label === 'Stop Rec'
                                ? 'border-red-500 bg-red-600 text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {icon}
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => { setLabPanel('help'); setFsDrawerOpen(false); }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#7c1627] dark:border-slate-700 dark:text-slate-300"
                      >
                        Help &amp; Tour
                      </button>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => { handleClearActiveInk(); setFsDrawerOpen(false); }}
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                        >
                          Clear Ink
                        </button>
                        <button
                          type="button"
                          onClick={() => { handleClearAllOnPage(); setFsDrawerOpen(false); }}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                        >
                          Clear Page
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {fsDrawerTab === 'pages' && (() => {
                  const visiblePages = fsPagesAllSubjects ? items : subjectItems;
                  return (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            {fsPagesAllSubjects ? `All Subjects (${visiblePages.length})` : `${subject} (${visiblePages.length})`}
                          </span>
                          <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-800">
                            <button
                              type="button"
                              onClick={() => setFsPagesAllSubjects(false)}
                              className={`rounded px-1.5 py-0.5 ${
                                !fsPagesAllSubjects
                                  ? 'bg-[#7c1627] text-white'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              This Subject
                            </button>
                            <button
                              type="button"
                              onClick={() => setFsPagesAllSubjects(true)}
                              className={`rounded px-1.5 py-0.5 ${
                                fsPagesAllSubjects
                                  ? 'bg-[#7c1627] text-white'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              All
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            handleCreateNote();
                            setFsDrawerOpen(false);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-[#7c1627] px-2 py-1 text-[10.5px] font-bold text-white hover:bg-[#61111e]"
                        >
                          <Plus className="h-3 w-3" />
                          New Page
                        </button>
                      </div>

                      <div className="thin-scroll grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                        {visiblePages.map((it, idx) => {
                          const isCurrent = it.id === activeItem?.id;
                          const isConfirming = confirmDeleteId === it.id;
                          return (
                            <div
                              key={it.id}
                              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] transition ${
                                isCurrent
                                  ? 'border-[#7c1627] bg-[#7c1627] text-white shadow-xs'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#7c1627]/60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  if (it.subj && it.subj !== subject) {
                                    setSubject(it.subj);
                                  }
                                  setActiveId(it.id);
                                  setSelectedStrokeId(null);
                                  setSelectedStrokeIds([]);
                                  setFsDrawerOpen(false);
                                }}
                                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                              >
                                <span
                                  className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                    isCurrent
                                      ? 'bg-white/20 text-white'
                                      : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {idx + 1} · {it.type}
                                </span>
                                <span className="truncate font-medium">
                                  {it.title || 'Untitled'}
                                </span>
                                {fsPagesAllSubjects && (
                                  <span
                                    className={`ml-auto shrink-0 text-[9px] ${
                                      isCurrent ? 'text-white/80' : 'text-slate-400'
                                    }`}
                                  >
                                    {it.subj}
                                  </span>
                                )}
                              </button>

                              {isConfirming ? (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteItem(it.id);
                                      notify(`Deleted "${it.title || 'Page'}"`);
                                    }}
                                    className="rounded bg-red-600 px-1.5 py-0.5 text-[9.5px] font-bold text-white hover:bg-red-700"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConfirmDeleteId(null);
                                    }}
                                    className={`rounded px-1 py-0.5 text-[9.5px] font-semibold ${
                                      isCurrent
                                        ? 'bg-white/20 text-white'
                                        : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(it.id);
                                    window.setTimeout(
                                      () => setConfirmDeleteId((c) => (c === it.id ? null : c)),
                                      4000
                                    );
                                  }}
                                  className={`shrink-0 rounded p-1 transition ${
                                    isCurrent
                                      ? 'text-white/80 hover:bg-white/20 hover:text-white'
                                      : 'text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40'
                                  }`}
                                  title="Delete this page"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {activeItem?.type === 'note' && (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-3 pb-2.5 pt-2 text-[11px] dark:border-slate-800">
                  <span className="font-semibold text-slate-500">BG:</span>
                  {[...SOLID_BACKGROUNDS, ...GRADIENT_BACKGROUNDS.slice(0, 3)].map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => applyPageBackground(bg.value, bg.kind, bg.dark)}
                      className={`h-5 w-7 rounded border transition ${
                        activeItem.bgColor === bg.value
                          ? 'scale-110 border-[#7c1627] ring-1 ring-[#7c1627]'
                          : 'border-slate-300'
                      }`}
                      style={{ background: bg.preview }}
                      title={bg.label}
                    />
                  ))}
                  <input
                    type="color"
                    value={activeItem.bgKind === 'solid' && activeItem.bgColor?.startsWith('#') ? activeItem.bgColor : '#ffffff'}
                    onChange={(e) => {
                      const hex = e.target.value;
                      const r = parseInt(hex.slice(1, 3), 16) || 255;
                      const g = parseInt(hex.slice(3, 5), 16) || 255;
                      const b = parseInt(hex.slice(5, 7), 16) || 255;
                      const dark = (0.299 * r + 0.587 * g + 0.114 * b) < 128;
                      applyPageBackground(hex, 'solid', dark);
                    }}
                    className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                    title="Pick Custom Background Color"
                  />
                  <span className="ml-2 font-semibold text-slate-500">Grid:</span>
                  <select
                    value={activeItem.tpl || 'grid'}
                    onChange={(e) => updateItem({ ...activeItem, tpl: e.target.value as PaperTemplate })}
                    className="h-7 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {Object.entries(PAPER_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Slim Single-Row Primary Present Dock (never wraps to 2 messy lines) */}
          <div className="thin-scroll flex max-w-[97vw] flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap rounded-2xl border border-slate-200 bg-white/95 px-2 py-1.5 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
            <div
              onPointerDown={(e) => {
                const r = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect();
                e.currentTarget.setPointerCapture(e.pointerId);
                fsDragRef.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
              }}
              className="flex h-9 w-4 shrink-0 cursor-move items-center justify-center text-slate-400"
              title="Drag toolbar"
            >
              <GripVertical className="h-4 w-4" />
            </div>

            <button
              type="button"
              onClick={() => setFsPageRailOpen((v) => !v)}
              className={`flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition ${
                fsPageRailOpen
                  ? 'bg-[#fcf3f5] text-[#7c1627] ring-1 ring-[#7c1627]/30 dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
              title="Toggle Left Page Previews"
            >
              <Layers className="h-4 w-4" />
              <span className="tabular-nums font-mono">{Math.max(1, subjectItems.findIndex((i) => i.id === activeItem?.id) + 1)}/{Math.max(1, subjectItems.length)}</span>
            </button>

            <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

            {(
              [
                ['select', <MousePointer2 key="sel" className="h-4 w-4" />, 'Select / Drag-Box Handwriting → Text'],
                ['pen', <PenTool key="p" className="h-4 w-4" />, t.pen],
                ['glow', <SunMedium key="g" className="h-4 w-4" />, 'Glow Highlighter'],
                ['shape', <Shapes key="sh" className="h-4 w-4" />, 'Shapes'],
                ['laser', <CircleDot key="l" className={`h-4 w-4 ${mode === 'laser' ? 'text-white' : 'text-red-600'}`} />, t.laser],
              ] as Array<[ToolMode, React.ReactNode, string]>
            ).map(([m, icon, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  if (m === 'shape') setFsPenMenuOpen(true);
                  setMode(m);
                }}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  mode === m ? 'bg-[#7c1627] text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={lbl}
              >
                {icon}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                if (mode === 'eraser')
                  setEraserMode((em) =>
                    em === 'stroke' ? 'pixel' : em === 'pixel' ? 'area' : 'stroke'
                  );
                else setMode('eraser');
              }}
              className={`flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-medium ${
                mode === 'eraser' ? 'bg-[#7c1627] text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Tap again to switch Stroke / Pixel / Area eraser"
            >
              <Eraser className="h-4 w-4" />
              {mode === 'eraser' && (
                <span>{eraserMode === 'area' ? 'Area' : eraserMode === 'pixel' ? 'Pix' : 'Strk'}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setFsPenMenuOpen((v) => !v);
                setFsDrawerOpen(false);
              }}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-bold transition ${
                fsPenMenuOpen
                  ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
              }`}
              title="Pen Brush, Size, Color & Shape"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-slate-400"
                style={{ backgroundColor: color }}
              />
              <span className="font-mono text-[10px]">{strokeSize}px</span>
            </button>

            {isRecording && (
              <button
                type="button"
                onClick={toggleScreenRecord}
                className="flex h-9 shrink-0 items-center gap-1 rounded-lg bg-red-600 px-2 text-[11px] font-bold text-white hover:bg-red-700"
                title="Stop & save recording"
              >
                <Square className="h-3 w-3 fill-white" /> REC
              </button>
            )}

            <button
              type="button"
              onClick={handleUndo}
              disabled={!undoStack.length}
              className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 disabled:opacity-35 dark:hover:bg-slate-800"
              title={`${t.undo} (Ctrl+Z)`}
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!redoStack.length}
              className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 disabled:opacity-35 dark:hover:bg-slate-800"
              title={`${t.redo} (Ctrl+Y)`}
            >
              <Redo2 className="h-4 w-4" />
            </button>

            <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

            <button
              type="button"
              onClick={() => stepPage(-1)}
              className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Previous Page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleCreateNote}
              className="flex h-9 shrink-0 items-center gap-0.5 rounded-lg bg-[#7c1627] px-2.5 text-xs font-semibold text-white hover:bg-[#61111e]"
              title="New Page"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Page</span>
            </button>
            <button
              type="button"
              onClick={() => stepPage(1)}
              className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Next Page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

            <button
              type="button"
              onClick={() => {
                setFsDrawerOpen((v) => !v);
                setFsPenMenuOpen(false);
              }}
              className={`flex h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                fsDrawerOpen
                  ? 'bg-[#7c1627] text-white'
                  : 'bg-[#fcf3f5] text-[#7c1627] hover:bg-[#f7e1e6] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
              }`}
              title="All Tools, AI Labs, Games & Pages"
            >
              <MoreHorizontal className="h-4 w-4" />
              <span>Tools</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFsDockHidden(true);
                setFsDrawerOpen(false);
                setFsPenMenuOpen(false);
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#7c1627] hover:text-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Hide Toolbar"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="flex h-9 shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
              title="Exit Present Mode (Esc)"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Geometry & Presentation Tools */}
      <FloatingTools
        activeTools={floatingTools}
        onCloseTool={(tool) => setFloatingTools((prev) => prev.filter((x) => x !== tool))}
        onDrawCompassCircle={handleDrawCompassCircle}
        onDrawGeometry={handleDrawGeometry}
        zoom={zoom}
        onZoomChange={setZoom}
      />

      {/* Subject & Utility Panels */}
      {labPanel === 'formulas' && (
        <FormulaLibrary
          initialSubject={subject}
          onInsertText={insertTextIntoActive}
          onInsertStamp={insertStampToActive}
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'code' && (
        <IctCodeLab
          onInsertStamp={insertStampToActive}
          onInsertText={insertTextIntoActive}
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'imgsearch' && (
        <ImageSearchModal
          onSelectImage={(url, title) => setPendingImage({ url, fileName: title })}
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'google' && (
        <GoogleSearchModal
          subject={subject}
          onInsertText={insertTextIntoActive}
          onInsertStamp={insertStampToActive}
          onSelectImage={(url, title) => setPendingImage({ url, fileName: title })}
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'table' && (
        <TableInsertModal
          onInsertStamp={insertStampToActive}
          onInsertText={insertTextIntoActive}
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'mcq' && (
        <McqBoardModal
          pageText={activeItem?.text || ''}
          initialView={mcqInitialView}
          onInsertStamp={insertStampToActive}
          onLiveRoomChange={(url, q) => {
            setLastMcqUrl(url);
            setLastMcqQuestion(q);
          }}
          onShareToBatch={(url, q) => {
            setLastMcqUrl(url);
            setLastMcqQuestion(q);
            setLabPanel(null);
            setMcqInitialView('edit');
            openTutorTracker('mcq', false);
          }}
          onClose={() => {
            setLabPanel(null);
            setMcqInitialView('edit');
          }}
        />
      )}
      {labPanel === 'emoji' && (
        <EmojiPickerModal
          onStampEmoji={insertStampToActive}
          onInsertText={insertTextIntoActive}
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'help' && (
        <HelpTourModal
          lang={settings.lang}
          guides={
            [
              {
                id: 'present-controls',
                title: 'Present Mode: Undo, Redo, Hide/Show Toolbar & Exit',
                titleBn: 'Present মোড: Undo, Redo, টুলবার Hide/Show ও Exit',
                keywords: ['present', 'fullscreen', 'undo', 'redo', 'hide', 'show', 'toolbar', 'dock', 'exit'],
                steps: [
                  'Both Undo (↩) and Redo (↪) buttons are always right on the Present Mode dock.',
                  'Click Hide to tuck the entire toolbar away into a tiny corner pill (Show Tools / Exit) for a clean full-screen board.',
                  'Tap Show Tools anytime to bring all controls back, or press Exit / Esc to leave Present Mode.',
                ],
                stepsBn: [
                  'Present মোডের নিচের বারে Undo (↩) ও Redo (↪) দুটি বাটনই পাশাপাশি আছে।',
                  'বোর্ড একদম ফাঁকা রাখতে Hide বাটনে ক্লিক করুন — সব টুল ছোট একটি Show Tools / Exit বাটনে লুকিয়ে যাবে।',
                  'আবার টুল আনতে Show Tools চাপুন, আর বের হতে Exit বা কীবোর্ডের Esc চাপুন।',
                ],
                actionLabel: 'Enter Present Mode',
                actionLabelBn: 'Present চালু করুন',
                targetAction: () => { if (!fullscreen) toggleFullscreen(); },
              },
              {
                id: 'back-to-desktop',
                title: 'How to Go Back to Windows Desktop',
                titleBn: 'ডেস্কটপে (Windows/PC) কীভাবে ফিরে যাবেন',
                keywords: ['desktop', 'back', 'exit', 'windows', 'pc', 'minimize', 'alt', 'tab', 'esc', 'share'],
                steps: [
                  'First click Exit (or press Esc) to leave Fullscreen Present Mode.',
                  'To switch to your Windows Desktop or another app, press Alt+Tab or Win+D (or click Minimize).',
                  'During Live Desktop Share, click the red "← Back to Whiteboard" button to return inside the whiteboard.',
                ],
                stepsBn: [
                  'Present মোড থেকে বের হতে নিচের ডানদিকে Exit বাটন ক্লিক করুন অথবা কীবোর্ডে Esc চাপুন।',
                  'সরাসরি কম্পিউটারের Desktop স্ক্রিনে যেতে কীবোর্ডে Win + D চাপুন অথবা অন্য অ্যাপে যেতে Alt + Tab চাপুন।',
                  'Desktop Live শেয়ার চালু থাকলে লাল "← Back to Whiteboard" বাটনে ক্লিক করে বোর্ডে ফিরে আসুন।',
                ],
                actionLabel: 'Toggle Desktop Share',
                actionLabelBn: 'ডেস্কটপ শেয়ার করুন',
                targetAction: () => toggleDesktopShare(),
              },
              {
                id: 'bangla-kb',
                title: 'Full বাংলা / English / Math On-Screen Keyboard',
                titleBn: 'পূর্ণাঙ্গ বাংলা, English ও Math অন-স্ক্রিন কীবোর্ড',
                keywords: ['keyboard', 'bangla', 'bengali', 'type', 'typing', 'যুক্তবর্ণ', 'osk', 'math'],
                steps: [
                  'Click the Keyboard icon in the header or Present Mode dock — it opens directly in বাংলা.',
                  'Includes স্বরবর্ণ, কার/হসন্ত (্), ব্যঞ্জনবর্ণ, ready যুক্তবর্ণ (ক্ষ, জ্ঞ, প্র, ত্র, স্ত…), বাংলা সংখ্যা (০–৯), Space, Enter & Delete.',
                  'Switch tabs anytime to EN or Math / Sci symbols, and drag the top bar to move it anywhere.',
                ],
                stepsBn: [
                  'উপরে বা Present বারে Keyboard আইকনে ক্লিক করুন — সরাসরি বাংলা কীবোর্ড খুলবে।',
                  'এতে স্বরবর্ণ, কার/হসন্ত (্), পূর্ণ ব্যঞ্জনবর্ণ, রেডি যুক্তবর্ণ (ক্ষ, জ্ঞ, প্র, ত্র, স্ত…), ০–৯, স্পেস, Enter ও মুছুন বাটন আছে।',
                  'প্রয়োজনে EN বা Math/Sci ট্যাবে যান এবং উপরের বার ধরে যেকোনো পাশে সরিয়ে নিন।',
                ],
                actionLabel: 'Open বাংলা Keyboard',
                actionLabelBn: 'বাংলা কীবোর্ড খুলুন',
                targetAction: () => setOskOpen(true),
              },
              {
                id: 'split-screen',
                title: 'Multi-Pane Split Screen (1x / 2x / 3x)',
                titleBn: 'একসাথে ২ বা ৩টি স্ক্রিন (Split 1x / 2x / 3x)',
                keywords: ['split', 'screen', 'dual', 'multi', '2x', '3x', 'pane', 'board', 'side'],
                steps: [
                  'Click 1x, 2x, or 3x in the top toolbar or Present Mode dock to show 1, 2, or 3 boards side by side.',
                  'Each extra pane can switch independently between Scratch Board (Grid / Blank / Dark with Undo & Clear) or any saved Lesson Page.',
                ],
                stepsBn: [
                  'উপরে বা Present ডকে 1x / 2x / 3x বাটনে ক্লিক করে একসাথে ১, ২ বা ৩টি বোর্ড আনুন।',
                  'প্রতিটি অতিরিক্ত স্ক্রিনে আলাদাভাবে Scratch Board (লিখার জন্য) অথবা যেকোনো সেভ করা পেজ খুলতে পারবেন।',
                ],
                actionLabel: 'Try 2x Split',
                actionLabelBn: '২টি স্ক্রিন খুলুন',
                targetAction: () => setSplitCount(2),
              },
              {
                id: 'geometry',
                title: 'Interactive Geometry Instruments (Draw Directly)',
                titleBn: 'জ্যামিতি যন্ত্র দিয়ে সরাসরি আঁকা',
                keywords: ['geometry', 'ruler', 'scale', 'compass', 'protractor', 'chada', 'angle', 'circle', 'triangle', 'set square'],
                steps: [
                  'Open Instruments (or Present → Add / Tools) to show Ruler, Protractor (চাঁদা), Compass, or 30°/45° Set Squares.',
                  'Use Draw Line on the Ruler, angle slider + Draw Angle on the Protractor, Circle/Half Arc on the Compass, and Stamp Triangle on Set Squares.',
                ],
                stepsBn: [
                  'Instruments থেকে স্কেল, চাঁদা, কম্পাস বা ৩০°/৪৫° সেট স্কয়ার আনুন।',
                  'স্কেলে Draw Line, চাঁদায় অ্যাঙ্গেল সেট করে Draw Angle, কম্পাসে Circle/Arc এবং সেট স্কয়ারে ত্রিভুজ সরাসরি আঁকুন।',
                ],
                actionLabel: 'Open Compass',
                actionLabelBn: 'কম্পাস খুলুন',
                targetAction: () => toggleFloatingTool('compass'),
              },
              {
                id: 'curtain',
                title: 'Animated Curtain (পর্দা) — Designs & Colors',
                titleBn: 'অ্যানিমেটেড পর্দা — ডিজাইন, রঙ ও লেখা পরিবর্তন',
                keywords: ['curtain', 'cover', 'porda', 'reveal', 'animation', 'color', 'design', 'stage'],
                steps: [
                  'Open Curtain Reveal (পর্দা) to cover the screen before revealing a lesson or answer.',
                  'Tap Style/Color at the bottom to pick Velvet Stage, Spotlight, Frosted Glass, or Roll Shade, choose colors, and edit the curtain title.',
                ],
                stepsBn: [
                  'পর্দা (Curtain Reveal) চালু করে পেজ ঢেকে অ্যানিমেশনে ওপেন করুন।',
                  'নিচের স্টাইল বাটনে Velvet Stage, Spotlight, Frosted Glass বা Roll Shade ডিজাইন, রঙ ও শিরোনাম পরিবর্তন করুন।',
                ],
                actionLabel: 'Show Curtain',
                actionLabelBn: 'পর্দা খুলুন',
                targetAction: () => toggleFloatingTool('cover'),
              },
              {
                id: 'ict',
                title: 'ICT Logic Gates, Circuit Diagrams & Auto-Run',
                titleBn: 'ICT লজিক গেট, সার্কিট ডায়াগ্রাম ও Auto-Run',
                keywords: ['logic', 'gate', 'and', 'or', 'circuit', 'adder', 'encoder', 'decoder', 'mux', 'flipflop', 'clock', 'truth table', '2s complement', 'binary'],
                steps: [
                  'Open ICT Lab — it starts with the AND Gate circuit (5V battery + switches + glowing LED) running live.',
                  'Switch between Both / Circuit / IEEE Gate views, pause or run Auto Clock, or type any gate/expression like A.B + C\'.',
                  'Use the 2\'s Comp & Bin tab for signed complement and binary add/sub.',
                ],
                stepsBn: [
                  'ICT বাটনে ক্লিক করুন — AND গেটের সার্কিট ডায়াগ্রাম (ব্যাটারি, সুইচ ও LED) অটো চালু হবে।',
                  'Both / Circuit / IEEE Gate ভিউ বদলান, Auto Clock চালান বা যেকোনো এক্সপ্রেশন (A.B + C\') লিখুন।',
                  '2\'s Comp & Bin ট্যাবে 2\'s Complement ও বাইনারি যোগ/বিয়োগ করুন।',
                ],
                actionLabel: 'Open ICT Lab',
                actionLabelBn: 'ICT ল্যাব খুলুন',
                targetAction: () => setLabPanel('code'),
              },
              {
                id: 'graph',
                title: 'Math Graphing & One-Tap Remove Graph',
                titleBn: 'ম্যাথ গ্রাফ আঁকা ও গ্রাফ মুছে ফেলা',
                keywords: ['graph', 'math', 'equation', 'plot', 'axes', 'delete', 'remove', 'erase'],
                steps: [
                  'Write an equation (e.g., y = x^2 - 4) and tap the Graph icon to plot it straight onto the board.',
                  'To remove a graph anytime, click Del Graph / Remove Graph or erase it with the Eraser tool.',
                ],
                stepsBn: [
                  'পেজে সমীকরণ (যেমন y = x^2 - 4) লিখে Graph আইকনে চাপলেই বোর্ডে গ্রাফ বসে যাবে।',
                  'গ্রাফ কাটতে Del Graph বাটন চাপুন অথবা Eraser দিয়ে মুছে ফেলুন।',
                ],
                actionLabel: 'Open Graph Lab',
                actionLabelBn: 'গ্রাফ খুলুন',
                targetAction: () => setLabPanel('graph'),
              },
              {
                id: 'ai',
                title: 'AI Studio: Check Mistakes, Translate & Diagram',
                titleBn: 'AI স্টুডিও: ভুল যাচাই, অনুবাদ ও প্রশ্ন→ছবি',
                keywords: ['ai', 'translate', 'bangla', 'english', 'diagram', 'question', 'check', 'mistake'],
                steps: [
                  'Click AI Studio at the top right for Check (find mistakes), EN ↔ বাংলা auto-translate, and Q → Diagram.',
                ],
                stepsBn: [
                  'AI Studio তে গিয়ে Check (ভুল ধরা), EN ↔ বাংলা অনুবাদ ও Q → Diagram (প্রশ্ন থেকে চিত্র) ব্যবহার করুন।',
                ],
                actionLabel: 'Open AI Studio',
                actionLabelBn: 'AI স্টুডিও খুলুন',
                targetAction: () => { setAiTab('diagram'); setAiOpen(true); },
              },
              {
                id: 'mcq',
                title: 'Dynamic MCQ, PDF/Word Test & Difference Table',
                titleBn: 'ডাইনামিক MCQ, PDF/Word টেস্ট ও পার্থক্য টেবিল',
                keywords: ['mcq', 'quiz', 'option', 'poll', 'answer', 'table', 'difference', 'compare', 'pdf', 'word', 'docx', 'timer', 'test', 'পরীক্ষা'],
                steps: [
                  'Open PDF / Word Test inside MCQ to upload any .pdf or .docx question file and view 1, 2, or 5 MCQs per screen with a countdown timer.',
                  'Use Live QR Poll to push the exact same quiz straight to students on WhatsApp.',
                ],
                stepsBn: [
                  'MCQ-এর ভেতর PDF / Word Test ট্যাবে যেকোনো .pdf বা .docx প্রশ্ন ফাইল আপলোড করে একসাথে ১, ২ বা ৫টি MCQ ও টাইমারসহ পরীক্ষা নিন।',
                  'এক ক্লিকেই Live QR Poll ও ব্যাচের স্টুডেন্টদের WhatsApp-এ কুইজ পাঠিয়ে দিন।',
                ],
                actionLabel: 'Open PDF/Word Test',
                actionLabelBn: 'PDF/Word টেস্ট খুলুন',
                targetAction: () => { setMcqInitialView('test'); setLabPanel('mcq'); },
              },
              {
                id: 'full-remote',
                title: 'Full Phone Remote Control (QR Scan)',
                titleBn: 'ফোন দিয়ে পুরো বোর্ড রিমোট কন্ট্রোল (QR স্ক্যান)',
                keywords: ['remote', 'phone', 'qr', 'control', 'laser', 'tool', 'color', 'page', 'mobile', 'ফোন', 'রিমোট'],
                steps: [
                  'Tap the Phone Remote button in the top bar and scan the QR code with your phone — no app required.',
                  'In the Controls tab switch Pen / Highlighter / Pixel Eraser / Lasso / Pan, change ink color & brush size, Undo/Redo, Clear Page, switch Subjects, add New Page, or toggle Present, Curtain, Spotlight, Timer, Calculator & 3D.',
                  'Use Type / Code for live বাংলা/EN/ICT typing and Laser for a glowing wireless pointer.',
                ],
                stepsBn: [
                  'উপরের Phone Remote বাটনে চাপ দিয়ে QR কোড ফোন দিয়ে স্ক্যান করুন — কোনো অ্যাপ ইনস্টল লাগবে না।',
                  'Controls ট্যাব থেকে পেন, ইরেজার, কালার, সাইজ, Undo/Redo, Clear All, New Page, সাবজেক্ট পরিবর্তন এবং Present / Curtain / Spotlight / Calculator / 3D সবই ফোন থেকেই নিয়ন্ত্রণ করুন।',
                  'Type/Code ট্যাবে বাংলা/English/ICT কোড লিখুন আর Laser ট্যাব দিয়ে স্ক্রিনে লাল লেজার নড়ান।',
                ],
                actionLabel: 'Open Phone Remote',
                actionLabelBn: 'ফোন রিমোট খুলুন',
                targetAction: () => setPhoneRemoteOpen(true),
              },
              {
                id: 'figure-3d',
                title: '2D → 3D Interactive Figure Converter',
                titleBn: '২ডি থেকে ৩ডি চিত্র কনভার্টার (ঘোরানো যায়)',
                keywords: ['3d', '2d', 'figure', 'cube', 'sphere', 'cylinder', 'cone', 'pyramid', 'prism', 'shape', 'ঘনক', 'গোলক'],
                steps: [
                  'Open Shapes → 2D → 3D Converter, OR select any drawn 2D shape on the board and click "2D → 3D".',
                  'Pick Cube, Cuboid, Sphere, Cylinder, Cone, Pyramid, or Triangular Prism — drag to rotate in 3D, adjust tilt/depth/shading/labels, and stamp directly onto the board.',
                ],
                stepsBn: [
                  'Shapes মেনু থেকে "2D → 3D Converter" খুলুন অথবা বোর্ডের যেকোনো 2D শেপ সিলেক্ট করে "2D → 3D" বাটনে ক্লিক করুন।',
                  'ঘনক, গোলক, সিলিন্ডার, কোণক, পিরামিড বা প্রিজম বেছে নিয়ে আঙুল/মাউস দিয়ে ঘোরান, রঙ ও লেবেল (r, h, a) ঠিক করে সরাসরি বোর্ডে বসান।',
                ],
                actionLabel: 'Open 2D → 3D',
                actionLabelBn: '3D কনভার্টার খুলুন',
                targetAction: () => setFigure3dOpen(true),
              },
              {
                id: 'formulas-library',
                title: 'Expanded Formula Library (Physics · Chemistry · Math)',
                titleBn: 'পদার্থ, রসায়ন ও গণিতের ১০০+ সূত্রের ভাণ্ডার',
                keywords: ['formula', 'physics', 'chemistry', 'math', 'sutro', 'সূত্র', 'chapter', 'law', 'equation'],
                steps: [
                  'Open Formulas to browse 100+ HSC/SSC formulas grouped by chapter (Vectors, Projectile, Optics, Gas Laws, pH/Ksp, Electrochemistry, Calculus, Conics & more).',
                  'Search in English or বাংলা, then insert as editable text or stamp as a clean formula card.',
                ],
                stepsBn: [
                  'Formulas বাটনে Physics, Chemistry ও Math-এর ১০০+ গুরুত্বপূর্ণ সূত্র অধ্যায়ভিত্তিক সাজানো আছে।',
                  'বাংলা বা ইংরেজিতে সার্চ করুন — এক ক্লিকে টেক্সট হিসেবে বসান অথবা সুন্দর ফর্মুলা কার্ড হিসেবে স্ট্যাম্প করুন।',
                ],
                actionLabel: 'Open Formulas',
                actionLabelBn: 'সূত্র খুলুন',
                targetAction: () => setLabPanel('formulas'),
              },
              {
                id: 'calculator-fx',
                title: 'Advanced fx-991EX Scientific Calculator',
                titleBn: 'অ্যাডভান্সড fx-991EX সায়েন্টিফিক ক্যালকুলেটর',
                keywords: ['calculator', 'fx991', 'eqn', 'matrix', 'vector', 'basen', 'complex', 'table', 'stat', 'integral', 'solve', 'ক্যালকুলেটর'],
                steps: [
                  'Click Calculator for full ClassWiz power: 12 modes (EQN, MATRIX, VECTOR, BASE-N, CMPLX, TABLE, STAT, INEQ, RATIO), 47 constants, Unit Converter, and QR Codec.',
                  'Use the quick-jump chips right below the LCD for 1-click EQN, MAT, VEC, BASE-N, ∫dx, SOLVE, d/dx — then tap Insert to send answers directly to the board.',
                ],
                stepsBn: [
                  'Calculator-এ ১২টি মোড (EQN, MATRIX, VECTOR, BASE-N, CMPLX, TABLE, STAT), ৪৭টি কনস্ট্যান্ট, Unit Converter এবং QR Codec আছে।',
                  'LCD-এর নিচের শর্টকাট বাটনে এক ক্লিকে EQN, ∫dx, SOLVE বা d/dx চালান এবং Insert চাপলে উত্তর সরাসরি বোর্ডে বসে যাবে।',
                ],
                actionLabel: 'Open Calculator',
                actionLabelBn: 'ক্যালকুলেটর খুলুন',
                targetAction: () => setCalcOpen(true),
              },
              {
                id: 'eraser-lasso-pan',
                title: 'Pixel Eraser, Clear Options, Lasso Group & Infinite Pan',
                titleBn: 'পিক্সেল ইরেজার, এক-ক্লিকে মুছা, ল্যাসো গ্রুপ ও প্যান মোড',
                keywords: ['eraser', 'pixel', 'clear', 'lasso', 'group', 'pan', 'hand', 'move', 'infinite', 'ইরেজার', 'ল্যাসো'],
                steps: [
                  'Eraser Menu offers Stroke Eraser, Pixel/Partial Eraser, Area Box, Clear Ink Only, Clear Text Only, Clear Shapes Only, and Clear Whole Page.',
                  'Use Lasso to circle multiple drawings/shapes, then Group, Ungroup, Scale, Duplicate, Delete, or OCR them together. Use Pan (Hand) to glide smoothly across the canvas.',
                ],
                stepsBn: [
                  'Eraser মেনুতে Stroke, Pixel/Partial (যতটুকু ঘষবেন শুধু ততটুকু মুছবে), Area Box, Clear Text Only, Clear Shapes Only এবং এক-ক্লিকে পুরো পেজ মুছার বাটন আছে।',
                  'Lasso দিয়ে একসাথে অনেক অবজেক্ট সিলেক্ট করে Group, Move, Scale বা Delete করুন। Pan টুলে ড্র্যাগ করে বোর্ডে চারপাশে যান।',
                ],
                actionLabel: 'Try Lasso Tool',
                actionLabelBn: 'ল্যাসো চালান',
                targetAction: () => setMode('lasso'),
              },
              {
                id: 'ocr-ai-power',
                title: 'Handwriting OCR, AI Math Solver & Summary/Quiz',
                titleBn: 'হাতের লেখা OCR, AI ম্যাথ সলভার ও কুইজ জেনারেটর',
                keywords: ['ocr', 'handwriting', 'math', 'solve', 'quiz', 'summary', 'ai', 'বাংলা', 'সমীকরণ'],
                steps: [
                  'Write by hand on the board and click OCR (or Lasso select → OCR) to convert বাংলা/English notes or equations into crisp typed text.',
                  'Click Solve for step-by-step math/physics solutions and Quiz to auto-generate a lesson summary & MCQ quiz from your page.',
                ],
                stepsBn: [
                  'বোর্ডে হাতে লিখে OCR বাটনে (বা Lasso সিলেক্ট → OCR) চাপলে বাংলা/ইংরেজি লেখা ও সমীকরণ টাইপ করা টেক্সটে রূপান্তর হবে।',
                  'Solve বাটনে ধাপে ধাপে ম্যাথ সমাধান আর Quiz বাটনে পেজ থেকে অটো সারাংশ ও MCQ কুইজ তৈরি করুন।',
                ],
                actionLabel: 'Open AI Math Solver',
                actionLabelBn: 'AI সলভার খুলুন',
                targetAction: () => setMathSolverOpen(true),
              },
              {
                id: 'live-board-voice',
                title: 'Live Student Board QR, Voice Memo & PDF Page Manager',
                titleBn: 'লাইভ স্টুডেন্ট বোর্ড QR, ভয়েস মেমো ও PDF ম্যানেজার',
                keywords: ['live', 'student', 'board', 'qr', 'voice', 'memo', 'audio', 'pdf', 'reorder', 'rotate', 'লাইভ'],
                steps: [
                  'Click Live to share a read-only QR board link with students so they follow every stroke in real time and vote in quick polls.',
                  'Use Memo to record/play voice notes attached to any page, and use PDF Page Manager inside any PDF to reorder, rotate, hide, or extract annotated pages.',
                ],
                stepsBn: [
                  'Live বাটনে QR কোড দিলে শিক্ষার্থীরা নিজ ফোনে আপনার বোর্ডের প্রতিটি লেখা লাইভ দেখতে ও ভোটে অংশ নিতে পারবে।',
                  'Memo দিয়ে পেজে ভয়েস রেকর্ড যোগ করুন এবং PDF-এর ভেতর পেজ রোটেশন, অর্ডার বদল ও PNG এক্সট্রাক্ট করুন।',
                ],
                actionLabel: 'Open Live Board',
                actionLabelBn: 'লাইভ বোর্ড খুলুন',
                targetAction: () => setLiveBoardOpen(true),
              },
              {
                id: 'circle-game',
                title: 'Perfect Circle % Challenge Game',
                titleBn: 'পারফেক্ট সার্কেল % চ্যালেঞ্জ গেম',
                keywords: ['circle', 'game', 'score', 'percent', 'draw', 'fun', 'সার্কেল', 'গেম'],
                steps: [
                  'Tap the Circle % button in the toolbar to test your freehand circle accuracy with live percentage scoring and sound feedback.',
                ],
                stepsBn: [
                  'টুলবারের Circle % বাটনে ক্লিক করে ফ্রিহ্যান্ডে বৃত্ত এঁকে দেখুন আপনি কত শতাংশ নিখুঁত বৃত্ত আঁকতে পারেন!',
                ],
                actionLabel: 'Play Circle % Game',
                actionLabelBn: 'গেম চালু করুন',
                targetAction: () => toggleCircleGame(),
              },
              {
                id: 'tutor-tracker',
                title: "Tutor's Tracker: Batches, Attendance, Fees, CSV & MCQ WhatsApp",
                titleBn: "Tutor's Tracker: ব্যাচ, হাজিরা, বেতন, CSV ও MCQ WhatsApp",
                keywords: ['batch', 'student', 'attendance', 'fee', 'payment', 'csv', 'whatsapp', 'trash', 'restore', 'reminder', 'ব্যাচ', 'হাজিরা', 'বেতন'],
                steps: [
                  'Click Batches in the toolbar to manage student profiles, parent WhatsApp numbers, and coaching batches with dual Firebase Cloud + Local backup.',
                  'Mark Class Held Today to track actual conducted days only, send absent alerts & 10th-date fee reminders, restore deleted students within 7 days, export monthly CSV (UTF-8 Bangla), and share Live MCQ links directly to a batch on WhatsApp.',
                ],
                stepsBn: [
                  'টুলবারের Batches বাটনে ক্লিক করে ছাত্রদের প্রোফাইল, অভিভাবকের WhatsApp নম্বর ও ব্যাচ ম্যানেজ করুন (Firebase Cloud + Local দুই জায়গায় সেভ হবে)।',
                  'যেদিন ক্লাস হয়েছে শুধু সেই দিনের হাজিরা CSV-তে আসবে; অনুপস্থিত ও ১০ তারিখের বকেয়া বেতনের মেসেজ WhatsApp/Email-এ পাঠাতে পারবেন, ডিলিট করা ছাত্র ৭ দিন Trash থেকে Restore করতে পারবেন এবং Live MCQ লিংক সরাসরি ব্যাচে পাঠাতে পারবেন।',
                ],
                actionLabel: "Open Tutor's Tracker",
                actionLabelBn: 'Batches খুলুন',
                targetAction: () => setTutorOpen(true),
              },
              {
                id: 'pwa-install',
                title: 'Install as Desktop (PC) & Mobile App (Offline)',
                titleBn: 'PC, Android ও iPhone-এ App হিসেবে ইনস্টল',
                keywords: ['install', 'app', 'pwa', 'desktop', 'pc', 'windows', 'android', 'iphone', 'offline', 'ইনস্টল'],
                steps: [
                  'Click "Get App / Install App" at the top right. Inside a preview iframe, copy the URL and open it directly in Chrome or Edge to see the native Install icon.',
                  'On Android Chrome tap ⋮ → Install App; on iPhone Safari tap Share → Add to Home Screen.',
                ],
                stepsBn: [
                  'উপরের ডানদিকে "Get App / Install App" বাটনে চাপুন। iframe প্রিভিউতে থাকলে লিংক কপি করে নতুন Chrome বা Edge ট্যাবে খুললেই Install অপশন আসবে।',
                  'Android-এ Chrome মেনু (⋮) → Install App এবং iPhone-এ Safari Share → Add to Home Screen দিন।',
                ],
              },
              {
                id: 'glow',
                title: 'Glow Highlighter, Images & Emoji Stickers',
                titleBn: 'গ্লো হাইলাইটার, ছবি ও ইমোজি স্টিকার',
                keywords: ['glow', 'color', 'highlight', 'image', 'search', 'emoji', 'sticker', 'duplicate'],
                steps: [
                  'Pick Glow to highlight with neon colors; use Select to drag, resize, flip, lock, or duplicate (Ctrl+D).',
                  'Use Images to add foreground/background pictures and Emoji to stamp crisp stickers.',
                ],
                stepsBn: [
                  'Glow দিয়ে বিভিন্ন রঙের নিয়ন হাইলাইট করুন; Select দিয়ে যেকোনো শেপ/ছবি সরান বা Duplicate করুন।',
                  'Images দিয়ে ছবি এবং Emoji দিয়ে সুন্দর স্টিকার বোর্ডে বসান।',
                ],
                actionLabel: 'Try Glow Pen',
                actionLabelBn: 'গ্লো পেন চালান',
                targetAction: () => setMode('glow'),
              },
            ] as GuideItem[]
          }
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'voice' && (
        <VoiceStudio
          noteText={activeItem?.text || ''}
          pageAudioUrl={activeItem?.audioUrl}
          onInsertText={insertTextIntoActive}
          onSaveAudio={(url) => {
            if (activeItem) updateItem({ ...activeItem, audioUrl: url });
          }}
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'students' && <StudentTools onClose={() => setLabPanel(null)} />}
      {(labPanel === 'graph' || labPanel === 'geom3d') && (
        <MathLab
          panel={labPanel}
          boardW={BOARD_W}
          boardH={boardH}
          initialExpr={autoGraphExpr}
          pageText={activeItem?.text || ''}
          darkInkBg={activeItem?.darkInkBg}
          hasGraph={hasGraphOnPage}
          onRemoveGraphs={handleRemoveGraphs}
          onAddStrokes={insertStrokesToActive}
          onInsertStamp={insertStampToActive}
          onClose={() => setLabPanel(null)}
        />
      )}
      {(labPanel === 'vectors' || labPanel === 'circuit' || labPanel === 'optics') && (
        <PhysicsLab
          panel={labPanel}
          onInsertStamp={insertStampToActive}
          onClose={() => setLabPanel(null)}
        />
      )}
      {(labPanel === 'periodic' || labPanel === 'lab' || labPanel === 'equations') && (
        <ChemistryLab
          panel={labPanel}
          onInsertStamp={insertStampToActive}
          onInsertText={insertTextIntoActive}
          onClose={() => setLabPanel(null)}
        />
      )}
      {(labPanel === 'english' || labPanel === 'ict') && (
        <EnglishIctLab
          panel={labPanel}
          noteText={activeItem?.text || ''}
          onSetTemplate={(tpl) => {
            if (activeItem?.type === 'note') updateItem({ ...activeItem, tpl });
          }}
          onInsertText={insertTextIntoActive}
          onInsertStamp={insertStampToActive}
          onClose={() => setLabPanel(null)}
        />
      )}

      {labPanel === 'flowchart' && (
        <FlowchartBuilderModal
          onInsertStamp={insertStampToActive}
          onClose={() => setLabPanel(null)}
        />
      )}
      {labPanel === 'sticky' && (
        <StickyEquationModal
          onInsertStamp={insertStampToActive}
          onInsertText={insertTextIntoActive}
          onClose={() => setLabPanel(null)}
        />
      )}

      {/* Image Insert Foreground vs Background Prompt */}
      <ImageInsertDialog
        previewUrl={pendingImage?.url ?? null}
        fileName={pendingImage?.fileName ?? ''}
        onChooseForeground={applyPendingImageAsForeground}
        onChooseBackground={applyPendingImageAsBackground}
        onClose={() => setPendingImage(null)}
      />

      {/* Offline Status Toast */}
      <OfflineIndicator />

      {/* Unified AI Teaching Studio (Check Mistakes, Translate EN/BN, Question -> Diagram) */}
      <AiStudioModal
        open={aiOpen}
        initialTab={aiTab}
        subject={subject}
        lang={settings.lang}
        pageText={activeItem?.text || ''}
        checkLoading={aiLoading}
        checkError={aiError}
        checkResult={aiResult}
        onRunCheck={runAiCheck}
        onApplySingle={applyAiSingleFix}
        onApplyAll={applyAiAllFixes}
        onReplaceText={(txt) => {
          if (activeItem?.type === 'note') updateItem({ ...activeItem, text: txt });
        }}
        onInsertText={insertTextIntoActive}
        onInsertStamp={insertStampToActive}
        onClose={() => setAiOpen(false)}
      />

      {/* Scientific Calculator (fx-991EX ClassWiz) */}
      <CalculatorPanel
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        onInsertResult={activeItem?.type === 'note' ? insertTextIntoActive : undefined}
        onPlotExpr={(expr) => {
          setAutoGraphExpr(expr);
          setLabPanel('graph');
        }}
        t={t}
      />

      {/* Draggable On-Screen Keyboard (EN / বাংলা / Math & Sci) */}
      <OnScreenKeyboard
        open={oskOpen}
        onClose={() => setOskOpen(false)}
        onFallbackInsert={insertTextIntoActive}
      />

      {/* Phone-to-Board Full QR Remote Control, Keyboard, ICT Code, Laser & Slides */}
      <PhoneRemoteModal
        open={phoneRemoteOpen}
        onClose={() => setPhoneRemoteOpen(false)}
        onMinimize={() => setPhoneRemoteOpen(false)}
        onFallbackInsert={insertTextIntoActive}
        onFallbackReplace={replaceTextInActive}
        onLaser={setLaser}
        onNavigatePage={(dir) => stepPage(dir === 'prev' ? -1 : 1)}
        onCommand={(cmd: RemoteBoardCommand) => {
          if (cmd.type === 'nav' && cmd.dir === 'new') {
            handleCreateNote();
            notify('Phone Remote: New page created');
          } else if (cmd.type === 'tool' && cmd.tool) {
            setMode(cmd.tool as ToolMode);
            if (cmd.eraserMode) setEraserMode(cmd.eraserMode);
          } else if (cmd.type === 'color' && cmd.color) {
            setColor(cmd.color);
          } else if (cmd.type === 'size' && typeof cmd.size === 'number') {
            setStrokeSize(cmd.size);
          } else if (cmd.type === 'subject' && cmd.subject) {
            setSubject(cmd.subject);
            notify(`Phone Remote: Switched to ${cmd.subject}`);
          } else if (cmd.type === 'action' && cmd.action) {
            if (cmd.action === 'undo') handleUndo();
            else if (cmd.action === 'redo') handleRedo();
            else if (cmd.action === 'clearInk') handleClearActiveInk();
            else if (cmd.action === 'clearAll') handleClearAllOnPage();
            else if (cmd.action === 'clearText') handleClearTextOnly();
            else if (cmd.action === 'clearShapes') handleClearShapesOnly();
            else if (cmd.action === 'resetPan') setPanOffset({ x: 0, y: 0 });
            else if (cmd.action === 'ocr') handleRunOcr();
            else if (cmd.action === 'zoomIn') setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))));
            else if (cmd.action === 'zoomOut') setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))));
            else if (cmd.action === 'zoomReset') setZoom(1);
          } else if (cmd.type === 'toggle' && cmd.toggle) {
            if (cmd.toggle === 'present') toggleFullscreen();
            else if (cmd.toggle === 'curtain') toggleFloatingTool('cover');
            else if (cmd.toggle === 'spotlight') toggleFloatingTool('spotlight');
            else if (cmd.toggle === 'timer') toggleFloatingTool('timer');
            else if (cmd.toggle === 'calc') setCalcOpen((v) => !v);
            else if (cmd.toggle === 'circleGame') toggleCircleGame();
            else if (cmd.toggle === 'formulas') setLabPanel((p) => (p === 'formulas' ? null : 'formulas'));
            else if (cmd.toggle === 'figure3d') setFigure3dOpen((v) => !v);
            else if (cmd.toggle === 'mathSolve') setMathSolverOpen((v) => !v);
            else if (cmd.toggle === 'summaryQuiz') setSummaryQuizOpen((v) => !v);
            else if (cmd.toggle === 'liveBoard') setLiveBoardOpen((v) => !v);
            else if (cmd.toggle === 'memo') setShowAudioBar((v) => !v);
            else if (cmd.toggle === 'dark') {
              setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }));
            }
          }
        }}
        active={phoneRemoteActive}
        onActiveChange={setPhoneRemoteActive}
      />

      {/* Interactive 2D -> 3D Figure Converter */}
      <Figure3DModal
        open={figure3dOpen}
        initialShape={
          (selectedStrokeId && activeItem?.ink?.find((s) => s.id === selectedStrokeId)?.shape) || shape
        }
        initialColor={color}
        onStamp={insertStampToActive}
        onClose={() => setFigure3dOpen(false)}
      />
      {laser.active && (
        <div className="no-print pointer-events-none fixed inset-0 z-[75]">
          <div
            className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500 shadow-[0_0_24px_10px_rgba(239,68,68,0.7)] ring-2 ring-white transition-[left,top] duration-75"
            style={{ left: `${laser.x * 100}%`, top: `${laser.y * 100}%` }}
          />
        </div>
      )}
      {phoneRemoteActive && !phoneRemoteOpen && (
        <button
          type="button"
          onClick={() => setPhoneRemoteOpen(true)}
          className="no-print fixed bottom-4 right-4 z-[60] flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg hover:bg-emerald-700"
          title="Open Phone QR Keyboard pairing"
        >
          <Smartphone className="h-3.5 w-3.5" />
          Phone Live
        </button>
      )}

      {/* Settings & Institute Branding */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onUpdate={updateSettings}
        onResetAll={async () => {
          await clearAllData();
          const fresh = buildStarterItems();
          for (const it of fresh) await saveItem(it);
          setItems(fresh);
          setPdfInk({});
          setActiveId(fresh[0].id);
          setSubject('Physics');
          notify('Workspace reset to defaults.');
        }}
        onClose={() => setSettingsOpen(false)}
        t={t}
      />

      {/* Version History & Keyboard Shortcuts */}
      <VersionHistoryModal
        open={historyOpen}
        initialTab={historyTab}
        activeTitle={activeItem?.title}
        canSnapshot={activeItem?.type === 'note'}
        snapshots={snapshots}
        onTakeSnapshot={handleTakeSnapshot}
        onRestoreSnapshot={handleRestoreSnapshot}
        onDeleteSnapshot={(id) => setSnapshots(deletePageSnapshot(id))}
        onClose={() => setHistoryOpen(false)}
      />

      {/* Handwriting-to-Text & Math OCR Preview Modal */}
      <OcrResultModal
        open={ocrOpen}
        loading={ocrLoading}
        error={ocrError}
        text={ocrText}
        hasSelection={ocrReplaceIds.length > 0}
        langMode={ocrLangMode}
        onChangeLangMode={setOcrLangMode}
        onChangeText={setOcrText}
        onInsertToNote={handleOcrInsertToNote}
        onReplaceWithTextStamp={handleOcrReplaceWithTextStamp}
        onRetry={(langOverride) => handleRunOcr(ocrReplaceIds, langOverride)}
        onClose={() => setOcrOpen(false)}
      />

      {/* AI Step-by-Step Math Solver Modal */}
      <MathSolverModal
        open={mathSolverOpen}
        lang={settings.lang}
        hasHandwriting={Boolean(activeItem?.type === 'note' && (activeItem.ink?.length || 0) > 0)}
        hasSelection={selectedStrokeIds.length > 0}
        captureHandwritingPng={captureActiveHandwritingPng}
        onInsertToNote={(txt) => {
          if (!activeItem || activeItem.type !== 'note') return;
          const prev = activeItem.text || '';
          updateItem({ ...activeItem, text: `${prev}${prev.trim() ? '\n\n' : ''}${txt}` });
          setMathSolverOpen(false);
          setMode('type');
          notify('Math solution added to board notes!');
        }}
        onStampToBoard={handleStampSolutionCard}
        onPlotGraph={(expr) => {
          setAutoGraphExpr(expr);
          setLabPanel('graph');
        }}
        onClose={() => setMathSolverOpen(false)}
      />

      {/* AI Note Summary & Auto MCQ Quiz Modal */}
      <AiSummaryQuizModal
        open={summaryQuizOpen}
        pageText={activeItem?.text || ''}
        subject={subject}
        lang={settings.lang}
        onInsertSummary={(txt) => {
          if (!activeItem || activeItem.type !== 'note') return;
          const prev = activeItem.text || '';
          updateItem({ ...activeItem, text: `${prev}${prev.trim() ? '\n\n' : ''}${txt}` });
          setSummaryQuizOpen(false);
          setMode('type');
          notify('Revision summary added to board notes!');
        }}
        onClose={() => setSummaryQuizOpen(false)}
      />

      {/* Live Read-Only Student Board (QR) & Quick Poll */}
      <LiveBoardModal
        open={liveBoardOpen}
        pageTitle={activeItem?.title || subject}
        pageLabel={`Page ${Math.max(1, subjectItems.findIndex((i) => i.id === activeItem?.id) + 1)} / ${Math.max(1, subjectItems.length)}`}
        captureBoardJpeg={captureLiveBoardJpeg}
        onClose={() => setLiveBoardOpen(false)}
      />

      {/* Full Backup & Cross-Device Transfer Modal */}
      <BackupModal
        open={backupOpen}
        items={items}
        settings={settings}
        onRestore={handleRestoreBackup}
        onClose={() => setBackupOpen(false)}
      />

      {/* Tutor's Tracker: Batches, Students, Attendance, Fees, CSV, Live MCQ Share & 7-Day Trash */}
      <TutorTrackerModal
        open={tutorOpen}
        onClose={() => {
          setTutorOpen(false);
          setTutorAutoAdd(false);
          refreshTutorBatches();
        }}
        activeMcqUrl={lastMcqUrl}
        activeMcqQuestion={lastMcqQuestion}
        initialTab={tutorInitTab}
        selectedBatchIdOverride={activeBatchId}
        autoOpenAddStudent={tutorAutoAdd}
        onActiveBatchChange={(bId) => handleSelectActiveBatch(bId)}
        onDataChanged={refreshTutorBatches}
        onOpenMcq={() => setLabPanel('mcq')}
        onNotifyToast={notify}
      />

      {desktopShareHelpOpen && (
        <div className="no-print fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Monitor className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
                Desktop Screen Share Mode
              </h3>
              <button
                type="button"
                onClick={() => setDesktopShareHelpOpen(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              AI Studio preview frame-এর ভেতরে ব্রাউজার <strong>Desktop Screen Share</strong> ব্লক করে রাখে।
              সরাসরি <strong>Chrome বা Edge-এর নতুন ট্যাবে</strong> নিচের লিংকটি খুলে Desktop Mode চালু করলেই পুরো PC স্ক্রিনের ওপর লিখতে পারবেন!
            </p>
            <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                type="text"
                readOnly
                value={typeof window !== 'undefined' ? getPublicShareOrigin() : ''}
                onFocus={(e) => e.target.select()}
                className="min-w-0 flex-1 bg-transparent font-mono text-[10px] text-slate-700 outline-none dark:text-slate-200"
              />
              <button
                type="button"
                onClick={() => {
                  const url = getPublicShareOrigin();
                  const done = () => {
                    setDesktopCopied(true);
                    setTimeout(() => setDesktopCopied(false), 1800);
                  };
                  if (navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(url).then(done).catch(() => {
                      const ta = document.createElement('textarea');
                      ta.value = url;
                      ta.style.position = 'fixed';
                      ta.style.top = '-9999px';
                      document.body.appendChild(ta);
                      ta.select();
                      try { document.execCommand('copy'); } catch { /* ignore */ }
                      ta.remove();
                      done();
                    });
                  } else {
                    done();
                  }
                }}
                className="shrink-0 rounded bg-[#7c1627] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#61111e]"
              >
                {desktopCopied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setDesktopShareHelpOpen(false)}
                className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white dark:bg-white dark:text-slate-900"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      <BoardShareModal
        open={shareModalOpen}
        subject={subject}
        items={items}
        collabConnected={collab.connected}
        collabParticipants={collab.participants}
        collabRoomId={collab.roomId}
        onStartCollab={(boardId) => {
          collab.connect(boardId);
          notify('Joined live collaboration room.');
        }}
        onStopCollab={() => {
          collab.disconnect();
          notify('Left live collaboration room.');
        }}
        onNotify={notify}
        onClose={() => setShareModalOpen(false)}
      />

      {toast && (
        <div className="no-print fixed bottom-5 left-5 z-50 rounded-lg border border-slate-200 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-white dark:text-slate-900">
          {toast}
        </div>
      )}
    </div>
  );
}

const ToolBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex h-8 shrink-0 items-center gap-1 rounded-md border px-2 font-medium whitespace-nowrap transition ${
      active
        ? 'border-[#7c1627] bg-[#7c1627] text-white'
        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

const LabItem: React.FC<{ label: string; active?: boolean; onClick: () => void }> = ({
  label,
  active,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`block w-full rounded px-2.5 py-1.5 text-left text-xs ${
      active
        ? 'bg-[#fcf3f5] font-semibold text-[#7c1627] dark:bg-[#3a1a20] dark:text-[#f1c4cb]'
        : 'text-slate-700 hover:bg-[#fcf3f5] hover:text-[#7c1627] dark:text-slate-200 dark:hover:bg-[#3a1a20] dark:hover:text-[#f1c4cb]'
    }`}
  >
    {label}
  </button>
);
