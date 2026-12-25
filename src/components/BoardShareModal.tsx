import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudUpload,
  Copy,
  Globe,
  Link2,
  Lock,
  LogOut,
  Radio,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { copyLinkReliable, getPublicShareOrigin } from '../lib/shareUrl';
import {
  getDefaultBoardIdForSubject,
  listBoardShareInvites,
  syncLocalBoardBatchToCloud,
  updateBoardSharing,
  upsertBoardShareInvite,
} from '../services/boardCloudService';
import type { LessonItem, Subject } from '../types';
import type { BoardShareInvite, CollabUserPresence } from '../types/cloud';
import { useAuth } from '../contexts/AuthContext';

interface BoardShareModalProps {
  open: boolean;
  subject: Subject;
  items: LessonItem[];
  collabConnected: boolean;
  collabParticipants: CollabUserPresence[];
  collabRoomId: string | null;
  onStartCollab: (boardId: string) => void;
  onStopCollab: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const BoardShareModal: React.FC<BoardShareModalProps> = ({
  open,
  subject,
  items,
  collabConnected,
  collabParticipants,
  collabRoomId,
  onStartCollab,
  onStopCollab,
  onNotify,
  onClose,
}) => {
  const { user, signingIn, authError, signInWithGoogle, logout } = useAuth();
  const [shareMode, setShareMode] = useState<'private' | 'link-view' | 'link-edit'>('private');
  const [emailDraft, setEmailDraft] = useState('');
  const [roleDraft, setRoleDraft] = useState<'viewer' | 'editor'>('editor');
  const [invites, setInvites] = useState<BoardShareInvite[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [syncResult, setSyncResult] = useState('');

  const boardId = user ? getDefaultBoardIdForSubject(user.uid, subject) : `local_${subject.toLowerCase()}`;
  const shareUrl = `${getPublicShareOrigin()}/?collab=${encodeURIComponent(collabRoomId || boardId)}`;

  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    listBoardShareInvites(boardId)
      .then((rows) => {
        if (active) setInvites(rows.filter((r) => !r.revoked));
      })
      .catch(() => {
        // Board doc may not exist in cloud until first sync
      });
    return () => {
      active = false;
    };
  }, [open, user, boardId]);

  if (!open) return null;

  const handleSyncNow = async () => {
    if (!user) return;
    setBusy(true);
    setSyncResult('');
    try {
      const res = await syncLocalBoardBatchToCloud(items, subject);
      setSyncResult(`Synced ${res.syncedCount} page(s) to cloud.`);
      onNotify(`Synced ${res.syncedCount} ${subject} page(s) to Cloud Firestore.`);
    } catch (err) {
      setSyncResult(err instanceof Error ? err.message : 'Cloud sync failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleModeChange = async (mode: 'private' | 'link-view' | 'link-edit') => {
    setShareMode(mode);
    if (!user) return;
    setBusy(true);
    try {
      await syncLocalBoardBatchToCloud(items, subject);
      await updateBoardSharing(
        boardId,
        mode,
        invites.map((i) => i.email)
      );
      onNotify(`Board access updated to ${mode}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update share settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailDraft.trim().toLowerCase();
    if (!user || !clean.includes('@')) return;
    setBusy(true);
    try {
      await syncLocalBoardBatchToCloud(items, subject);
      const saved = await upsertBoardShareInvite(boardId, clean, roleDraft, false);
      const nextInvites = [...invites.filter((i) => i.email !== clean), saved];
      setInvites(nextInvites);
      await updateBoardSharing(
        boardId,
        shareMode,
        nextInvites.map((i) => i.email)
      );
      setEmailDraft('');
      onNotify(`Invited ${clean} as ${roleDraft}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not invite collaborator.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (inv: BoardShareInvite) => {
    if (!user) return;
    setBusy(true);
    try {
      await upsertBoardShareInvite(boardId, inv.email, inv.role, true);
      const nextInvites = invites.filter((i) => i.id !== inv.id);
      setInvites(nextInvites);
      await updateBoardSharing(
        boardId,
        shareMode,
        nextInvites.map((i) => i.email)
      );
      onNotify(`Revoked access for ${inv.email}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not revoke invite.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyLinkReliable(shareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Cloud Sync, Share &amp; Live Collab
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {subject} Notebook · Real-time multi-cursor board &amp; Firestore cloud backup
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="thin-scroll flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Live WebSocket Collaboration Section */}
          <section className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-emerald-900 dark:text-emerald-200">
                <Radio className={`h-4 w-4 ${collabConnected ? 'animate-pulse text-emerald-600' : 'text-slate-500'}`} />
                Live Multi-Cursor Collaboration
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:bg-slate-900 dark:text-emerald-300">
                {collabConnected ? `${collabParticipants.length} online` : 'Off'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Start a real-time WebSocket room so co-teachers can draw strokes and see live cursors together.
            </p>
            <div className="flex flex-wrap gap-2">
              {!collabConnected ? (
                <button
                  type="button"
                  onClick={() => onStartCollab(boardId)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                >
                  <Radio className="h-3.5 w-3.5" />
                  Start Live Collab Room
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-bold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Link Copied' : 'Copy Collab Link'}
                  </button>
                  <button
                    type="button"
                    onClick={onStopCollab}
                    className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300"
                  >
                    Leave Room
                  </button>
                </>
              )}
            </div>
            {collabConnected && collabParticipants.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {collabParticipants.map((p) => (
                  <span
                    key={p.clientId}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-900"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Firebase Auth & Cloud Sync */}
          {!user ? (
            <section className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-700 dark:bg-slate-800/60">
              <CloudUpload className="mx-auto h-7 w-7 text-[#7c1627] dark:text-[#f1a7b3]" />
              <div className="font-bold text-slate-900 dark:text-white">
                Sign in for Cloud Sync &amp; Sharing
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Your whiteboard works offline in IndexedDB anytime. Sign in with Google to save boards to Firestore, store images in Firebase Storage, and invite collaborators.
              </p>
              {authError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
                  {authError}
                </div>
              )}
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-4 py-2 font-bold text-white hover:bg-[#61111e] disabled:opacity-60"
              >
                {signingIn ? 'Signing in…' : 'Sign in with Google'}
              </button>
            </section>
          ) : (
            <section className="space-y-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900 dark:text-white">
                    {user.displayName || 'Teacher'}
                  </div>
                  <div className="truncate text-[10px] text-slate-500">{user.email}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSyncNow}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#7c1627] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#61111e] disabled:opacity-50"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                    title="Sign out"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {syncResult && (
                <div className="rounded-md bg-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {syncResult}
                </div>
              )}

              {/* Share Mode Selector */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  Board Access
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'private' as const, label: 'Private', Icon: Lock },
                    { id: 'link-view' as const, label: 'Link View', Icon: Link2 },
                    { id: 'link-edit' as const, label: 'Link Edit', Icon: Globe },
                  ].map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleModeChange(id)}
                      className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                        shareMode === id
                          ? 'border-[#7c1627] bg-[#fcf3f5] text-[#7c1627] dark:bg-[#2c1419] dark:text-[#f1c4cb]'
                          : 'border-slate-200 text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Invite Collaborator */}
              <form onSubmit={handleInvite} className="flex flex-wrap gap-1.5 pt-1">
                <input
                  type="email"
                  required
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="co-teacher@gmail.com"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={roleDraft}
                  onChange={(e) => setRoleDraft(e.target.value as 'viewer' | 'editor')}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Invite
                </button>
              </form>

              {invites.length > 0 && (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {invites.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-800 dark:text-slate-100">
                          {inv.email}
                        </div>
                        <div className="text-[10px] capitalize text-slate-500">{inv.role}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRevoke(inv)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Revoke access"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
