import { Language, Subject } from './types';

export const SUBJECT_LABELS: Record<Language, Record<Subject, string>> = {
  en: {
    Physics: 'Physics',
    Chemistry: 'Chemistry',
    Math: 'Math',
    English: 'English',
    ICT: 'ICT',
  },
  bn: {
    Physics: 'পদার্থবিজ্ঞান',
    Chemistry: 'রসায়ন',
    Math: 'গণিত',
    English: 'ইংরেজি',
    ICT: 'আইসিটি',
  },
};

export interface Translations {
  brand: string;
  calculator: string;
  newNote: string;
  uploadFile: string;
  addYouTube: string;
  newMindMap: string;
  exportPdf: string;
  exportPpt: string;
  exportPng: string;
  backup: string;
  restore: string;
  settings: string;
  pages: string;
  page: string;
  emptyList: string;
  emptyView: string;
  renamePlaceholder: string;
  notePlaceholder: string;
  deleteConfirm: string;
  ytPlaceholder: string;
  add: string;
  cancel: string;
  saved: string;
  type: string;
  scroll: string;
  select: string;
  pen: string;
  softPen: string;
  calligraphy: string;
  brush: string;
  highlighter: string;
  shape: string;
  eraser: string;
  laser: string;
  clearInk: string;
  undo: string;
  redo: string;
  symbols: string;
  instruments: string;
  subjectLabs: string;
  fullscreen: string;
  exitFullscreen: string;
  ruler: string;
  protractor: string;
  set30: string;
  set45: string;
  compass: string;
  spotlight: string;
  cover: string;
  timer: string;
  magnifier: string;
  graphPlotter: string;
  geom3d: string;
  forceVectors: string;
  circuitLab: string;
  opticsLab: string;
  periodicTable: string;
  labGlassware: string;
  chemEquations: string;
  englishTemplates: string;
  ictDiagrams: string;
  paperStyle: string;
  fillColor: string;
  transparent: string;
  thickness: string;
  thin: string;
  medium: string;
  thick: string;
  heavy: string;
  fit: string;
  print: string;
  language: string;
  theme: string;
  light: string;
  dark: string;
  aspectRatio: string;
  defaultPaper: string;
  defaultPen: string;
  floatingBar: string;
  resetData: string;
  pdfLoading: string;
  pdfError: string;
  prevPage: string;
  nextPage: string;
  duplicate: string;
  addChild: string;
  insertToBoard: string;
  close: string;
}

export const T: Record<Language, Translations> = {
  en: {
    brand: 'Master Whiteboard',
    calculator: 'Calculator',
    newNote: 'New Page',
    uploadFile: 'PDF / Image',
    addYouTube: 'YouTube',
    newMindMap: 'Mind Map',
    exportPdf: 'Subject PDF',
    exportPpt: 'Subject PPTX',
    exportPng: 'PNG',
    backup: 'Backup JSON',
    restore: 'Restore',
    settings: 'Settings',
    pages: 'pages',
    page: 'page',
    emptyList: 'No pages yet. Create a page or upload a PDF.',
    emptyView: 'Choose a page from the sidebar or create a new teaching board.',
    renamePlaceholder: 'Lesson title',
    notePlaceholder: '',
    deleteConfirm: 'Confirm?',
    ytPlaceholder: 'Paste YouTube URL…',
    add: 'Add',
    cancel: 'Cancel',
    saved: 'Saved locally',
    type: 'Type',
    scroll: 'Scroll',
    select: 'Select',
    pen: 'Pen',
    softPen: 'Soft Pen',
    calligraphy: 'Calligraphy',
    brush: 'Brush',
    highlighter: 'Highlight',
    shape: 'Shape',
    eraser: 'Erase',
    laser: 'Laser',
    clearInk: 'Clear Ink',
    undo: 'Undo',
    redo: 'Redo',
    symbols: 'Symbols',
    instruments: 'Tools',
    subjectLabs: 'Subject Labs',
    fullscreen: 'Present',
    exitFullscreen: 'Exit',
    ruler: 'Ruler',
    protractor: 'Protractor',
    set30: '30° Set Square',
    set45: '45° Set Square',
    compass: 'Compass',
    spotlight: 'Spotlight',
    cover: 'Screen Cover',
    timer: 'Timer & Clock',
    magnifier: 'Magnifier',
    graphPlotter: 'Function Plotter',
    geom3d: '3D Geometry',
    forceVectors: 'Force Vectors',
    circuitLab: 'Circuit Lab',
    opticsLab: 'Ray Optics',
    periodicTable: 'Periodic Table',
    labGlassware: 'Lab Apparatus',
    chemEquations: 'Equations & Symbols',
    englishTemplates: 'Writing & Speech',
    ictDiagrams: 'Flowchart & Network',
    paperStyle: 'Paper',
    fillColor: 'Fill',
    transparent: 'None',
    thickness: 'Size',
    thin: 'Thin',
    medium: 'Medium',
    thick: 'Thick',
    heavy: 'Heavy',
    fit: 'Fit',
    print: 'Print',
    language: 'Language',
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
    aspectRatio: 'Page Aspect Ratio',
    defaultPaper: 'Default Paper',
    defaultPen: 'Default Pen Color',
    floatingBar: 'Floating Mini Toolbar',
    resetData: 'Reset All Data',
    pdfLoading: 'Rendering PDF pages…',
    pdfError: 'Could not open this PDF file.',
    prevPage: 'Previous',
    nextPage: 'Next',
    duplicate: 'Duplicate',
    addChild: 'Add Branch',
    insertToBoard: 'Insert to Board',
    close: 'Close',
  },
  bn: {
    brand: 'Master Whiteboard',
    calculator: 'ক্যালকুলেটর',
    newNote: 'নতুন পেজ',
    uploadFile: 'পিডিএফ / ছবি',
    addYouTube: 'ইউটিউব',
    newMindMap: 'মাইন্ড ম্যাপ',
    exportPdf: 'বিষয় PDF',
    exportPpt: 'বিষয় PPTX',
    exportPng: 'PNG',
    backup: 'ব্যাকআপ',
    restore: 'রিস্টোর',
    settings: 'সেটিংস',
    pages: 'পেজ',
    page: 'পেজ',
    emptyList: 'এখনো কোনো পেজ নেই। নতুন পেজ বা PDF যোগ করুন।',
    emptyView: 'বাম দিকের তালিকা থেকে একটি পেজ খুলুন অথবা নতুন বোর্ড তৈরি করুন।',
    renamePlaceholder: 'লেসনের নাম',
    notePlaceholder: '',
    deleteConfirm: 'নিশ্চিত?',
    ytPlaceholder: 'YouTube লিঙ্ক দিন…',
    add: 'যোগ করুন',
    cancel: 'বাতিল',
    saved: 'সংরক্ষিত',
    type: 'টাইপ',
    scroll: 'স্ক্রল',
    select: 'সিলেক্ট',
    pen: 'কলম',
    softPen: 'সফট পেন',
    calligraphy: 'ক্যালিগ্রাফি',
    brush: 'ব্রাশ',
    highlighter: 'হাইলাইটার',
    shape: 'শেপ',
    eraser: 'ইরেজার',
    laser: 'লেজার',
    clearInk: 'মুছে ফেলুন',
    undo: 'আন্ডু',
    redo: 'রিডু',
    symbols: 'চিহ্ন',
    instruments: 'যন্ত্রপাতি',
    subjectLabs: 'বিষয়ভিত্তিক ল্যাব',
    fullscreen: 'প্রেজেন্ট',
    exitFullscreen: 'বের হন',
    ruler: 'স্কেল',
    protractor: 'চাঁদা',
    set30: '৩০° সেট স্কয়ার',
    set45: '৪৫° সেট স্কয়ার',
    compass: 'কম্পাস',
    spotlight: 'স্পটলাইট',
    cover: 'স্ক্রিন কভার',
    timer: 'টাইমার ও ঘড়ি',
    magnifier: 'ম্যাগনিফায়ার',
    graphPlotter: 'ফাংশন গ্রাফ',
    geom3d: '৩ডি জ্যামিতি',
    forceVectors: 'বল ভেক্টর',
    circuitLab: 'সার্কিট ল্যাব',
    opticsLab: 'রশ্মি আলোকবিজ্ঞান',
    periodicTable: 'পর্যায় সারণি',
    labGlassware: 'ল্যাব যন্ত্রপাতি',
    chemEquations: 'সমীকরণ ও চিহ্ন',
    englishTemplates: 'লেখা ও উচ্চারণ',
    ictDiagrams: 'ফ্লোচার্ট ও নেটওয়ার্ক',
    paperStyle: 'পেপার',
    fillColor: 'ফিল',
    transparent: 'ফাঁকা',
    thickness: 'আকার',
    thin: 'চিকন',
    medium: 'মাঝারি',
    thick: 'মোটা',
    heavy: 'গাঢ়',
    fit: 'ফিট',
    print: 'প্রিন্ট',
    language: 'ভাষা',
    theme: 'থিম',
    light: 'লাইট',
    dark: 'ডার্ক',
    aspectRatio: 'পেজের অনুপাত',
    defaultPaper: 'ডিফল্ট পেপার',
    defaultPen: 'ডিফল্ট কলমের রঙ',
    floatingBar: 'ফ্লোটিং মিনি টুলবার',
    resetData: 'সব ডেটা মুছুন',
    pdfLoading: 'PDF পেজ লোড হচ্ছে…',
    pdfError: 'এই PDF ফাইলটি খোলা যায়নি।',
    prevPage: 'আগের পেজ',
    nextPage: 'পরের পেজ',
    duplicate: 'কপি',
    addChild: 'শাখা যোগ',
    insertToBoard: 'বোর্ডে বসান',
    close: 'বন্ধ করুন',
  },
};
