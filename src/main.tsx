import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme/ThemeProvider';
import { initPwaInstallListener, registerServiceWorker } from './services/pwaService';

import './theme/tokens.css';
import './theme/components.css';
import './theme/animations.css';

initPwaInstallListener();
registerServiceWorker();

// Suppress browser long-press context menu on non-input UI elements for native app feel
window.addEventListener('contextmenu', (e) => {
  const target = e.target as HTMLElement | null;
  if (target && target.closest('input, textarea, [contenteditable="true"]')) return;
  e.preventDefault();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>
);
