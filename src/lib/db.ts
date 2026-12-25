import { AppSettings, DEFAULT_SETTINGS, InkStroke, LessonItem } from '../types';
import type { SyncQueueEntry } from '../types/cloud';

const DB_NAME = 'master_whiteboard_db';
const DB_VERSION = 2;
const STORE_ITEMS = 'items';
const STORE_INK = 'pdf_ink';
const STORE_META = 'meta';
const STORE_SNAPSHOTS = 'snapshots';
const STORE_SYNC_QUEUE = 'sync_queue';

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memoryItems = new Map<string, LessonItem>();
const memoryInk = new Map<string, Record<number, InkStroke[]>>();
const memorySnapshots = new Map<string, PageSnapshot>();
const memorySyncQueue = new Map<string, SyncQueueEntry>();
let memorySettings: AppSettings = { ...DEFAULT_SETTINGS };

type DbErrorListener = (message: string) => void;
const errorListeners = new Set<DbErrorListener>();

export function subscribeDbErrors(listener: DbErrorListener): () => void {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

function emitDbError(context: string, err: unknown): void {
  const detail = err instanceof Error ? err.message : String(err || 'Storage error');
  const msg = `Local save failed (${context}): ${detail}`;
  console.error(msg);
  errorListeners.forEach((cb) => cb(msg));
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }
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
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          const snapStore = db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'id' });
          snapStore.createIndex('itemId', 'itemId', { unique: false });
          snapStore.createIndex('savedAt', 'savedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_SYNC_QUEUE)) {
          db.createObjectStore(STORE_SYNC_QUEUE, { keyPath: 'id' });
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
      req.onerror = () => {
        emitDbError('open', req.error);
        resolve(null);
      };
    } catch (err) {
      emitDbError('open', err);
      resolve(null);
    }
  });
  return dbPromise;
}

function runPut<T>(storeName: string, value: T, label: string): Promise<boolean> {
  return openDb().then((db) => {
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const req = tx.objectStore(storeName).put(value);
        req.onerror = () => {
          emitDbError(label, req.error);
          resolve(false);
        };
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => {
          emitDbError(label, tx.error);
          resolve(false);
        };
        tx.onabort = () => {
          emitDbError(label, tx.error || 'Transaction aborted');
          resolve(false);
        };
      } catch (err) {
        emitDbError(label, err);
        resolve(false);
      }
    });
  });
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
        req.onerror = () => {
          emitDbError(`read:${name}`, req.error);
          resolve([]);
        };
      } catch (err) {
        emitDbError(`read:${name}`, err);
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

export async function saveItem(item: LessonItem): Promise<boolean> {
  memoryItems.set(item.id, item);
  return runPut(STORE_ITEMS, item, 'saveItem');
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
    tx.onerror = () => emitDbError('deleteItem', tx.error);
  } catch (err) {
    emitDbError('deleteItem', err);
  }
}

export async function savePdfInk(
  itemId: string,
  pages: Record<number, InkStroke[]>
): Promise<boolean> {
  memoryInk.set(itemId, pages);
  return runPut(STORE_INK, { id: itemId, pages }, 'savePdfInk');
}

export async function saveSettings(settings: AppSettings): Promise<boolean> {
  memorySettings = settings;
  return runPut(STORE_META, { id: 'settings', settings }, 'saveSettings');
}

export async function clearAllData(): Promise<void> {
  memoryItems.clear();
  memoryInk.clear();
  memorySnapshots.clear();
  memorySyncQueue.clear();
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(
      [STORE_ITEMS, STORE_INK, STORE_SNAPSHOTS, STORE_SYNC_QUEUE],
      'readwrite'
    );
    tx.objectStore(STORE_ITEMS).clear();
    tx.objectStore(STORE_INK).clear();
    tx.objectStore(STORE_SNAPSHOTS).clear();
    tx.objectStore(STORE_SYNC_QUEUE).clear();
    tx.onerror = () => emitDbError('clearAllData', tx.error);
  } catch (err) {
    emitDbError('clearAllData', err);
  }
}

// ---- Offline-First Sync Queue (Persisted in IndexedDB v2) ----
export async function listSyncQueue(): Promise<SyncQueueEntry[]> {
  const db = await openDb();
  if (!db) return Array.from(memorySyncQueue.values()).sort((a, b) => a.queuedAt - b.queuedAt);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SYNC_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_SYNC_QUEUE).getAll();
      req.onsuccess = () => {
        const list = ((req.result as SyncQueueEntry[]) || []).sort((a, b) => a.queuedAt - b.queuedAt);
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function enqueueSyncEntry(entry: SyncQueueEntry): Promise<void> {
  memorySyncQueue.set(entry.id, entry);
  await runPut(STORE_SYNC_QUEUE, entry, 'enqueueSync');
}

export async function removeSyncEntry(id: string): Promise<void> {
  memorySyncQueue.delete(id);
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_SYNC_QUEUE, 'readwrite');
    tx.objectStore(STORE_SYNC_QUEUE).delete(id);
  } catch (err) {
    emitDbError('removeSyncEntry', err);
  }
}

// ---- Page Version Snapshots (IndexedDB-backed + legacy localStorage fallback) ----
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
  source?: 'local' | 'cloud';
}

const SNAPSHOTS_KEY = 'mw_page_snapshots_v1';
const MAX_LOCAL_SNAPSHOTS = 60;
const MAX_LEGACY_SNAPSHOTS = 18;

export function listPageSnapshots(itemId?: string): PageSnapshot[] {
  const memList = Array.from(memorySnapshots.values());
  let legacyList: PageSnapshot[] = [];
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PageSnapshot[];
      if (Array.isArray(parsed)) legacyList = parsed;
    }
  } catch {
    legacyList = [];
  }
  const byId = new Map<string, PageSnapshot>();
  for (const s of [...legacyList, ...memList]) byId.set(s.id, s);
  const merged = Array.from(byId.values()).sort((a, b) => b.savedAt - a.savedAt);
  return itemId ? merged.filter((s) => s.itemId === itemId) : merged;
}

export async function listPageSnapshotsAsync(itemId?: string): Promise<PageSnapshot[]> {
  const db = await openDb();
  if (!db) return listPageSnapshots(itemId);
  const idbRows = await new Promise<PageSnapshot[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).getAll();
      req.onsuccess = () => resolve((req.result as PageSnapshot[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
  const byId = new Map<string, PageSnapshot>();
  for (const s of listPageSnapshots()) byId.set(s.id, s);
  for (const s of idbRows) {
    memorySnapshots.set(s.id, s);
    byId.set(s.id, s);
  }
  const merged = Array.from(byId.values()).sort((a, b) => b.savedAt - a.savedAt);
  return itemId ? merged.filter((s) => s.itemId === itemId) : merged;
}

export function savePageSnapshot(item: LessonItem): PageSnapshot | null {
  if (item.type !== 'note') return null;
  const rawInk = item.ink || [];
  const snap: PageSnapshot = {
    id: uid(),
    itemId: item.id,
    title: item.title || 'Untitled',
    subj: item.subj,
    savedAt: Date.now(),
    text: item.text || '',
    inkCount: rawInk.length,
    ink: rawInk, // Full strokes & images preserved in IndexedDB!
    bgColor: item.bgColor,
    darkInkBg: item.darkInkBg,
    tpl: item.tpl,
    source: 'local',
  };
  memorySnapshots.set(snap.id, snap);
  void runPut(STORE_SNAPSHOTS, snap, 'saveSnapshot').then((ok) => {
    if (ok) {
      // Prune only oldest snapshots beyond MAX_LOCAL_SNAPSHOTS
      void listPageSnapshotsAsync().then(async (all) => {
        if (all.length <= MAX_LOCAL_SNAPSHOTS) return;
        const stale = all.slice(MAX_LOCAL_SNAPSHOTS);
        const db = await openDb();
        if (!db) return;
        try {
          const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
          const store = tx.objectStore(STORE_SNAPSHOTS);
          stale.forEach((s) => {
            memorySnapshots.delete(s.id);
            store.delete(s.id);
          });
        } catch {
          // ignore prune error
        }
      });
    }
  });
  // Keep compact fallback copy in localStorage for instant synchronous UI boot
  try {
    const existing = listPageSnapshots().filter((s) => s.id !== snap.id);
    const totalBytesApprox = rawInk.reduce(
      (acc, s) => acc + (s.src ? s.src.length : s.points.length * 16),
      (item.text || '').length
    );
    const storeInk =
      totalBytesApprox < 220_000
        ? rawInk
        : rawInk.filter((s) => !s.src || s.src.length < 40_000);
    const compact: PageSnapshot = { ...snap, ink: storeInk };
    const next = [compact, ...existing].slice(0, MAX_LEGACY_SNAPSHOTS);
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
  } catch {
    // IndexedDB already holds full lossless snapshot
  }
  return snap;
}

export function deletePageSnapshot(snapshotId: string): PageSnapshot[] {
  memorySnapshots.delete(snapshotId);
  void openDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      tx.objectStore(STORE_SNAPSHOTS).delete(snapshotId);
    } catch (err) {
      emitDbError('deleteSnapshot', err);
    }
  });
  try {
    const next = listPageSnapshots().filter((s) => s.id !== snapshotId);
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return listPageSnapshots();
  }
}
