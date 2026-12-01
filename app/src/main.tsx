import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from './App';
import './styles.css';
import './card.css';

// Optional: Halyard Display from an Adobe Fonts kit (falls back to Instrument Sans).
const kit = import.meta.env.VITE_ADOBE_KIT as string | undefined;
if (kit) {
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = `https://use.typekit.net/${kit}.css`;
  document.head.append(l);
}

// A hosted preview (VITE_PREVIEW=1) keeps routes in memory, for pages that can't own the URL.
const PREVIEW = !!import.meta.env.VITE_PREVIEW;
const Router = PREVIEW ? MemoryRouter : BrowserRouter;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD && !PREVIEW) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
