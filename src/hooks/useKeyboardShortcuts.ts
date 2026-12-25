import { useEffect, useRef } from 'react';

/**
 * Attaches a single global `keydown` listener on mount and delegates to the latest
 * handler ref, avoiding per-render addEventListener/removeEventListener churn.
 */
export function useKeyboardShortcuts(handler: (e: KeyboardEvent) => void): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      handlerRef.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
