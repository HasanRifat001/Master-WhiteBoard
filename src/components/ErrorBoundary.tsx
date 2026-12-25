import React from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  scope?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isPermissionError: boolean;
  isOfflineError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isPermissionError: false,
      isOfflineError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || String(error || 'Unexpected error');
    let parsedMessage = raw;
    let isPermissionError = raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions');
    let isOfflineError = raw.includes('offline') || raw.includes('network-request-failed');
    try {
      const json = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (json && typeof json.error === 'string') {
        parsedMessage = `${json.error}${json.path ? ` (${json.operationType || 'op'} at ${json.path})` : ''}`;
        if (json.error.includes('permission') || json.error.includes('insufficient')) {
          isPermissionError = true;
        }
        if (json.error.includes('offline')) isOfflineError = true;
      }
    } catch {
      // plain error message
    }
    return {
      hasError: true,
      message: parsedMessage.slice(0, 320),
      isPermissionError,
      isOfflineError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.scope || 'app'}]`, error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({
      hasError: false,
      message: '',
      isPermissionError: false,
      isOfflineError: false,
    });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    const { isOfflineError, isPermissionError, message } = this.state;
    return (
      <div className="flex min-h-[220px] w-full flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/80 p-6 text-center text-slate-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-slate-100">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200">
          {isOfflineError ? <WifiOff className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
        </div>
        <h2 className="text-base font-bold">
          {isOfflineError
            ? 'Connection unavailable'
            : isPermissionError
            ? 'Permission denied'
            : `Something went wrong${this.props.scope ? ` in ${this.props.scope}` : ''}`}
        </h2>
        <p className="mt-1.5 max-w-md text-xs text-slate-600 dark:text-slate-300">
          Your saved local boards are safe in IndexedDB. Try recovering below or reload the page.
        </p>
        {message && (
          <code className="mt-3 max-w-lg break-words rounded-lg border border-rose-200 bg-white/80 px-3 py-2 text-[11px] text-rose-800 dark:border-rose-800 dark:bg-slate-900/70 dark:text-rose-200">
            {message}
          </code>
        )}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#61111e]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Reload App
          </button>
        </div>
      </div>
    );
  }
}
