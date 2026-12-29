import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  Account,
  CartLine,
  Coll,
  DB,
  FinderAnswers,
  Lang,
  Order,
  OrderStatus,
  SavedRoutine,
  T,
} from '../types';
import { seed } from '../data/seed';
import * as api from './backend';
import { byId, resolveCart, settings, totals } from './catalog';
import { CATALOGUE, mergeLive, notReady } from './clean';

/* ---------- Storage Helpers ---------- */

const KEY = 'lumiere.v1';
const browser = typeof window !== 'undefined';

const read = <X,>(k: string, d: X): X => {
  try {
    return browser ? (JSON.parse(localStorage.getItem(`${KEY}.${k}`) ?? 'null') ?? d) : d;
  } catch {
    return d;
  }
};

const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(`${KEY}.${k}`, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};

const emptyOrdersDb = (base: DB): DB => ({
  ...base,
  orders: [],
});

/* ---------- Routing & Assets ---------- */

// The hosted build uses real paths (/product/x). The preview build uses plain #product-x links.
export interface Route {
  page: string;
  slug: string;
}

export const parse = (): Route => {
  if (!browser) return { page: 'home', slug: '' };

  if (__MODE__ === 'hash') {
    const h = location.hash.slice(1);
    const i = h.indexOf('-');
    return {
      page: (i < 0 ? h : h.slice(0, i)) || 'home',
      slug: i < 0 ? '' : h.slice(i + 1),
    };
  }

  const [page = 'home', slug = ''] = location.pathname.split('/').filter(Boolean);
  return { page, slug: decodeURIComponent(slug) };
};

export const href = (page: string, slug = '') =>
  __MODE__ === 'hash'
    ? `#${page}${slug ? `-${slug}` : ''}`
    : page === 'home'
      ? '/'
      : `/${page}${slug ? `/${slug}` : ''}`;

export const asset = (src: string) =>
  !src || /^(data:|https?:|blob:|\/)/.test(src)
    ? src
    : __MODE__ === 'hash'
      ? src
      : `/${src}`;

/* ---------- Context Types ---------- */

export interface WaDraft {
  text: string;
  title: T;
  note?: T;
  file?: File | null;
}

interface Ctx {
  db: DB;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (ar: string, en: string) => string;
  tx: (v?: T) => string;

  route: Route;
  go: (page: string, slug?: string) => void;
  query: string;
  setQuery: (q: string) => void;

  cart: CartLine[];
  add: (id: string, qty?: number, kind?: 'p' | 'b', quiet?: boolean) => void;
  setQty: (l: CartLine, qty: number) => void;
  clearCart: () => void;

  area: string;
  setArea: (a: string) => void;
  code: string;
  setCode: (c: string) => void;
  sum: ReturnType<typeof totals>;

  wish: string[];
  toggleWish: (id: string) => void;

  account: Account | null;
  setAccount: (a: Account | null) => void;
  saved: SavedRoutine[];
  saveRoutine: (name: string, products: string[]) => void;
  dropRoutine: (id: string) => void;

  finder: FinderAnswers | null;
  setFinder: (f: FinderAnswers | null) => void;

  save: (coll: Coll, row: any) => Promise<boolean>;
  remove: (coll: Coll, id: string) => Promise<boolean>;
  submit: (coll: 'messages' | 'prescriptions' | 'reviews', row: any) => Promise<boolean>;
  place: (o: {
    name: string;
    phone: string;
    address: string;
    notes: string;
  }) => Promise<Order | null>;
  resetDemo: () => void;
  importStarter: () => Promise<boolean>;
  move: (o: Order, status: OrderStatus) => Promise<boolean>;

  wa: WaDraft | null;
  openWa: (w: WaDraft | null) => void;
  quick: string;
  setQuick: (id: string) => void;
  toast: string;
  say: (m: string) => void;

  loading: boolean;
  error: string;
  reload: () => void;
  adminOpen: boolean;
  setAdminOpen: (v: boolean) => void;
  link: (page: string, slug?: string) => string;
}

const C = createContext<Ctx>(null as never);

export const useStore = () => useContext(C);

export const blankFinder: FinderAnswers = {
  skin: '',
  concerns: [],
  sens: '',
  budget: '',
  using: [],
  usingText: '',
  pre: [],
};

/* ---------- Live Catalogue Cache ---------- */

/** The public catalogue is remembered for a few minutes, so moving around the site does not read Firestore again. */
const FRESH = 5 * 60_000;
const cached = (): Partial<DB> | null => {
  const c = read<{ at: number; data: Partial<DB> } | null>('live', null);
  return api.live && c && Date.now() - c.at < FRESH ? c.data : null;
};

/** Date plus random letters: visitors cannot read the order list, so they cannot count it. */
const orderId = () => {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  const tail = [...crypto.getRandomValues(new Uint8Array(5))].map((x) => abc[x % abc.length]).join('');
  return `GH-${String(d.getFullYear()).slice(2)}${two(d.getMonth() + 1)}${two(d.getDate())}-${tail}`;
};

/* ---------- Provider ---------- */

export function StoreProvider({
  children,
  initial,
  data,
}: {
  children: React.ReactNode;
  initial?: Route;
  data?: DB;
}) {
  const [db, setDb] = useState<DB>(() => {
    if (data) return data;
    if (api.live) return mergeLive(seed, cached() ?? {});
    const savedDb = api.live ? {} : read<Partial<DB>>('db', {});
    const initialDb = {
      ...emptyOrdersDb(seed),
      ...savedDb,
    } as DB;
    if (!api.live && savedDb.orders === undefined) {
      write('db', { ...savedDb, orders: [] });
    }
    return initialDb;
  });
  const dbRef = useRef(db);
  dbRef.current = db;

  const [lang, setLangState] = useState<Lang>(() => read<Lang>('lang', 'ar'));
  const [route, setRoute] = useState<Route>(() => initial ?? parse());
  const [query, setQuery] = useState('');

  const [cart, setCart] = useState<CartLine[]>(() => read('cart', []));
  const [area, setArea] = useState(() => read('area', ''));
  const [code, setCode] = useState('');
  const [wish, setWish] = useState<string[]>(() => read('wish', []));

  const [account, setAcc] = useState<Account | null>(() => {
    const stored = read<Account | null>('account', null);
    const a = api.live && !stored?.refresh ? null : stored;
    api.useSession(a);
    return a;
  });

  const [saved, setSaved] = useState<SavedRoutine[]>(() => read('routines', []));
  const [finder, setFinder] = useState<FinderAnswers | null>(null);

  const [wa, openWa] = useState<WaDraft | null>(null);
  const [quick, setQuick] = useState('');
  const [toast, setToast] = useState('');

  const [loading, setLoading] = useState(() => api.live && !data && !cached());
  const [error, setError] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  /* ----- Helpers ----- */

  const say = useCallback((m: string) => {
    setToast(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3200);
  }, []);

  const t = useCallback((ar: string, en: string) => (lang === 'ar' ? ar : en), [lang]);
  const tx = useCallback((v?: T) => (v ? v[lang] || v.en || v.ar : ''), [lang]);

  const fail = (e: unknown) => {
    say(e instanceof Error ? e.message : String(e));
    return false;
  };

  /* ----- Effects ----- */

  useEffect(() => {
    const f = () => setRoute(parse());
    addEventListener('hashchange', f);
    addEventListener('popstate', f);
    return () => {
      removeEventListener('hashchange', f);
      removeEventListener('popstate', f);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    write('lang', lang);
  }, [lang]);

  useEffect(() => {
    write('cart', cart);
  }, [cart]);

  useEffect(() => {
    write('wish', wish);
  }, [wish]);

  useEffect(() => {
    write('area', area);
  }, [area]);

  useEffect(() => {
    write('routines', saved);
  }, [saved]);

  /* ----- Data Loading ----- */

  /** Lays what Firestore returned over the starter data. Sections that did not load keep their starter rows. */
  const accept = (d: Partial<DB>) => {
    const { orders, messages, prescriptions, codes, ...open } = d;
    const next = mergeLive(seed, d);
    write('live', {
      at: Date.now(),
      data: { ...open, reviews: d.reviews?.filter((r) => r.approved) },
    });
    dbRef.current = next;
    setDb(next);
    return next;
  };

  const reload = useCallback(() => {
    if (!api.live) return;

    setError('');

    const old = account ? null : cached(); // signed-in people always get fresh data
    if (old) {
      setDb(mergeLive(seed, old));
    } else {
      api
        .load(!!account?.admin)
        .then(accept)
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }

    if (account) {
      api
        .loadMine(account.id)
        .then((m) => {
          setWish((w) => [...new Set([...w, ...m.wish])]);
          setSaved(m.routines);
        })
        .catch(() => {});
    }
  }, [account?.id, account?.admin]);

  useEffect(reload, [reload]);

  // A remembered sign-in is checked again on each visit, so changes to the admin role apply.
  useEffect(() => {
    if (!api.live || !account) return;
    api
      .restore(account)
      .then(setAccount)
      .catch((e) => {
        if (e.code === 400 || e.code === 401) {
          setAccount(null);
          say(e.message);
        }
      });
  }, []);

  /* ----- Navigation ----- */

  const go = useCallback((page: string, slug = '') => {
    const h = href(page, slug);
    if (__MODE__ === 'hash') {
      if (location.hash !== h) location.hash = h;
    } else if (location.pathname !== h) {
      history.pushState(null, '', h);
    }
    setRoute({ page, slug });
    window.scrollTo(0, 0);
  }, []);

  const link = (page: string, slug = '') => {
    const base =
      settings(db).site_url ||
      (browser
        ? (window as { SITE_URL?: string }).SITE_URL ??
          (__MODE__ === 'path' ? location.origin : '')
        : '');
    return base.replace(/[#/]$/, '') + href(page, slug);
  };

  /* ----- Database Mutations ----- */

  const put = (coll: Coll, fn: (rows: any[]) => any[]) => {
    const next = { ...dbRef.current, [coll]: fn(dbRef.current[coll] as any[]) } as DB;

    if (!api.live) {
      const changed = read<Partial<DB>>('db', {});
      if (!write('db', { ...changed, [coll]: next[coll] })) {
        say(
          t(
            'مساحة هذا المتصفح ممتلئة. استخدمي صورة أصغر.',
            'This browser’s storage is full. Use a smaller image.'
          )
        );
        return false;
      }
    }

    dbRef.current = next;
    setDb(next);
    return true;
  };

  const forget = () => {
    try {
      localStorage.removeItem(`${KEY}.live`);
    } catch {
      /* storage blocked */
    }
  };

  /** Before the first edit of a section, copy its starter rows to Firestore. Otherwise saving one row would hide the rest. */
  const ensure = async (coll: Coll) => {
    if (!CATALOGUE.includes(coll) || !notReady(dbRef.current).includes(coll)) return;
    await api.setUp(coll, seed[coll] as any[]);
    const s = settings(dbRef.current);
    put('settings', () => [{ ...s, ready: [...(s.ready ?? []), coll] }]);
  };

  const importStarter: Ctx['importStarter'] = async () => {
    try {
      for (const c of notReady(dbRef.current)) await ensure(c);
      forget();
      return true;
    } catch (e) {
      return fail(e);
    }
  };

  /** Order status and stock change together in one Firestore transaction. */
  const move: Ctx['move'] = async (o, status) => {
    try {
      await api.moveOrder(o.id, status, (kind, id) =>
        kind === 'b' ? byId(dbRef.current.bundles, id)?.products ?? [] : [id]
      );
      accept(await api.load(true));
      return true;
    } catch (e) {
      return fail(e);
    }
  };

  const save: Ctx['save'] = async (coll, row) => {
    try {
      if (api.live) {
        await ensure(coll);
        await api.saveRow(coll, row);
        forget();
      }
    } catch (e) {
      return fail(e);
    }
    return put(coll, (rows) =>
      rows.some((r) => r.id === row.id)
        ? rows.map((r) => (r.id === row.id ? row : r))
        : [row, ...rows]
    );
  };

  const remove: Ctx['remove'] = async (coll, id) => {
    try {
      if (api.live) {
        await ensure(coll);
        await api.removeRow(coll, id);
        forget();
      }
    } catch (e) {
      return fail(e);
    }
    return put(coll, (rows) => rows.filter((r) => r.id !== id));
  };

  const submit: Ctx['submit'] = async (coll, row) => {
    try {
      if (api.live) {
        await api.insertRow(coll, row);
        return true;
      }
    } catch (e) {
      return fail(e);
    }
    return put(coll, (rows) => [row, ...rows]);
  };

  /* ----- Cart & Wishlist ----- */

  const add: Ctx['add'] = (id, qty = 1, kind = 'p', quiet) => {
    const line = resolveCart(db, [{ kind, id, qty }])[0];
    if (!line?.ok) {
      say(t('هذا المنتج غير متاح حاليًا', 'This item is currently unavailable'));
      return;
    }

    setCart((c) => {
      const old = c.find((l) => l.kind === kind && l.id === id);
      return old
        ? c.map((l) => (l === old ? { ...l, qty: Math.min(line.max, l.qty + qty) } : l))
        : [...c, { kind, id, qty: Math.min(line.max, qty) }];
    });

    if (!quiet) say(t('أضيف إلى السلة', 'Added to cart'));
  };

  const setQty: Ctx['setQty'] = (l, qty) =>
    setCart((c) =>
      qty < 1
        ? c.filter((x) => !(x.kind === l.kind && x.id === l.id))
        : c.map((x) => (x.kind === l.kind && x.id === l.id ? { ...x, qty } : x))
    );

  const toggleWish = (id: string) => {
    const on = !wish.includes(id);
    setWish((w) => (on ? [id, ...w] : w.filter((x) => x !== id)));
    if (api.live && account) api.setWish(account.id, id, on).catch(fail);
    say(on ? t('أضيف إلى المفضلة', 'Added to wishlist') : t('أزيل من المفضلة', 'Removed from wishlist'));
  };

  /* ----- Account & Routines ----- */

  const setAccount = (a: Account | null) => {
    api.useSession(a);
    setAcc(a);
    write('account', a);
    if (!a) setAdminOpen(false);
  };

  const saveRoutine = (name: string, products: string[]) => {
    const r = {
      id: browser && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name,
      products,
      created: new Date().toISOString(),
    };
    setSaved((s) => [r, ...s]);
    if (api.live && account) api.setRoutine(account.id, r, true).catch(fail);
    say(t('حُفظ الروتين في حسابك', 'Routine saved to your account page'));
  };

  const dropRoutine = (id: string) => {
    setSaved((s) => s.filter((r) => r.id !== id));
    if (api.live && account) api.setRoutine(account.id, { id }, false).catch(fail);
  };

  /* ----- Orders & Demo Reset ----- */

  const sum = useMemo(() => totals(db, cart, area, code), [db, cart, area, code]);

  const place: Ctx['place'] = async (o) => {
    let now = sum;

    if (api.live) {
      // Prices may have changed since this page loaded, so check them against Firestore before sending.
      try {
        const next = accept(await api.load(!!account?.admin));
        if (sum.code) {
          const pct = await api.checkCode(sum.code);
          next.codes = next.codes
            .filter((c) => c.id !== sum.code)
            .concat(pct ? [{ id: sum.code, percent: pct, active: true }] : []);
          setDb({ ...next });
        }
        now = totals(next, cart, area, code);
      } catch (e) {
        fail(e);
        return null;
      }
      if (now.total !== sum.total || now.good.length !== sum.good.length) {
        say(
          t(
            'تغير السعر أو التوفر. راجعي الإجمالي ثم أرسلي مرة أخرى.',
            'A price or availability changed. Check the total, then send again.'
          )
        );
        return null;
      }
    }

    const nums = db.orders.map((x) => Number(x.id.replace(/\D/g, '')) || 0);
    const order: Order = {
      ...o,
      id: api.live ? orderId() : `GH-${Math.max(1000, ...nums) + 1}`,
      area,
      lines: now.good.map((l) => ({
        kind: l.line.kind,
        id: l.line.id,
        name: l.title.en,
        qty: l.line.qty,
        price: l.price,
      })),
      subtotal: now.subtotal,
      discount: now.discount,
      code: now.code,
      delivery: now.delivery,
      total: now.total,
      status: 'new',
      created: new Date().toISOString(),
      customer: account?.id ?? null,
    };

    if (api.live) {
      try {
        await api.placeOrder(order);
      } catch (e) {
        fail(e);
        return null;
      }
    }
    return put('orders', (rows) => [order, ...rows]) ? order : null;
  };

  const resetDemo = () => {
    const freshDb = emptyOrdersDb(seed);
    try {
      localStorage.removeItem(`${KEY}.db`);
      write('db', { orders: [] });
    } catch {
      /* storage blocked */
    }
    dbRef.current = freshDb;
    setDb(freshDb);
  };

  /* ----- Context Value ----- */

  const value: Ctx = {
    db,
    lang,
    setLang: setLangState,
    t,
    tx,
    route,
    go,
    query,
    setQuery,
    cart,
    add,
    setQty,
    clearCart: () => setCart([]),
    area,
    setArea,
    code,
    setCode,
    sum,
    wish,
    toggleWish,
    account,
    setAccount,
    saved,
    saveRoutine,
    dropRoutine,
    finder,
    setFinder,
    save,
    remove,
    submit,
    place,
    resetDemo,
    importStarter,
    move,
    wa,
    openWa,
    quick,
    setQuick,
    toast,
    say,
    loading,
    error,
    reload,
    adminOpen,
    setAdminOpen,
    link,
  };

  return <C.Provider value={value}>{children}</C.Provider>;
}

export { byId };