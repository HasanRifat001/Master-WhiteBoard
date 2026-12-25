import React, { useEffect, useState } from 'react';
import { WifiOff, X } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setDismissed(false);
    };
    const onOffline = () => {
      setIsOnline(false);
      setDismissed(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline || dismissed) return null;

  return (
    <div className="no-print fixed bottom-4 left-4 z-50 flex max-w-[92vw] items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>
        Offline Mode — Boards, ink, calculator, graphs, geometry &amp; saved formulas/searches work without internet.
      </span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="ml-1 rounded p-0.5 hover:bg-amber-700"
        aria-label="Dismiss offline notice"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
