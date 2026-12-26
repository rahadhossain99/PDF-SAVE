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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>
);
