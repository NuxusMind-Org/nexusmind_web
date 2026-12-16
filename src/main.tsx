import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { DehydratedState } from '@tanstack/react-query';
import App from '@/app/App';
import { initTokenManager } from '@/api/tokenManager';
import '@/libs/i18n';

declare global {
  interface Window {
    __REACT_QUERY_STATE__?: DehydratedState;
  }
}

// Initialize token management, proactive refresh timers, and multi-tab sync
initTokenManager();

const rootEl = document.getElementById('root')!;
const dehydratedState = window.__REACT_QUERY_STATE__ ?? null;

const appElement = (
  <StrictMode>
    <App dehydratedState={dehydratedState} />
  </StrictMode>
);

if (rootEl.hasAttribute('data-ssr') && rootEl.hasChildNodes()) {
  hydrateRoot(rootEl, appElement);
} else {
  createRoot(rootEl).render(appElement);
}
