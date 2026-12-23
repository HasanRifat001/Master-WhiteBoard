import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { PhoneCompanionView } from './components/PhoneCompanionView.tsx';
import { StudentLiveView } from './components/StudentLiveView.tsx';
import './index.css';

const params = new URLSearchParams(window.location.search);
const mcqCode = params.get('mcq');
const remoteCode = params.get('remote');
const liveCode = params.get('live');

createRoot(document.getElementById('root')!).render(
  mcqCode ? (
    <PhoneCompanionView mode="mcq" code={mcqCode} />
  ) : remoteCode ? (
    <PhoneCompanionView mode="remote" code={remoteCode} />
  ) : liveCode ? (
    <StudentLiveView code={liveCode} />
  ) : (
    <App />
  ),
);

