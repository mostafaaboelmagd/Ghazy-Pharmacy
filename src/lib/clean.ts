import type { Coll, DB, Settings, T } from '../types';
import { seed } from '../data/seed';

/**
 * Makes any Firestore document safe to render. Missing or wrongly typed fields get a default,
 * so a half-filled document (for example only { name, price }) never breaks a page.
 */
const N: T = { ar: '', en: '' };
const BLANK: Record<Coll, Record<string, unknown>> = {
  products: { id: '', name: N, brand: '', category: '', also: [], price: 0, discount: 0, stock: 0, status: 'available', short: N, description: N, benefits: N, howto: N, warnings: N, size: '', ingredients: [], skins: [], concerns: [], step: 'none', actives: [], gentle: false, ask_first: true, review: false, is_new: false, best: 0, created: '', rating: 0, images: [] },
  categories: { id: '', name: N, grp: 'skin', image: '', intro: N, sort: 99 },
  brands: { id: '', name: '', intro: N, featured: false, image: '' },
  ingredients: { id: '', name: N, does: N },
  concerns: { id: '', name: N, sort: 99 },
  offers: { id: '', title: N, text: N, percent: 0, products: [], image: '', active: false },
  bundles: { id: '', title: N, text: N, price: 0, products: [], image: '', active: false },
  routines: { id: '', title: N, intro: N, image: '', when: N, steps: [], note: N },
  articles: { id: '', title: N, intro: N, body: N, image: '', minutes: 3, date: '2026-01-01', products: [] },
  banners: { id: '', kind: 'announcement', text: N, sub: N, image: '', active: false, sort: 99 },
  codes: { id: '', percent: 0, active: false },
  settings: seed.settings[0] as unknown as Record<string, unknown>,
  orders: { id: '', name: '', phone: '', address: '', area: '', notes: '', lines: [], subtotal: 0, discount: 0, code: '', delivery: 0, total: 0, status: 'new', created: '', customer: null },
  messages: { id: '', topic: 'general', name: '', phone: '', text: '', product: '', created: '', done: false },
  prescriptions: { id: '', name: '', phone: '', notes: '', created: '', done: false },
  reviews: { id: '', product: '', name: '', stars: 5, text: '', created: '', approved: false },
};
const isText = (v: unknown): v is T => !!v && typeof v === 'object' && !Array.isArray(v) && 'ar' in v && 'en' in v;
const text = (v: unknown, d: T): T => {
  if (typeof v === 'string') return { ar: v, en: v };
  const o = (v && typeof v === 'object' ? v : {}) as Partial<T>; const s = (x: unknown) => (typeof x === 'string' ? x : '');
  return s(o.ar) || s(o.en) ? { ar: s(o.ar) || s(o.en), en: s(o.en) || s(o.ar) } : v === undefined ? d : { ar: '', en: '' };
};
const list = (v: unknown): any[] => (Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined) : []);

export function cleanRow(coll: Coll, row: any): any {
  const out: any = { ...row };
  for (const [k, d] of Object.entries(BLANK[coll])) {
    const v = row?.[k];
    if (isText(d)) out[k] = text(v, d);
    else if (Array.isArray(d)) out[k] = v === undefined ? structuredClone(d) : list(v);
    else if (typeof d === 'number') out[k] = v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? d : Number(v);
    else if (typeof d === 'boolean') out[k] = typeof v === 'boolean' ? v : d;
    else if (typeof d === 'string') out[k] = typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d;
    else out[k] = v ?? d;
  }
  if (coll === 'products' && !['available', 'request', 'unavailable'].includes(out.status)) out.status = 'available';
  if (coll === 'orders') { if (!['new', 'review', 'confirmed', 'preparing', 'completed', 'cancelled'].includes(out.status)) out.status = 'new'; out.lines = out.lines.map((l: any) => ({ kind: l.kind === 'b' ? 'b' : 'p', id: String(l.id ?? ''), name: String(l.name ?? ''), qty: Number(l.qty) || 1, price: Number(l.price) || 0 })); }
  if (coll === 'routines') out.steps = out.steps.map((s: any) => ({ title: text(s.title, N), text: text(s.text, N), products: list(s.products) }));
  if (coll === 'settings') out.areas = list(out.areas).map((a: any) => ({ name: text(a.name, N), fee: Number(a.fee) || 0 })).filter((a) => a.name.ar || a.name.en);
  return out;
}

export const CATALOGUE: Coll[] = ['products', 'categories', 'brands', 'ingredients', 'concerns', 'offers', 'bundles', 'routines', 'articles', 'banners'];

/**
 * Lays what Firestore returned over the starter data.
 *  - Not loaded (no permission, not requested): the starter rows stay. Nothing is ever replaced by a blank list.
 *  - Loaded but not set up yet: Firestore rows win by id, starter rows fill the rest.
 *  - Set up (listed in settings/main.ready): Firestore is the only source, so an emptied list stays empty.
 */
export function mergeLive(base: DB, got: Partial<DB>): DB {
  const next = { ...base } as any;
  const cfg = cleanRow('settings', { ...base.settings[0], ...(got.settings?.[0] ?? {}) }) as Settings;
  next.settings = [cfg];
  const ready = list(cfg.ready);
  for (const [k, rows] of Object.entries(got) as [Coll, any[]][]) {
    if (k === 'settings' || !Array.isArray(rows)) continue;
    const clean = rows.map((r) => cleanRow(k, r));
    if (!CATALOGUE.includes(k) || ready.includes(k)) next[k] = clean;
    else { const ids = new Set(clean.map((r) => r.id)); next[k] = [...clean, ...(base[k] as any[]).filter((r) => !ids.has(r.id))]; }
  }
  // Ratings only ever come from reviews the pharmacy approved.
  const stars: Record<string, number[]> = {};
  for (const r of next.reviews) if (r.approved) (stars[r.product] ??= []).push(r.stars);
  next.products = next.products.map((p: any) => ({ ...p, rating: stars[p.id] ? stars[p.id].reduce((a, b) => a + b, 0) / stars[p.id].length : 0 }));
  return next;
}
/** Catalogue sections still showing starter data. */
export const notReady = (db: DB): Coll[] => CATALOGUE.filter((c) => !list(db.settings?.[0]?.ready).includes(c));
