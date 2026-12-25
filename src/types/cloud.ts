import { InkStroke, LessonItem, PaperTemplate, Subject } from '../types';

export type BoardShareRole = 'owner' | 'editor' | 'viewer';

export type SyncStatus =
  | 'local-only'
  | 'idle'
  | 'saving-local'
  | 'syncing'
  | 'synced'
  | 'offline-queued'
  | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: number | null;
  pendingCount: number;
  error: string | null;
}

export interface CloudBoardMeta {
  id: string;
  ownerId: string;
  title: string;
  subject: Subject;
  shareMode: 'private' | 'link-view' | 'link-edit';
  collaboratorEmails: string[];
  pageCount: number;
  deletedAt: number; // 0 = active
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedAtMs: number;
}

export interface CloudBoardPage {
  id: string;
  boardId: string;
  ownerId: string;
  order: number;
  type: LessonItem['type'];
  subj: Subject;
  title: string;
  tpl: PaperTemplate;
  bgColor: string;
  bgKind: 'solid' | 'gradient' | 'image';
  bgImageStoragePath: string;
  darkInkBg: boolean;
  text: string;
  strokes: InkStroke[]; // compact vector strokes; oversized assets offloaded to Storage
  assetPaths: string[];
  audioStoragePath: string;
  bookmarked: boolean;
  tags: string[];
  updatedAtMs: number;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudVersionSnapshot {
  id: string;
  boardId: string;
  ownerId: string;
  label: string;
  pageId: string;
  pageTitle: string;
  subject: Subject;
  strokeCount: number;
  pageCount: number;
  textPreview: string;
  storageSnapshotPath: string; // non-empty when stored in Firebase Storage
  inlineStrokes?: InkStroke[];
  inlineText?: string;
  bgColor?: string;
  darkInkBg?: boolean;
  tpl?: PaperTemplate;
  createdBy: string;
  createdAtMs: number;
  createdAt?: unknown;
}

export interface BoardShareInvite {
  id: string; // sanitized lowercase email key or share token
  boardId: string;
  ownerId: string;
  email: string;
  role: 'viewer' | 'editor';
  revoked: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SyncQueueEntry {
  id: string;
  kind: 'upsert_page' | 'delete_page' | 'upsert_board' | 'delete_board' | 'upload_asset';
  boardId: string;
  pageId?: string;
  payload: unknown;
  queuedAt: number;
  retries: number;
  lastError?: string;
}

export interface CollabUserPresence {
  clientId: string;
  name: string;
  color: string;
  role: BoardShareRole;
  pageId: string | null;
  cursor?: { x: number; y: number } | null;
  lastSeen: number;
}

export type CollabServerMessage =
  | {
      type: 'room:state';
      boardId: string;
      participants: CollabUserPresence[];
      strokesByPage: Record<string, InkStroke[]>;
    }
  | { type: 'user:joined'; user: CollabUserPresence }
  | { type: 'user:left'; clientId: string }
  | { type: 'cursor:moved'; clientId: string; name: string; color: string; pageId: string; x: number; y: number }
  | { type: 'object:created'; pageId: string; stroke: InkStroke; actorId: string }
  | { type: 'object:updated'; pageId: string; stroke: InkStroke; actorId: string }
  | { type: 'object:deleted'; pageId: string; strokeId: string; actorId: string }
  | { type: 'page:cleared'; pageId: string; actorId: string }
  | { type: 'error'; message: string };
