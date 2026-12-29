import type { Area, Bundle, CartLine, DB, Lang, Product, Settings, Status, T } from '../types';
import { seed } from '../data/seed';

/* ---------- Formatting & Lookup ---------- */

export const money = (n: number, l: Lang) =>
  l === 'ar'
    ? `${Math.round(n).toLocaleString('en-US')} ج.م`
    : `EGP ${Math.round(n).toLocaleString('en-US')}`;

export const STATUS: Record<Status, T> = {
  available: { ar: 'متاح الآن', en: 'Available now' },
  request: { ar: 'متاح بالطلب', en: 'Available on request' },
  unavailable: { ar: 'غير متاح حاليًا', en: 'Currently unavailable' },
};

/** Always returns a complete settings object, even before Firestore answers or when settings/main does not exist. */
export const settings = (db?: Partial<DB> | null): Settings => {
  const cfg = (Array.isArray(db?.settings) ? db.settings[0] : undefined) as Partial<Settings> | undefined;
  return { ...seed.settings[0], ...(cfg ?? {}), areas: areasOf(cfg ?? seed.settings[0]) };
};

/** Delivery areas, or an empty list. Never throws. */
export const areasOf = (cfg?: Partial<Settings> | null): Area[] =>
  Array.isArray(cfg?.areas) ? cfg.areas : [];

/** Finds the saved area a customer typed, in Arabic or English. Undefined means the pharmacy sets the fee itself. */
export const areaOf = (cfg: Partial<Settings> | null | undefined, typed: string): Area | undefined => {
  const q = norm(typed).trim();
  return q ? areasOf(cfg).find((a) => norm(a.name.ar).trim() === q || norm(a.name.en).trim() === q) : undefined;
};

export const byId = <X extends { id: string }>(list: X[], id: string) =>
  list.find((x) => x.id === id);

/* ---------- Pricing & Bundles ---------- */

/** The larger of the product's own discount and any active offer. */
export function priceOf(db: DB, p: Product) {
  const offer = Math.max(
    0,
    ...db.offers
      .filter((o) => o.active && o.products.includes(p.id))
      .map((o) => Number(o.percent))
  );
  const pct = Math.min(90, Math.max(Number(p.discount) || 0, offer));
  return { now: Math.round(p.price * (1 - pct / 100)), was: p.price, pct };
}

export function bundleOf(db: DB, b: Bundle) {
  const items = b.products.map((id) => byId(db.products, id)).filter(Boolean) as Product[];
  const was = items.reduce((s, p) => s + p.price, 0);
  const missing = items.length < b.products.length;
  const status: Status =
    missing || items.some((p) => p.status === 'unavailable')
      ? 'unavailable'
      : items.some((p) => p.status === 'request')
        ? 'request'
        : 'available';

  return {
    items,
    was,
    now: b.price,
    pct: was > b.price ? Math.round((1 - b.price / was) * 100) : 0,
    status,
  };
}

/* ---------- Cart & Totals ---------- */

export interface ResolvedLine {
  line: CartLine;
  title: T;
  image: string;
  price: number;
  was: number;
  status: Status;
  review: boolean;
  ok: boolean;
  max: number;
  page: string;
}

export function resolveCart(db: DB, cart: CartLine[]): ResolvedLine[] {
  return cart.flatMap((line) => {
    if (line.kind === 'b') {
      const b = byId(db.bundles, line.id);
      if (!b) return [];
      const c = bundleOf(db, b);
      return [
        {
          line,
          title: b.title,
          image: b.image,
          price: c.now,
          was: Math.max(c.was, c.now),
          status: c.status,
          review: false,
          ok: b.active && c.status !== 'unavailable',
          max: 10,
          page: 'offers',
        },
      ];
    }

    const p = byId(db.products, line.id);
    if (!p) return [];
    const c = priceOf(db, p);

    return [
      {
        line,
        title: p.name,
        image: p.images[0],
        price: c.now,
        was: c.was,
        status: p.status,
        review: p.review,
        ok: p.status !== 'unavailable',
        max: p.status === 'available' ? Math.max(1, p.stock) : 10,
        page: 'product',
      },
    ];
  });
}

export function totals(db: DB, cart: CartLine[], area: string, code: string) {
  const lines = resolveCart(db, cart);
  const good = lines.filter((l) => l.ok);
  const s = settings(db);
  const subtotal = good.reduce((n, l) => n + l.price * l.line.qty, 0);
  const c = db.codes.find((x) => x.active && x.id.toUpperCase() === code.trim().toUpperCase());
  const discount = c ? Math.round((subtotal * Number(c.percent)) / 100) : 0;
  const a = areaOf(s, area);
  const free = s.free_over > 0 && subtotal - discount >= s.free_over;
  const delivery = !good.length ? 0 : a ? (free ? 0 : Number(a.fee)) : 0;

  return {
    lines,
    good,
    subtotal,
    discount,
    code: c?.id ?? '',
    delivery,
    free,
    /** Something was typed. */
    areaChosen: !!area.trim(),
    /** The fee is known. Otherwise the pharmacy sets it when it confirms. */
    feeKnown: !!a || free,
    total: subtotal - discount + delivery,
  };
}

/* ---------- Search ---------- */

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u200e]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[’']/g, '');

/** Every word must match somewhere in name, brand, category, ingredient or concern. Name matches rank first. */
export function search(db: DB, q: string): Product[] {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  return db.products
    .map((p) => {
      const name = norm(`${p.name.ar} ${p.name.en}`);
      const rest = norm(
        [
          byId(db.brands, p.brand)?.name,
          ...[p.category, ...p.also].flatMap((c) =>
            Object.values(byId(db.categories, c)?.name ?? {})
          ),
          ...p.ingredients.flatMap((i) =>
            Object.values(byId(db.ingredients, i)?.name ?? {})
          ),
          ...p.concerns.flatMap((i) =>
            Object.values(byId(db.concerns, i)?.name ?? {})
          ),
        ].join(' ')
      );

      if (!words.every((w) => name.includes(w) || rest.includes(w))) return { p, s: -1 };
      return { p, s: words.filter((w) => name.includes(w)).length * 1000 + p.best };
    })
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.p);
}