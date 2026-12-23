import { AppSettings, DEFAULT_SETTINGS, InkStroke, LessonItem } from '../types';

const DB_NAME = 'master_whiteboard_db';
const DB_VERSION = 1;
const STORE_ITEMS = 'items';
const STORE_INK = 'pdf_ink';
const STORE_META = 'meta';

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memoryItems = new Map<string, LessonItem>();
const memoryInk = new Map<string, Record<number, InkStroke[]>>();
let memorySettings: AppSettings = { ...DEFAULT_SETTINGS };

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ITEMS)) {
          db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_INK)) {
          db.createObjectStore(STORE_INK, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        try {
          if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
            navigator.storage.persist().catch(() => {});
          }
        } catch {
          // ignore
        }
        resolve(req.result);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function loadAllData(): Promise<{
  items: LessonItem[];
  pdfInk: Record<string, Record<number, InkStroke[]>>;
  settings: AppSettings;
}> {
  const db = await openDb();
  if (!db) {
    return {
      items: Array.from(memoryItems.values()),
      pdfInk: Object.fromEntries(memoryInk.entries()),
      settings: memorySettings,
    };
  }

  const readStore = <T>(name: string): Promise<T[]> =>
    new Promise((resolve) => {
      try {
        const tx = db.transaction(name, 'readonly');
        const req = tx.objectStore(name).getAll();
        req.onsuccess = () => resolve((req.result as T[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

  const [items, inkRows, metaRows] = await Promise.all([
    readStore<LessonItem>(STORE_ITEMS),
    readStore<{ id: string; pages: Record<number, InkStroke[]> }>(STORE_INK),
    readStore<{ id: string; settings?: AppSettings }>(STORE_META),
  ]);

  const pdfInk: Record<string, Record<number, InkStroke[]>> = {};
  for (const row of inkRows) {
    pdfInk[row.id] = row.pages || {};
  }

  const settingsRow = metaRows.find((r) => r.id === 'settings');
  const settings: AppSettings = settingsRow?.settings
    ? { ...DEFAULT_SETTINGS, ...settingsRow.settings }
    : { ...DEFAULT_SETTINGS };

  return { items, pdfInk, settings };
}

export async function saveItem(item: LessonItem): Promise<void> {
  memoryItems.set(item.id, item);
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_ITEMS, 'readwrite');
    tx.objectStore(STORE_ITEMS).put(item);
  } catch {
    // fallback silently kept in memory
  }
}

export async function deleteItem(id: string): Promise<void> {
  memoryItems.delete(id);
  memoryInk.delete(id);
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE_ITEMS, STORE_INK], 'readwrite');
    tx.objectStore(STORE_ITEMS).delete(id);
    tx.objectStore(STORE_INK).delete(id);
  } catch {
    // ignore
  }
}

export async function savePdfInk(
  itemId: string,
  pages: Record<number, InkStroke[]>
): Promise<void> {
  memoryInk.set(itemId, pages);
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_INK, 'readwrite');
    tx.objectStore(STORE_INK).put({ id: itemId, pages });
  } catch {
    // ignore
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  memorySettings = settings;
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ id: 'settings', settings });
  } catch {
    // ignore
  }
}

export async function clearAllData(): Promise<void> {
  memoryItems.clear();
  memoryInk.clear();
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([STORE_ITEMS, STORE_INK], 'readwrite');
    tx.objectStore(STORE_ITEMS).clear();
    tx.objectStore(STORE_INK).clear();
  } catch {
    // ignore
  }
}

export interface PageSnapshot {
  id: string;
  itemId: string;
  title: string;
  subj: string;
  savedAt: number;
  text?: string;
  inkCount: number;
  ink?: InkStroke[];
  bgColor?: string;
  darkInkBg?: boolean;
  tpl?: LessonItem['tpl'];
}

const SNAPSHOTS_KEY = 'mw_page_snapshots_v1';
const MAX_SNAPSHOTS = 18;

export function listPageSnapshots(itemId?: string): PageSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PageSnapshot[];
    if (!Array.isArray(parsed)) return [];
    return itemId ? parsed.filter((s) => s.itemId === itemId) : parsed;
  } catch {
    return [];
  }
}

export function savePageSnapshot(item: LessonItem): PageSnapshot | null {
  if (item.type !== 'note') return null;
  try {
    const existing = listPageSnapshots();
    // Skip very large image-heavy ink snapshots to stay safe under localStorage quota
    const rawInk = item.ink || [];
    const totalBytesApprox = rawInk.reduce(
      (acc, s) => acc + (s.src ? s.src.length : s.points.length * 16),
      (item.text || '').length
    );
    const storeInk = totalBytesApprox < 220_000 ? rawInk : rawInk.filter((s) => !s.src || s.src.length < 40_000);
    const snap: PageSnapshot = {
      id: uid(),
      itemId: item.id,
      title: item.title || 'Untitled',
      subj: item.subj,
      savedAt: Date.now(),
      text: item.text || '',
      inkCount: rawInk.length,
      ink: storeInk,
      bgColor: item.bgColor,
      darkInkBg: item.darkInkBg,
      tpl: item.tpl,
    };
    const next = [snap, ...existing].slice(0, MAX_SNAPSHOTS);
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
    return snap;
  } catch {
    return null;
  }
}

export function deletePageSnapshot(snapshotId: string): PageSnapshot[] {
  try {
    const next = listPageSnapshots().filter((s) => s.id !== snapshotId);
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

