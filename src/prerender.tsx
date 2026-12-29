import React from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './app';
import { seed } from './data/seed';
import { live, load } from './lib/backend';
import { mergeLive } from './lib/clean';
import { StoreProvider } from './lib/store';
import type { DB } from './types';
import { allRoutes, pageTitle, PRIVATE } from './lib/seo';

/* ---------- Prerender Exports & SSR Helper ---------- */

export { seed, allRoutes, pageTitle, PRIVATE };

/** Reads the live catalogue while building, so search engines see real products. */
export const fetchLive = async (): Promise<DB | null> =>
  live ? mergeLive(seed, await load(false)) : null;

export const render = (route: { page: string; slug: string }, data?: DB) =>
  renderToString(
    <StoreProvider initial={route} data={data}>
      <App />
    </StoreProvider>
  );