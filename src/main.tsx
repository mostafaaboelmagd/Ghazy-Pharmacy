import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { StoreProvider } from './lib/store';

/* ---------- Application Entry Point ---------- */

createRoot(document.getElementById('root')!).render(
  <StoreProvider>
    <App />
  </StoreProvider>
);