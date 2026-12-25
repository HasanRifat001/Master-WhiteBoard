import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { PhoneCompanionView } from './components/PhoneCompanionView.tsx';
import { StudentLiveView } from './components/StudentLiveView.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Ignore SW registration errors inside restricted preview iframes
    },
  });
}

const params = new URLSearchParams(window.location.search);
const mcqCode = params.get('mcq');
const remoteCode = params.get('remote');
const liveCode = params.get('live');

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary scope="Master Whiteboard">
    <AuthProvider>
      {mcqCode ? (
        <PhoneCompanionView mode="mcq" code={mcqCode} />
      ) : remoteCode ? (
        <PhoneCompanionView mode="remote" code={remoteCode} />
      ) : liveCode ? (
        <StudentLiveView code={liveCode} />
      ) : (
        <App />
      )}
    </AuthProvider>
  </ErrorBoundary>
);
