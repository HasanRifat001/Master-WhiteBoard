import React from 'react';
import {
  Cloud,
  CloudOff,
  AlertCircle,
  Loader2,
  Check,
  HardDrive,
  LogIn,
} from 'lucide-react';
import type { SyncState } from '../types/cloud';

interface SyncStatusPillProps {
  syncState: SyncState;
  userEmail: string | null;
  signingIn: boolean;
  onSignIn: () => void;
  onRetry: () => void;
  onOpenShare?: () => void;
}

export const SyncStatusPill: React.FC<SyncStatusPillProps> = ({
  syncState,
  userEmail,
  signingIn,
  onSignIn,
  onRetry,
}) => {
  const { status, pendingCount, error, lastSyncedAt } = syncState;

  if (!userEmail) {
    return (
      <button
        type="button"
        onClick={onSignIn}
        disabled={signingIn}
        className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 transition hover:border-[#7c1627] hover:text-[#7c1627] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        title="Sign in with Google to enable cloud sync, sharing, and cross-device recovery. Local boards stay saved offline."
      >
        {signingIn ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <HardDrive className="h-3.5 w-3.5 text-slate-500" />
        )}
        <span className="hidden sm:inline">Local · Sign in</span>
        <LogIn className="h-3 w-3 sm:hidden" />
      </button>
    );
  }

  let label = 'Cloud ready';
  let tone =
    'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
  let icon: React.ReactNode = <Cloud className="h-3.5 w-3.5 text-slate-500" />;

  if (status === 'saving-local') {
    label = 'Saving…';
    icon = <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />;
    tone = 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200';
  } else if (status === 'syncing') {
    label = pendingCount > 0 ? `Syncing (${pendingCount})…` : 'Syncing…';
    icon = <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />;
    tone = 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200';
  } else if (status === 'synced') {
    label = 'Synced';
    icon = <Check className="h-3.5 w-3.5 text-emerald-600" />;
    tone = 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200';
  } else if (status === 'offline-queued') {
    label = pendingCount > 0 ? `Offline (${pendingCount})` : 'Offline';
    icon = <CloudOff className="h-3.5 w-3.5 text-amber-600" />;
    tone = 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200';
  } else if (status === 'error') {
    label = 'Sync error';
    icon = <AlertCircle className="h-3.5 w-3.5 text-rose-600" />;
    tone = 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200';
  }

  const tip =
    status === 'error'
      ? `${error || 'Sync failed'} — click to retry`
      : lastSyncedAt
      ? `Signed in as ${userEmail} · Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}`
      : `Signed in as ${userEmail}`;

  return (
    <button
      type="button"
      onClick={status === 'error' || status === 'offline-queued' ? onRetry : undefined}
      title={tip}
      className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition ${tone} ${
        status === 'error' ? 'cursor-pointer hover:opacity-90' : 'cursor-default'
      }`}
    >
      {icon}
      <span className="hidden md:inline">{label}</span>
    </button>
  );
};
