import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
  uploadString,
} from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from '../firebase/config';
import type { InkStroke, LessonItem, Subject } from '../types';
import type {
  BoardShareInvite,
  CloudBoardMeta,
  CloudBoardPage,
  CloudVersionSnapshot,
} from '../types/cloud';

// Keep payloads strictly aligned with firebase-blueprint.json & firestore.rules
const MAX_TITLE_LEN = 120;
const MAX_TEXT_LEN = 200_000;
const MAX_STROKES_INLINE = 400;
const MAX_INLINE_BYTES = 720_000; // safely below Firestore 1 MiB document cap
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB per asset
const SAFE_ID_RE = /^[a-zA-Z0-9_\-]+$/;

export function sanitizeId(raw: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned && SAFE_ID_RE.test(cleaned) ? cleaned : `id_${Date.now().toString(36)}`;
}

export function sanitizeEmailKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 120);
}

export function estimateJsonBytes(val: unknown): number {
  try {
    return new Blob([JSON.stringify(val)]).size;
  } catch {
    return JSON.stringify(val).length * 2;
  }
}

export function getDefaultBoardIdForSubject(uid: string, subject: Subject): string {
  return sanitizeId(`board_${uid.slice(0, 12)}_${subject.toLowerCase()}`);
}

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required for cloud sync.');
  return uid;
}

function stripLargeBase64FromStrokes(strokes: InkStroke[]): {
  compact: InkStroke[];
  oversizedAssets: Array<{ strokeId: string; src: string }>;
} {
  const compact: InkStroke[] = [];
  const oversizedAssets: Array<{ strokeId: string; src: string }> = [];
  for (const s of strokes.slice(0, MAX_STROKES_INLINE)) {
    if (s.src && s.src.startsWith('data:') && s.src.length > 48_000) {
      oversizedAssets.push({ strokeId: s.id, src: s.src });
      compact.push({ ...s, src: '' });
    } else {
      compact.push(s);
    }
  }
  return { compact, oversizedAssets };
}

/**
 * Firestore forbids both `undefined` field values and nested arrays (`InkPoint[]` = `[x, y, w?][]`).
 * Convert strokes to plain objects without undefined keys and flatten points into `{ x, y, w? }`.
 */
function serializeStrokesForFirestore(strokes: InkStroke[]): Array<Record<string, unknown>> {
  return (strokes || []).slice(0, MAX_STROKES_INLINE).map((stroke) => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(stroke)) {
      if (v === undefined) continue;
      if (typeof v === 'number' && !Number.isFinite(v)) continue;
      if (k === 'points') continue;
      clean[k] = v;
    }
    const pts = Array.isArray(stroke.points)
      ? stroke.points
          .filter((p): p is [number, number, number?] => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
          .map((p) => {
            const obj: { x: number; y: number; w?: number } = { x: p[0], y: p[1] };
            if (typeof p[2] === 'number' && Number.isFinite(p[2])) {
              obj.w = p[2];
            }
            return obj;
          })
      : [];
    clean.points = pts;
    return clean;
  });
}

function deserializeStrokesFromFirestore(raw: unknown): InkStroke[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const obj = (item || {}) as Record<string, unknown>;
    const rawPts = Array.isArray(obj.points) ? obj.points : [];
    const points = rawPts.map((pt) => {
      if (Array.isArray(pt)) {
        return pt.length >= 3 && typeof pt[2] === 'number'
          ? ([Number(pt[0]) || 0, Number(pt[1]) || 0, pt[2]] as [number, number, number])
          : ([Number(pt[0]) || 0, Number(pt[1]) || 0] as [number, number]);
      }
      const p = (pt || {}) as { x?: unknown; y?: unknown; w?: unknown };
      const x = Number(p.x) || 0;
      const y = Number(p.y) || 0;
      return typeof p.w === 'number' && Number.isFinite(p.w)
        ? ([x, y, p.w] as [number, number, number])
        : ([x, y] as [number, number]);
    });
    return { ...(obj as unknown as InkStroke), points };
  });
}

export async function uploadAssetDataUrl(
  boardId: string,
  assetId: string,
  dataUrl: string
): Promise<{ path: string; url: string }> {
  const uid = requireUid();
  if (!dataUrl.startsWith('data:')) {
    throw new Error('Asset must be a valid data URL.');
  }
  if (dataUrl.length > MAX_UPLOAD_BYTES * 1.4) {
    throw new Error('Asset exceeds 10 MB upload limit.');
  }
  const safeBoard = sanitizeId(boardId);
  const safeAsset = sanitizeId(assetId);
  const storagePath = `users/${uid}/boards/${safeBoard}/assets/${safeAsset}`;
  const fileRef = ref(storage, storagePath);
  await uploadString(fileRef, dataUrl, 'data_url');
  const url = await getDownloadURL(fileRef);
  return { path: storagePath, url };
}

export async function uploadAssetFile(
  boardId: string,
  assetId: string,
  file: Blob,
  contentType = 'application/octet-stream'
): Promise<{ path: string; url: string }> {
  const uid = requireUid();
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds 10 MB upload limit.');
  }
  const safeBoard = sanitizeId(boardId);
  const safeAsset = sanitizeId(assetId);
  const storagePath = `users/${uid}/boards/${safeBoard}/assets/${safeAsset}`;
  const fileRef = ref(storage, storagePath);
  await uploadBytes(fileRef, file, { contentType });
  const url = await getDownloadURL(fileRef);
  return { path: storagePath, url };
}

export async function deleteStorageAsset(storagePath: string): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // ignore missing file
  }
}

export async function ensureUserProfile(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const userPath = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        displayName: (user.displayName || 'Teacher').slice(0, 80),
        email: (user.email || '').slice(0, 140),
        photoURL: (user.photoURL || '').slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: (user.displayName || 'Teacher').slice(0, 80),
        photoURL: (user.photoURL || '').slice(0, 400),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function ensureBoardMeta(
  boardId: string,
  title: string,
  subject: Subject,
  pageCount = 1
): Promise<CloudBoardMeta> {
  const uid = requireUid();
  const safeBoard = sanitizeId(boardId);
  const path = `boards/${safeBoard}`;
  const boardRef = doc(db, 'boards', safeBoard);
  const cleanTitle = (title || `${subject} Board`).slice(0, MAX_TITLE_LEN);
  const nowMs = Date.now();
  const safePageCount = Math.max(0, Math.min(500, Math.round(pageCount)));

  const createPayload = {
    ownerId: uid,
    title: cleanTitle,
    subject,
    shareMode: 'private' as const,
    collaboratorEmails: [] as string[],
    pageCount: safePageCount,
    deletedAt: 0,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  let snapExists = false;
  let existingData: Omit<CloudBoardMeta, 'id'> | null = null;
  let getFailed = false;
  try {
    const snap = await getDoc(boardRef);
    snapExists = snap.exists();
    if (snapExists) {
      existingData = snap.data() as Omit<CloudBoardMeta, 'id'>;
    }
  } catch {
    // Non-existent board doc read can be rejected before rules finish propagating; attempt create directly.
    getFailed = true;
  }

  if (!snapExists) {
    try {
      await setDoc(boardRef, createPayload);
      return { id: safeBoard, ...createPayload };
    } catch (err) {
      handleFirestoreError(err, getFailed ? OperationType.WRITE : OperationType.CREATE, path);
    }
  }

  try {
    if (existingData && existingData.ownerId === uid) {
      await updateDoc(boardRef, {
        title: cleanTitle,
        pageCount: safePageCount,
        updatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: safeBoard,
      ...(existingData || createPayload),
      title: cleanTitle,
      pageCount: safePageCount,
      updatedAtMs: nowMs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listUserBoards(): Promise<CloudBoardMeta[]> {
  const uid = requireUid();
  const path = 'boards';
  try {
    const q = query(
      collection(db, 'boards'),
      where('ownerId', '==', uid),
      orderBy('updatedAtMs', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CloudBoardMeta, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudPage(
  boardId: string,
  item: LessonItem,
  order = 0
): Promise<CloudBoardPage> {
  const uid = requireUid();
  const safeBoard = sanitizeId(boardId);
  const safePage = sanitizeId(item.id);
  const pagePath = `boards/${safeBoard}/pages/${safePage}`;

  await ensureBoardMeta(safeBoard, `${item.subj} Notebook`, item.subj, Math.max(1, order + 1));

  // Offload oversized images inside strokes & page background to Firebase Storage
  const assetPaths: string[] = [];
  const { compact, oversizedAssets } = stripLargeBase64FromStrokes(item.ink || []);
  const strokesFinal = [...compact];

  for (const asset of oversizedAssets) {
    try {
      const uploaded = await uploadAssetDataUrl(safeBoard, `${safePage}_${asset.strokeId}`, asset.src);
      assetPaths.push(uploaded.path);
      const target = strokesFinal.find((s) => s.id === asset.strokeId);
      if (target) target.src = uploaded.url;
    } catch {
      // Keep page sync alive even if Storage bucket isn't activated yet
    }
  }

  let bgImageStoragePath = '';
  if (item.bgKind === 'image' && item.bgImage && item.bgImage.startsWith('data:')) {
    try {
      const up = await uploadAssetDataUrl(safeBoard, `${safePage}_bg`, item.bgImage);
      bgImageStoragePath = up.path;
      assetPaths.push(up.path);
    } catch {
      bgImageStoragePath = '';
    }
  }

  let audioStoragePath = '';
  if (item.audioUrl && item.audioUrl.startsWith('data:')) {
    try {
      const up = await uploadAssetDataUrl(safeBoard, `${safePage}_audio`, item.audioUrl);
      audioStoragePath = up.path;
      assetPaths.push(up.path);
    } catch {
      audioStoragePath = '';
    }
  }

  const nowMs = item.updatedAt || Date.now();
  let safeStrokes = strokesFinal;
  if (estimateJsonBytes(safeStrokes) > MAX_INLINE_BYTES) {
    safeStrokes = strokesFinal.map((s) => ({
      ...s,
      points: s.points.length > 240 ? s.points.filter((_, i) => i % 2 === 0) : s.points,
    }));
  }

  const payload: Omit<CloudBoardPage, 'id'> = {
    boardId: safeBoard,
    ownerId: uid,
    order: Math.max(0, Math.min(1000, order)),
    type: item.type,
    subj: item.subj,
    title: (item.title || 'Untitled').slice(0, MAX_TITLE_LEN),
    tpl: item.tpl || 'grid',
    bgColor: (item.bgColor || '#ffffff').slice(0, 180),
    bgKind: item.bgKind || 'solid',
    bgImageStoragePath: bgImageStoragePath.slice(0, 300),
    darkInkBg: Boolean(item.darkInkBg),
    text: (item.text || '').slice(0, MAX_TEXT_LEN),
    strokes: safeStrokes,
    assetPaths: assetPaths.slice(0, 40),
    audioStoragePath: audioStoragePath.slice(0, 300),
    bookmarked: Boolean(item.bookmarked),
    tags: (item.tags || []).map((t) => String(t).slice(0, 40)).slice(0, 15),
    updatedAtMs: nowMs,
    updatedBy: uid,
  };

  const firestoreStrokes = serializeStrokesForFirestore(safeStrokes);
  try {
    const pageRef = doc(db, 'boards', safeBoard, 'pages', safePage);
    const existing = await getDoc(pageRef);
    if (!existing.exists()) {
      await setDoc(pageRef, {
        ...payload,
        strokes: firestoreStrokes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(pageRef, {
        title: payload.title,
        order: payload.order,
        tpl: payload.tpl,
        bgColor: payload.bgColor,
        bgKind: payload.bgKind,
        bgImageStoragePath: payload.bgImageStoragePath,
        darkInkBg: payload.darkInkBg,
        text: payload.text,
        strokes: firestoreStrokes,
        assetPaths: payload.assetPaths,
        audioStoragePath: payload.audioStoragePath,
        bookmarked: payload.bookmarked,
        tags: payload.tags,
        updatedAtMs: payload.updatedAtMs,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
    return { id: safePage, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, pagePath);
  }
}

export async function listCloudPages(boardId: string): Promise<CloudBoardPage[]> {
  requireUid();
  const safeBoard = sanitizeId(boardId);
  const path = `boards/${safeBoard}/pages`;
  try {
    const q = query(collection(db, 'boards', safeBoard, 'pages'), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Omit<CloudBoardPage, 'id'>;
      return {
        id: d.id,
        ...data,
        strokes: deserializeStrokesFromFirestore(data.strokes),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteCloudPage(boardId: string, pageId: string): Promise<void> {
  requireUid();
  const safeBoard = sanitizeId(boardId);
  const safePage = sanitizeId(pageId);
  const path = `boards/${safeBoard}/pages/${safePage}`;
  try {
    await deleteDoc(doc(db, 'boards', safeBoard, 'pages', safePage));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudVersionSnapshot(
  boardId: string,
  item: LessonItem,
  label = 'Manual checkpoint'
): Promise<CloudVersionSnapshot> {
  const uid = requireUid();
  const safeBoard = sanitizeId(boardId);
  const verId = sanitizeId(`ver_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `boards/${safeBoard}/versions/${verId}`;

  const rawInk = item.ink || [];
  let storageSnapshotPath = '';
  let inlineStrokes: InkStroke[] | undefined = rawInk;
  const approx = estimateJsonBytes({ ink: rawInk, text: item.text || '' });
  if (approx > 250_000) {
    inlineStrokes = [];
    try {
      const target = `users/${uid}/boards/${safeBoard}/versions/${verId}.json`;
      await uploadString(
        ref(storage, target),
        JSON.stringify({ ink: rawInk, text: item.text || '' }),
        'raw',
        { contentType: 'application/json' }
      );
      storageSnapshotPath = target;
    } catch {
      storageSnapshotPath = '';
    }
  }

  const nowMs = Date.now();
  const payload = {
    boardId: safeBoard,
    ownerId: uid,
    label: label.slice(0, 80),
    pageId: sanitizeId(item.id),
    pageTitle: (item.title || 'Untitled').slice(0, MAX_TITLE_LEN),
    subject: item.subj,
    strokeCount: rawInk.length,
    pageCount: 1,
    textPreview: (item.text || '').slice(0, 280),
    storageSnapshotPath,
    inlineStrokes: inlineStrokes || [],
    inlineText: storageSnapshotPath ? '' : (item.text || '').slice(0, 50_000),
    bgColor: (item.bgColor || '#ffffff').slice(0, 120),
    darkInkBg: Boolean(item.darkInkBg),
    tpl: item.tpl || 'grid',
    createdBy: uid,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'boards', safeBoard, 'versions', verId), {
      ...payload,
      inlineStrokes: serializeStrokesForFirestore(payload.inlineStrokes),
    });
    return { id: verId, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listCloudVersionSnapshots(boardId: string): Promise<CloudVersionSnapshot[]> {
  requireUid();
  const safeBoard = sanitizeId(boardId);
  const path = `boards/${safeBoard}/versions`;
  try {
    const q = query(
      collection(db, 'boards', safeBoard, 'versions'),
      orderBy('createdAtMs', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Omit<CloudVersionSnapshot, 'id'>;
      return {
        id: d.id,
        ...data,
        inlineStrokes: deserializeStrokesFromFirestore(data.inlineStrokes),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateBoardSharing(
  boardId: string,
  shareMode: 'private' | 'link-view' | 'link-edit',
  collaboratorEmails: string[]
): Promise<void> {
  requireUid();
  const safeBoard = sanitizeId(boardId);
  const cleanEmails = Array.from(
    new Set(collaboratorEmails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes('@')))
  ).slice(0, 20);
  const path = `boards/${safeBoard}`;
  try {
    await updateDoc(doc(db, 'boards', safeBoard), {
      shareMode,
      collaboratorEmails: cleanEmails,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertBoardShareInvite(
  boardId: string,
  email: string,
  role: 'viewer' | 'editor',
  revoked = false
): Promise<BoardShareInvite> {
  const uid = requireUid();
  const safeBoard = sanitizeId(boardId);
  const cleanEmail = email.trim().toLowerCase().slice(0, 140);
  const shareId = sanitizeEmailKey(cleanEmail);
  const path = `boards/${safeBoard}/shares/${shareId}`;
  try {
    const shareRef = doc(db, 'boards', safeBoard, 'shares', shareId);
    const snap = await getDoc(shareRef);
    const data = {
      boardId: safeBoard,
      ownerId: uid,
      email: cleanEmail,
      role,
      revoked,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(shareRef, { ...data, createdAt: serverTimestamp() });
    } else {
      await updateDoc(shareRef, data);
    }
    return { id: shareId, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listBoardShareInvites(boardId: string): Promise<BoardShareInvite[]> {
  requireUid();
  const safeBoard = sanitizeId(boardId);
  const path = `boards/${safeBoard}/shares`;
  try {
    const q = query(collection(db, 'boards', safeBoard, 'shares'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BoardShareInvite, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function syncLocalBoardBatchToCloud(
  items: LessonItem[],
  subject: Subject
): Promise<{ syncedCount: number; boardId: string }> {
  const uid = requireUid();
  const boardId = getDefaultBoardIdForSubject(uid, subject);
  const subjectNotes = items.filter((it) => it.subj === subject && it.type === 'note');
  await ensureBoardMeta(boardId, `${subject} Notebook`, subject, subjectNotes.length || 1);
  let syncedCount = 0;
  for (let i = 0; i < subjectNotes.length; i++) {
    await saveCloudPage(boardId, subjectNotes[i], i);
    syncedCount++;
  }
  return { syncedCount, boardId };
}

export async function softDeleteCloudBoard(boardId: string): Promise<void> {
  requireUid();
  const safeBoard = sanitizeId(boardId);
  const path = `boards/${safeBoard}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'boards', safeBoard), {
      deletedAt: Date.now(),
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
