import { useCallback, useEffect, useRef, useState } from 'react';
import {
  enqueueSyncEntry,
  listSyncQueue,
  removeSyncEntry,
  subscribeDbErrors,
} from '../lib/db';
import {
  getDefaultBoardIdForSubject,
  saveCloudPage,
  deleteCloudPage,
} from '../services/boardCloudService';
import type { LessonItem } from '../types';
import type { SyncQueueEntry, SyncState } from '../types/cloud';

const DEBOUNCE_MS = 1600;
const MAX_RETRIES = 3;

export function useAutosaveSync(userUid: string | null, emailVerified: boolean) {
  const [syncState, setSyncState] = useState<SyncState>({
    status: userUid ? 'idle' : 'local-only',
    lastSyncedAt: null,
    pendingCount: 0,
    error: null,
  });

  const flushingRef = useRef(false);
  const timersRef = useRef<Map<string, number>>(new Map());
  const lastDigestRef = useRef<Map<string, string>>(new Map());
  const canCloudSync = Boolean(userUid && emailVerified);

  // Surface IndexedDB local write failures directly into syncState
  useEffect(() => {
    return subscribeDbErrors((msg) => {
      setSyncState((prev) => ({ ...prev, status: 'error', error: msg }));
    });
  }, []);

  const refreshQueueCount = useCallback(async () => {
    const q = await listSyncQueue();
    setSyncState((prev) => ({
      ...prev,
      pendingCount: q.length,
      status:
        prev.status === 'error'
          ? 'error'
          : !canCloudSync
          ? 'local-only'
          : q.length > 0 && typeof navigator !== 'undefined' && !navigator.onLine
          ? 'offline-queued'
          : prev.status,
    }));
    return q;
  }, [canCloudSync]);

  const flushQueue = useCallback(async () => {
    if (!canCloudSync || !userUid || flushingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncState((prev) => ({ ...prev, status: 'offline-queued' }));
      return;
    }
    const queue = await listSyncQueue();
    if (queue.length === 0) {
      setSyncState((prev) => ({
        ...prev,
        pendingCount: 0,
        status: prev.lastSyncedAt ? 'synced' : 'idle',
      }));
      return;
    }

    flushingRef.current = true;
    setSyncState((prev) => ({ ...prev, status: 'syncing', pendingCount: queue.length, error: null }));

    try {
      let remaining = queue.length;
      for (const entry of queue) {
        try {
          if (entry.kind === 'upsert_page') {
            const { item, order } = entry.payload as { item: LessonItem; order: number };
            await saveCloudPage(entry.boardId, item, order);
          } else if (entry.kind === 'delete_page' && entry.pageId) {
            await deleteCloudPage(entry.boardId, entry.pageId);
          }
          await removeSyncEntry(entry.id);
          remaining--;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (entry.retries + 1 >= MAX_RETRIES) {
            await removeSyncEntry(entry.id);
            remaining--;
          } else {
            await enqueueSyncEntry({ ...entry, retries: entry.retries + 1, lastError: msg });
          }
          setSyncState((prev) => ({
            ...prev,
            status: 'error',
            pendingCount: Math.max(0, remaining),
            error: msg.slice(0, 180),
          }));
        }
      }
      if (remaining <= 0) {
        setSyncState({
          status: 'synced',
          lastSyncedAt: Date.now(),
          pendingCount: 0,
          error: null,
        });
      }
    } finally {
      flushingRef.current = false;
    }
  }, [canCloudSync, userUid]);

  // Update status when auth changes & auto-flush queued items when back online
  useEffect(() => {
    if (!canCloudSync) {
      setSyncState((prev) => ({
        ...prev,
        status: prev.status === 'error' ? 'error' : 'local-only',
      }));
      return;
    }
    void refreshQueueCount().then(() => void flushQueue());
    const onOnline = () => void flushQueue();
    window.addEventListener('online', onOnline);
    const onOffline = () => {
      setSyncState((prev) => ({ ...prev, status: 'offline-queued' }));
    };
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [canCloudSync, flushQueue, refreshQueueCount]);

  // Clean up any pending debounce timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  const schedulePageSync = useCallback(
    (item: LessonItem, order = 0) => {
      if (item.type !== 'note') return;
      // Skip no-op writes
      const digest = `${item.title}|${item.subj}|${item.text?.length || 0}|${item.ink?.length || 0}|${item.bgColor || ''}|${item.updatedAt}`;
      if (lastDigestRef.current.get(item.id) === digest) return;
      lastDigestRef.current.set(item.id, digest);

      if (!canCloudSync || !userUid) {
        setSyncState((prev) => ({
          ...prev,
          status: prev.status === 'error' ? 'error' : 'local-only',
          lastSyncedAt: Date.now(),
        }));
        return;
      }

      const existingTimer = timersRef.current.get(item.id);
      if (existingTimer) window.clearTimeout(existingTimer);

      setSyncState((prev) => ({ ...prev, status: 'saving-local' }));
      const timer = window.setTimeout(() => {
        timersRef.current.delete(item.id);
        const boardId = getDefaultBoardIdForSubject(userUid, item.subj);
        const entry: SyncQueueEntry = {
          id: `page_${item.id}`,
          kind: 'upsert_page',
          boardId,
          pageId: item.id,
          payload: { item, order },
          queuedAt: Date.now(),
          retries: 0,
        };
        void enqueueSyncEntry(entry).then(() => {
          void refreshQueueCount();
          void flushQueue();
        });
      }, DEBOUNCE_MS);
      timersRef.current.set(item.id, timer);
    },
    [canCloudSync, userUid, flushQueue, refreshQueueCount]
  );

  const schedulePageDelete = useCallback(
    (item: LessonItem) => {
      if (!canCloudSync || !userUid || item.type !== 'note') return;
      const boardId = getDefaultBoardIdForSubject(userUid, item.subj);
      const entry: SyncQueueEntry = {
        id: `del_${item.id}`,
        kind: 'delete_page',
        boardId,
        pageId: item.id,
        payload: {},
        queuedAt: Date.now(),
        retries: 0,
      };
      void enqueueSyncEntry(entry).then(() => void flushQueue());
    },
    [canCloudSync, userUid, flushQueue]
  );

  return {
    syncState,
    schedulePageSync,
    schedulePageDelete,
    flushQueue,
  };
}
