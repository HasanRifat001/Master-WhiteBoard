import { useCallback, useEffect, useRef, useState } from 'react';
import type { InkStroke } from '../types';
import type { CollabServerMessage, CollabUserPresence } from '../types/cloud';

interface UseCollabRoomOptions {
  userName: string;
  onRemoteStrokeCreate: (pageId: string, stroke: InkStroke) => void;
  onRemoteStrokeUpdate: (pageId: string, stroke: InkStroke) => void;
  onRemoteStrokeDelete: (pageId: string, strokeId: string) => void;
  onRemotePageClear: (pageId: string) => void;
  onRoomHydrate?: (strokesByPage: Record<string, InkStroke[]>) => void;
}

const CURSOR_COLORS = ['#7c1627', '#1d4ed8', '#15803d', '#d97706', '#7e22ce', '#0f766e'];
const CURSOR_THROTTLE_MS = 60;

function pickColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length];
}

export function useCollabRoom(opts: UseCollabRoomOptions) {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [participants, setParticipants] = useState<CollabUserPresence[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<
    Record<string, { name: string; color: string; pageId: string; x: number; y: number; ts: number }>
  >({});

  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef<string>(`c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const isRemoteRef = useRef(false);
  const pendingQueueRef = useRef<string[]>([]);
  const lastCursorSentRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    const encoded = JSON.stringify(payload);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(encoded);
    } else if (roomId) {
      pendingQueueRef.current.push(encoded);
      if (pendingQueueRef.current.length > 100) pendingQueueRef.current.shift();
    }
  }, [roomId]);

  const disconnect = useCallback(() => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    wsRef.current?.close();
    wsRef.current = null;
    pendingQueueRef.current = [];
    setRoomId(null);
    setConnected(false);
    setParticipants([]);
    setRemoteCursors({});
  }, []);

  const connect = useCallback((targetRoomId: string) => {
    const clean = targetRoomId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
    if (!clean) return;
    setRoomId(clean);
  }, []);

  useEffect(() => {
    if (!roomId || typeof window === 'undefined') return;
    let disposed = false;

    const openSocket = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/collab?room=${encodeURIComponent(roomId)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        setConnected(true);
        const myColor = pickColor(clientIdRef.current);
        ws.send(
          JSON.stringify({
            type: 'user:join',
            clientId: clientIdRef.current,
            name: (optsRef.current.userName || 'Teacher').slice(0, 40),
            color: myColor,
            role: 'editor',
          })
        );
        // Flush any buffered local deltas created during brief disconnect
        const queued = pendingQueueRef.current.splice(0, pendingQueueRef.current.length);
        queued.forEach((raw) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(raw);
        });
      };

      ws.onmessage = (ev) => {
        let msg: CollabServerMessage;
        try {
          msg = JSON.parse(String(ev.data)) as CollabServerMessage;
        } catch {
          return;
        }
        if (msg.type === 'room:state') {
          setParticipants(msg.participants || []);
          isRemoteRef.current = true;
          try {
            optsRef.current.onRoomHydrate?.(msg.strokesByPage || {});
          } finally {
            isRemoteRef.current = false;
          }
        } else if (msg.type === 'user:joined') {
          setParticipants((prev) =>
            prev.some((p) => p.clientId === msg.user.clientId) ? prev : [...prev, msg.user]
          );
        } else if (msg.type === 'user:left') {
          setParticipants((prev) => prev.filter((p) => p.clientId !== msg.clientId));
          setRemoteCursors((prev) => {
            if (!prev[msg.clientId]) return prev;
            const next = { ...prev };
            delete next[msg.clientId];
            return next;
          });
        } else if (msg.type === 'cursor:moved') {
          if (msg.clientId === clientIdRef.current) return;
          setRemoteCursors((prev) => ({
            ...prev,
            [msg.clientId]: {
              name: msg.name,
              color: msg.color,
              pageId: msg.pageId,
              x: msg.x,
              y: msg.y,
              ts: Date.now(),
            },
          }));
        } else if (msg.type === 'object:created' && msg.actorId !== clientIdRef.current) {
          isRemoteRef.current = true;
          try {
            optsRef.current.onRemoteStrokeCreate(msg.pageId, msg.stroke);
          } finally {
            isRemoteRef.current = false;
          }
        } else if (msg.type === 'object:updated' && msg.actorId !== clientIdRef.current) {
          isRemoteRef.current = true;
          try {
            optsRef.current.onRemoteStrokeUpdate(msg.pageId, msg.stroke);
          } finally {
            isRemoteRef.current = false;
          }
        } else if (msg.type === 'object:deleted' && msg.actorId !== clientIdRef.current) {
          isRemoteRef.current = true;
          try {
            optsRef.current.onRemoteStrokeDelete(msg.pageId, msg.strokeId);
          } finally {
            isRemoteRef.current = false;
          }
        } else if (msg.type === 'page:cleared' && msg.actorId !== clientIdRef.current) {
          isRemoteRef.current = true;
          try {
            optsRef.current.onRemotePageClear(msg.pageId);
          } finally {
            isRemoteRef.current = false;
          }
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!disposed) {
          reconnectTimerRef.current = window.setTimeout(openSocket, 2200);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    openSocket();
    return () => {
      disposed = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [roomId]);

  const emitStrokeDiff = useCallback(
    (pageId: string, prev: InkStroke[], next: InkStroke[]) => {
      if (!roomId || isRemoteRef.current) return;
      const prevMap = new Map(prev.map((s) => [s.id, s]));
      const nextMap = new Map(next.map((s) => [s.id, s]));
      if (prev.length > 0 && next.length === 0) {
        sendRaw({ type: 'page:clear', pageId, actorId: clientIdRef.current });
        return;
      }
      for (const s of next) {
        const old = prevMap.get(s.id);
        if (!old) {
          sendRaw({ type: 'object:create', pageId, stroke: s, actorId: clientIdRef.current });
        } else if (
          old.points.length !== s.points.length ||
          old.x !== s.x ||
          old.y !== s.y ||
          old.w !== s.w ||
          old.h !== s.h ||
          old.color !== s.color ||
          old.rotation !== s.rotation
        ) {
          sendRaw({ type: 'object:update', pageId, stroke: s, actorId: clientIdRef.current });
        }
      }
      for (const old of prev) {
        if (!nextMap.has(old.id)) {
          sendRaw({ type: 'object:delete', pageId, strokeId: old.id, actorId: clientIdRef.current });
        }
      }
    },
    [roomId, sendRaw]
  );

  const emitCursor = useCallback(
    (pageId: string, x: number, y: number) => {
      if (!roomId || !connected) return;
      const now = Date.now();
      if (now - lastCursorSentRef.current < CURSOR_THROTTLE_MS) return;
      lastCursorSentRef.current = now;
      sendRaw({
        type: 'cursor:move',
        clientId: clientIdRef.current,
        name: (optsRef.current.userName || 'Teacher').slice(0, 40),
        color: pickColor(clientIdRef.current),
        pageId,
        x,
        y,
      });
    },
    [roomId, connected, sendRaw]
  );

  return {
    roomId,
    connected,
    participants,
    remoteCursors,
    connect,
    disconnect,
    emitStrokeDiff,
    emitCursor,
  };
}
