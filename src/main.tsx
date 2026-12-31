import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

// Intercept and ignore third-party browser extension errors (e.g. attempting to reassign window.fetch)
window.addEventListener('error', (event) => {
  if (
    (event.filename && event.filename.startsWith('chrome-extension://')) ||
    (event.message && event.message.includes('Cannot set property fetch'))
  ) {
    event.preventDefault();
    event.stopPropagation();
    return true;
  }
}, true);

window.addEventListener('unhandledrejection', (event) => {
  const reason = String(event.reason || '');
  if (reason.includes('chrome-extension://') || reason.includes('Cannot set property fetch')) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
