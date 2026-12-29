import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Bundle,
  Coll,
  DB,
  Order,
  OrderStatus,
  Product,
  Settings,
  Status,
  T,
} from '../types';
import * as api from '../lib/backend';
import { asset, byId, useStore } from '../lib/store';
import { areaOf, bundleOf, money, priceOf, settings, STATUS } from '../lib/catalog';
import { notReady } from '../lib/clean';
import { SKIN } from '../lib/finder';
import { Empty, Icon, Link, Modal, Pic, Stars, uid } from '../ui';
import { day, ORDER, TOPICS } from '../pages/more';

/* ---------- Form Schema & Shared Fields ---------- */

type Opt = [string, string];
type FieldDef = {
  k: string;
  l: T;
  type:
    | 'text'
    | 'bi'
    | 'biarea'
    | 'num'
    | 'bool'
    | 'img'
    | 'imgs'
    | 'select'
    | 'multi'
    | 'date'
    | 'steps'
    | 'id';
  opts?: (db: DB, tx: (v?: T) => string) => Opt[];
  hint?: T;
  ph?: { ar?: string; en?: string };
  advanced?: boolean;
  min?: number;
  max?: number;
  optional?: boolean;
  when?: (r: any) => boolean;
};

const T = (ar: string, en: string): T => ({ ar, en });
const prodOpts = (db: DB, tx: (v?: T) => string): Opt[] =>
  db.products.map((p) => [p.id, tx(p.name)]);

const nameF: FieldDef = {
  k: 'name',
  l: T('الاسم', 'Name'),
  type: 'bi',
  ph: { ar: 'مثال: بانادول إكسترا', en: 'e.g. Panadol Extra' },
};
const activeF: FieldDef = { k: 'active', l: T('ظاهر في المتجر', 'Shown in the store'), type: 'bool' };
const imgF: FieldDef = { k: 'image', l: T('الصورة', 'Image'), type: 'img', optional: true };
const productsF: FieldDef = { k: 'products', l: T('المنتجات', 'Products'), type: 'multi', opts: prodOpts };
const nil = T('', '');

const FORMS: Partial<
  Record<
    Coll,
    {
      title: T;
      one: T;
      fields: FieldDef[];
      blank: () => any;
      label: (r: any, db: DB, tx: (v?: T) => string) => [string, string, string?];
    }
  >
> = {
  products: {
    title: T('المنتجات', 'Products'),
    one: T('منتج', 'product'),
    label: (r) => [r.name.en, ''],
    blank: () => ({
      id: '',
      name: nil,
      brand: '',
      category: '',
      also: [],
      price: 0,
      discount: 0,
      stock: 1,
      status: 'available',
      short: nil,
      description: nil,
      benefits: nil,
      howto: nil,
      warnings: nil,
      size: '',
      ingredients: [],
      skins: [],
      concerns: [],
      step: 'none',
      actives: [],
      gentle: false,
      ask_first: true,
      review: false,
      is_new: true,
      best: 0,
      created: new Date().toISOString(),
      rating: 0,
      images: [],
    }),
    fields: [
      nameF,
      { k: 'images', l: T('صور المنتج', 'Product images'), type: 'imgs', optional: true },
      {
        k: 'brand',
        l: T('العلامة التجارية', 'Brand'),
        type: 'text',
        ph: { ar: 'مثال: فيتشي أو لاروش بوزيه', en: 'e.g. Vichy or La Roche-Posay' },
        opts: (db) => db.brands.map((b) => [b.id, b.name]),
      },
      {
        k: 'category',
        l: T('الفئة الأساسية', 'Main category'),
        type: 'select',
        opts: (db, tx) => db.categories.map((c) => [c.id, tx(c.name)]),
      },
      { k: 'price', l: T('السعر (ج.م)', 'Price (EGP)'), type: 'num', min: 1, ph: { ar: '85', en: '85' } },
      {
        k: 'discount',
        l: T('نسبة الخصم %', 'Discount %'),
        type: 'num',
        min: 0,
        max: 90,
        ph: { ar: '0', en: '0' },
      },
      {
        k: 'stock',
        l: T('الكمية في المخزون', 'Stock quantity'),
        type: 'num',
        min: 0,
        ph: { ar: '15', en: '15' },
      },
      {
        k: 'status',
        l: T('حالة التوفر', 'Availability'),
        type: 'select',
        opts: (_, tx) => (Object.keys(STATUS) as Status[]).map((s) => [s, tx(STATUS[s])]),
      },
      {
        k: 'size',
        l: T('الحجم أو العبوة', 'Size'),
        type: 'text',
        optional: true,
        ph: { ar: 'مثال: 100 مل أو 24 قرص', en: 'e.g. 100 ml or 24 tablets' },
      },
      {
        k: 'short',
        l: T('وصف مختصر', 'Short description'),
        type: 'bi',
        optional: true,
        ph: {
          ar: 'مثال: مسكن سريع للصداع وخافض للحرارة',
          en: 'e.g. Fast headache and fever relief',
        },
      },
      {
        k: 'is_new',
        l: T('إظهار وسم "جديد"', '“New” label'),
        type: 'bool',
      },

      /* --- تفاصيل إضافية ومكتشف البشرة (مطوية افتراضيًا لتسهيل الإضافة) --- */
      {
        k: 'also',
        l: T('يظهر أيضًا في فئات أخرى', 'Also show in'),
        type: 'multi',
        optional: true,
        advanced: true,
        opts: (db, tx) => db.categories.map((c) => [c.id, tx(c.name)]),
      },
      {
        k: 'description',
        l: T('الوصف التفصيلي', 'Description'),
        type: 'biarea',
        optional: true,
        advanced: true,
      },
      {
        k: 'ingredients',
        l: T('المكونات', 'Ingredients'),
        type: 'multi',
        optional: true,
        advanced: true,
        opts: (db, tx) => db.ingredients.map((c) => [c.id, tx(c.name)]),
        hint: T('يمكن إضافة مكونات جديدة من قسم "المكونات".', 'Add new ones under Ingredients.'),
      },
      {
        k: 'benefits',
        l: T('الفوائد (سطر لكل فائدة)', 'Benefits (one per line)'),
        type: 'biarea',
        optional: true,
        advanced: true,
      },
      {
        k: 'howto',
        l: T('طريقة الاستخدام (سطر لكل خطوة)', 'How to use (one step per line)'),
        type: 'biarea',
        optional: true,
        advanced: true,
      },
      {
        k: 'warnings',
        l: T('التحذيرات (سطر لكل تحذير)', 'Warnings (one per line)'),
        type: 'biarea',
        optional: true,
        advanced: true,
      },
      {
        k: 'skins',
        l: T('أنواع البشرة المناسبة', 'Skin types'),
        type: 'multi',
        optional: true,
        advanced: true,
        opts: (_, tx) =>
          Object.entries(SKIN)
            .filter(([k]) => k !== 'unsure')
            .map(([k, v]) => [k, tx(v)]),
      },
      {
        k: 'concerns',
        l: T('الاهتمامات', 'Concerns'),
        type: 'multi',
        optional: true,
        advanced: true,
        opts: (db, tx) => db.concerns.map((c) => [c.id, tx(c.name)]),
      },
      {
        k: 'step',
        l: T('مكانه في مكتشف البشرة', 'Place in the skin finder'),
        type: 'select',
        optional: true,
        advanced: true,
        opts: (_, tx) =>
          (
            [
              ['none', T('لا يُقترح', 'Not suggested')],
              ['cleanser', T('منظف', 'Cleanser')],
              ['treatment', T('عناية موجهة', 'Targeted treatment')],
              ['moisturizer', T('مرطب', 'Moisturizer')],
              ['sunscreen', T('واقي شمس', 'Sunscreen')],
              ['extra', T('عناية إضافية', 'Additional care')],
            ] as [string, T][]
          ).map(([k, v]) => [k, tx(v)]),
      },
      {
        k: 'actives',
        l: T('مواد فعالة', 'Active ingredients'),
        type: 'multi',
        optional: true,
        advanced: true,
        opts: (_, tx) =>
          (
            [
              ['bha', T('ساليسيليك BHA', 'Salicylic BHA')],
              ['aha', T('أحماض AHA', 'AHA')],
              ['retinoid', T('ريتينويد', 'Retinoid')],
              ['vitamin-c', T('فيتامين C', 'Vitamin C')],
              ['niacinamide', T('نياسيناميد', 'Niacinamide')],
              ['arbutin', T('أربوتين', 'Arbutin')],
              ['thiamidol', T('ثياميدول', 'Thiamidol')],
              ['bpo', T('بنزويل بيروكسيد', 'Benzoyl peroxide')],
              ['sulfur', T('كبريت', 'Sulfur')],
            ] as [string, T][]
          ).map(([k, v]) => [k, tx(v)]),
        hint: T(
          'لا يجمع المكتشف بين منتجين يحتويان على مواد فعالة.',
          'The finder never pairs two products that have actives.'
        ),
      },
      {
        k: 'gentle',
        l: T(
          'مناسب للبشرة شديدة الحساسية (بمراجعة الصيدلي)',
          'Suitable for very sensitive skin (pharmacist checked)'
        ),
        type: 'bool',
        advanced: true,
      },
      {
        k: 'ask_first',
        l: T(
          'يحتاج استشارة أثناء الحمل أو الرضاعة أو العلاج',
          'Needs advice in pregnancy, breastfeeding or treatment'
        ),
        type: 'bool',
        advanced: true,
      },
      {
        k: 'review',
        l: T(
          'منتج دوائي: مراجعة الصيدلي مطلوبة',
          'Medicine-like: pharmacist review required'
        ),
        type: 'bool',
        advanced: true,
      },
      {
        k: 'best',
        l: T('ترتيب الأكثر مبيعًا (0 إلى 100)', 'Best-seller rank (0–100)'),
        type: 'num',
        min: 0,
        max: 100,
        advanced: true,
      },
    ],
  },
  categories: {
    title: T('الفئات', 'Categories'),
    one: T('فئة', 'category'),
    label: (r, db, tx) => [tx(r.name), tx(r.intro), r.image],
    blank: () => ({ id: '', name: nil, grp: 'skin', image: '', intro: nil, sort: 99 }),
    fields: [
      nameF,
      { k: 'intro', l: T('مقدمة', 'Introduction'), type: 'bi', optional: true },
      {
        k: 'grp',
        l: T('القسم', 'Group'),
        type: 'select',
        opts: (_, tx) =>
          (
            [
              ['skin', T('البشرة', 'Skin')],
              ['hair', T('الشعر', 'Hair')],
              ['body', T('الجسم', 'Body')],
              ['beauty', T('الجمال', 'Beauty')],
            ] as [string, T][]
          ).map(([k, v]) => [k, tx(v)]),
      },
      imgF,
      { k: 'sort', l: T('الترتيب', 'Order'), type: 'num' },
    ],
  },
  brands: {
    title: T('العلامات', 'Brands'),
    one: T('علامة', 'brand'),
    label: (r, db, tx) => [r.name, tx(r.intro)],
    blank: () => ({ id: '', name: '', intro: nil, featured: false, image: '' }),
    fields: [
      { k: 'name', l: T('الاسم', 'Name'), type: 'text' },
      { k: 'intro', l: T('مقدمة', 'Introduction'), type: 'bi' },
      {
        ...imgF,
        hint: T(
          'استخدم شعارًا لديك إذن باستخدامه.',
          'Only use a logo you have permission to use.'
        ),
      },
      {
        k: 'featured',
        l: T('علامة مختارة في الرئيسية', 'Featured on the homepage'),
        type: 'bool',
      },
    ],
  },
  ingredients: {
    title: T('المكونات', 'Ingredients'),
    one: T('مكون', 'ingredient'),
    label: (r, db, tx) => [tx(r.name), tx(r.does)],
    blank: () => ({ id: '', name: nil, does: nil }),
    fields: [nameF, { k: 'does', l: T('ماذا يفعل', 'What it does'), type: 'bi' }],
  },
  offers: {
    title: T('العروض', 'Offers'),
    one: T('عرض', 'offer'),
    label: (r, db, tx) => [tx(r.title), `-${r.percent}%`, r.image],
    blank: () => ({
      id: '',
      title: nil,
      text: nil,
      percent: 10,
      products: [],
      image: '',
      active: true,
    }),
    fields: [
      { k: 'title', l: T('العنوان', 'Title'), type: 'bi' },
      { k: 'text', l: T('النص', 'Text'), type: 'bi' },
      { k: 'percent', l: T('نسبة الخصم %', 'Discount %'), type: 'num', min: 1, max: 90 },
      productsF,
      imgF,
      activeF,
    ],
  },
  codes: {
    title: T('أكواد الخصم', 'Discount codes'),
    one: T('كود', 'code'),
    label: (r) => [r.id, `-${r.percent}%`],
    blank: () => ({ id: '', percent: 10, active: true }),
    fields: [
      { k: 'id', l: T('الكود', 'Code'), type: 'id' },
      { k: 'percent', l: T('نسبة الخصم %', 'Discount %'), type: 'num', min: 1, max: 90 },
      activeF,
    ],
  },
  bundles: {
    title: T('المجموعات', 'Bundles'),
    one: T('مجموعة', 'bundle'),
    label: (r: Bundle, db, tx) => {
      const c = bundleOf(db, r);
      return [tx(r.title), `EGP ${c.now} / ${c.was}, -${c.pct}%`, r.image];
    },
    blank: () => ({
      id: '',
      title: nil,
      text: nil,
      price: 0,
      products: [],
      image: '',
      active: true,
    }),
    fields: [
      { k: 'title', l: T('العنوان', 'Title'), type: 'bi' },
      { k: 'text', l: T('النص', 'Text'), type: 'bi' },
      productsF,
      { k: 'price', l: T('سعر المجموعة (ج.م)', 'Bundle price (EGP)'), type: 'num', min: 1 },
      imgF,
      activeF,
    ],
  },
  routines: {
    title: T('الروتينات', 'Routines'),
    one: T('روتين', 'routine'),
    label: (r, db, tx) => [tx(r.title), tx(r.intro), r.image],
    blank: () => ({ id: '', title: nil, intro: nil, image: '', when: nil, steps: [], note: nil }),
    fields: [
      { k: 'title', l: T('العنوان', 'Title'), type: 'bi' },
      { k: 'intro', l: T('مقدمة', 'Introduction'), type: 'bi' },
      { k: 'when', l: T('وقت الاستخدام', 'When to use'), type: 'bi' },
      { k: 'steps', l: T('الخطوات', 'Steps'), type: 'steps', opts: prodOpts },
      { k: 'note', l: T('ملاحظة', 'Note'), type: 'biarea' },
      imgF,
    ],
  },
  articles: {
    title: T('المقالات', 'Articles'),
    one: T('مقال', 'article'),
    label: (r, db, tx) => [tx(r.title), r.date, r.image],
    blank: () => ({
      id: '',
      title: nil,
      intro: nil,
      body: nil,
      image: '',
      minutes: 3,
      date: new Date().toLocaleDateString('en-CA'),
      products: [],
    }),
    fields: [
      { k: 'title', l: T('العنوان', 'Title'), type: 'bi' },
      { k: 'intro', l: T('مقدمة', 'Introduction'), type: 'bi' },
      {
        k: 'body',
        l: T('النص (ابدأ السطر بـ ## لعنوان فرعي)', 'Body (start a line with ## for a subheading)'),
        type: 'biarea',
      },
      { k: 'date', l: T('التاريخ', 'Date'), type: 'date' },
      { k: 'minutes', l: T('دقائق القراءة', 'Minutes to read'), type: 'num', min: 1 },
      { ...productsF, optional: true },
      imgF,
    ],
  },
  banners: {
    title: T('بنرات الرئيسية', 'Homepage banners'),
    one: T('إعلان', 'announcement'),
    label: (r, db, tx) => [
      tx(r.text),
      r.kind === 'hero'
        ? tx(T('الصورة الرئيسية', 'Main hero'))
        : tx(T('شريط الإعلانات', 'Announcement bar')),
      r.image,
    ],
    blank: () => ({
      id: '',
      kind: 'announcement',
      text: nil,
      sub: nil,
      image: '',
      active: true,
      sort: 9,
    }),
    fields: [
      { k: 'text', l: T('النص', 'Text'), type: 'bi' },
      {
        k: 'sub',
        l: T('النص الداعم', 'Supporting text'),
        type: 'biarea',
        when: (r) => r.kind === 'hero',
      },
      {
        ...imgF,
        when: (r) => r.kind === 'hero',
        hint: T(
          'اتركها فارغة لاستخدام الصورة الافتراضية.',
          'Leave empty to use the default image.'
        ),
      },
      { ...activeF, when: (r) => r.kind !== 'hero' },
      { k: 'sort', l: T('الترتيب', 'Order'), type: 'num', when: (r) => r.kind !== 'hero' },
    ],
  },
};

const TABS: [string, T][] = [
  ['overview', T('نظرة عامة', 'Overview')],
  ['orders', T('الطلبات', 'Orders')],
  ['products', T('المنتجات', 'Products')],
  ['messages', T('الرسائل والطلبات', 'Messages')],
  ['reviews', T('الآراء', 'Reviews')],
  ['categories', T('الفئات', 'Categories')],
  ['ingredients', T('المكونات', 'Ingredients')],
  ['offers', T('العروض', 'Offers')],
  ['codes', T('أكواد الخصم', 'Discount codes')],
  ['bundles', T('المجموعات', 'Bundles')],
  ['routines', T('الروتينات', 'Routines')],
  ['articles', T('المقالات', 'Articles')],
  ['banners', T('البنرات', 'Banners')],
  ['settings', T('بيانات المتجر', 'Store details')],
];

/* ---------- Admin Email & Password Login ---------- */

function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const { t, say, setAccount } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return setErr(t('يرجى إدخال بريد إلكتروني صحيح', 'Please enter a valid email address'));
    }
    if (password.length < 4) {
      return setErr(t('يرجى إدخال كلمة المرور', 'Please enter your password'));
    }

    setErr('');
    setLoading(true);
    try {
      if (api.live) {
        const signedIn = await api.signIn(cleanEmail, password);
        setAccount(signedIn); // loads the store again with this account's permissions
        if (signedIn.admin) {
          say(t('تم تسجيل الدخول بنجاح', 'Signed in successfully'));
          onSuccess();
        }
      } else {
        onSuccess();
        say(t('مرحبًا بك في لوحة التحكم', 'Welcome to the dashboard'));
      }
    } catch (x) {
      setErr(
        x instanceof Error ? x.message : t('تعذر تسجيل الدخول', 'Sign-in failed')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-2rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-sand bg-ivory p-7 shadow-card sm:p-8">
        <div className="mb-6 text-center">
          <p className="text-2xl font-medium text-olive">
            {t('صيدلية غازي', 'Ghazy Pharmacy')}
          </p>
          <h1 className="mt-2 !text-2xl text-olive">
            {t('تسجيل دخول لوحة الإدارة', 'Dashboard Sign In')}
          </h1>
          <p className="mt-1.5 text-sm text-soft">
            {t(
              'أدخل البريد الإلكتروني وكلمة المرور للوصول إلى إدارة المتجر',
              'Enter your email and password to access store management'
            )}
          </p>
        </div>

        <form noValidate onSubmit={handleSubmit} className="grid gap-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">
              {t('البريد الإلكتروني', 'Email')}
            </span>
            <input
              type="email"
              dir="ltr"
              autoComplete="email"
              placeholder="admin@ghazypharmacy.com"
              className="field"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (err) setErr('');
              }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">
              {t('كلمة المرور', 'Password')}
            </span>
            <div className="relative flex items-center">
              <input
                type={showPass ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                placeholder="••••••••"
                className="field !pe-11"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (err) setErr('');
                }}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={
                  showPass
                    ? t('إخفاء كلمة المرور', 'Hide password')
                    : t('إظهار كلمة المرور', 'Show password')
                }
                title={
                  showPass
                    ? t('إخفاء كلمة المرور', 'Hide password')
                    : t('إظهار كلمة المرور', 'Show password')
                }
                className="absolute right-2.5 grid h-8 w-8 place-items-center rounded-lg text-soft transition-colors hover:bg-beige/70 hover:text-olive"
              >
                {showPass ? (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M10.58 10.58a2 2 0 0 0 2.84 2.84" />
                    <path d="M9.88 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 7.5a11.83 11.83 0 0 1-4.17 5.29" />
                    <path d="M6.61 6.61A13.53 13.53 0 0 0 1 11.5C2.73 15.89 7 19 12 19c2.05 0 3.98-.5 5.66-1.39" />
                    <line x1="2" y1="2" x2="22" y2="22" />
                  </svg>
                ) : (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </label>

          {err && (
            <p role="alert" className="rounded-xl bg-alert/10 px-3.5 py-2.5 text-sm text-alert">
              {err}
            </p>
          )}

          <button type="submit" className="btn mt-2 w-full" disabled={loading}>
            {loading ? t('جاري الدخول...', 'Signing in...') : t('دخول الداش بورد', 'Sign in')}
          </button>
        </form>

        <div className="mt-6 border-t border-beige pt-4 text-center">
          <Link to="home" className="txt text-sm">
            {t('العودة إلى واجهة المتجر', 'Back to store')}
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ---------- Shell & Navigation ---------- */

/** In the connected store the database repeats this check on every read and write. */
export function Admin({ tab }: { tab: string }) {
  const { t, tx, db, account, setAccount, adminOpen, resetDemo, importStarter, say, setAdminOpen } =
    useStore();
  const [ask, setAsk] = useState(false);
  const [copying, setCopying] = useState(false);

  const leave = async () => {
    if (api.live) {
      await api.signOut();
      setAccount(null);
    }
    setAdminOpen(false);
  };

  const hideChromeStyle = (
    <style>{`
      body:has([data-admin-page="true"]) header,
      body:has([data-admin-page="true"]) footer {
        display: none;
      }
    `}</style>
  );

  const allowed = api.live ? !!account?.admin : adminOpen;
  if (!allowed) {
    return (
      <div data-admin-page="true" className="min-h-dvh bg-[#f3f1ea]">
        {hideChromeStyle}
        {api.live && account ? (
          <div className="wrap py-14">
            <Empty
              title={t('هذا الحساب ليس مديرًا', 'This account isn’t an admin')}
              text={t(
                'سجل الدخول بحساب له صلاحية المدير.',
                'Sign in with an account that has the admin role.'
              )}
            >
              <button type="button" className="btn" onClick={leave}>
                {t('الدخول بحساب آخر', 'Use another account')}
              </button>
            </Empty>
          </div>
        ) : (
          <AdminLogin onSuccess={() => setAdminOpen(true)} />
        )}
      </div>
    );
  }

  const cur = TABS.some(([k]) => k === tab) ? tab : 'overview';
  const realOrders = db.orders.filter((o) => !o.sample);
  const fresh = realOrders.filter((o) => o.status === 'new').length;
  const open =
    db.messages.filter((m) => !m.done).length +
    db.prescriptions.filter((m) => !m.done).length;
  const rev = db.reviews.filter((r) => !r.approved).length;
  const badge: Record<string, number> = { orders: fresh, messages: open, reviews: rev };

  return (
    <div data-admin-page="true" className="min-h-dvh bg-[#f3f1ea]">
      {hideChromeStyle}
      <div className="wrap grid gap-6 pb-20 pt-6 lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav
          aria-label={t('أقسام الإدارة', 'Admin sections')}
          className="scroller !gap-1 lg:!flex-col lg:!overflow-visible"
        >
          {TABS.map(([k, l]) => (
            <Link
              key={k}
              to="admin"
              slug={k === 'overview' ? '' : k}
              aria-current={cur === k ? 'page' : undefined}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-xl px-4 ${
                cur === k ? 'bg-olive text-white' : 'hover:bg-sand'
              }`}
            >
              {tx(l)}
              {badge[k] ? (
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-gold px-1 text-sm font-semibold text-ink">
                  {badge[k]}
                </span>
              ) : null}
            </Link>
          ))}

          <button
            type="button"
            className="min-h-11 rounded-xl px-4 text-start hover:bg-sand"
            onClick={leave}
          >
            {api.live ? t('تسجيل الخروج', 'Sign out') : t('خروج', 'Leave dashboard')}
          </button>
        </nav>

        <div>
          {!api.live && (
            <p className="mb-5 rounded-xl bg-sand px-4 py-2.5 text-sm">
              {t(
                'وضع العرض: التعديلات محفوظة في هذا المتصفح فقط.',
                'Demo mode: changes are saved in this browser only.'
              )}
            </p>
          )}
          {api.live && notReady(db).length > 0 && (
            <div className="mb-5 grid gap-3 rounded-2xl bg-mist p-5">
              <div>
                <h2 className="!text-xl">
                  {t('نقل البيانات الأولية إلى Firestore', 'Copy the starter data to Firestore')}
                </h2>
                <p className="mt-1">
                  {t(
                    'بعض الأقسام ما زالت تعرض بيانات أولية بأسعار توضيحية. انقلها مرة واحدة ثم عدّلها من هنا. لن تتغير أي مستندات موجودة.',
                    'Some sections still show starter data with illustrative prices. Copy it once, then edit it here. Existing documents are not changed.'
                  )}
                </p>
              </div>
              <button
                type="button"
                className="btn justify-self-start"
                disabled={copying}
                onClick={async () => {
                  setCopying(true);
                  const ok = await importStarter();
                  setCopying(false);
                  if (ok) say(t('نُقلت البيانات', 'Data copied'));
                }}
              >
                {copying ? t('جارٍ النقل…', 'Copying…') : t('نقل البيانات', 'Copy data')}
              </button>
            </div>
          )}
          {cur === 'overview' ? (
            <Overview />
          ) : cur === 'orders' ? (
            <Orders />
          ) : cur === 'messages' ? (
            <Messages />
          ) : cur === 'reviews' ? (
            <Reviews />
          ) : cur === 'settings' ? (
            <Store />
          ) : (
            <Crud key={cur} coll={cur as Coll} />
          )}
        </div>
      </div>

      {ask && (
        <Confirm
          title={t('استعادة بيانات العرض؟', 'Reset demo data?')}
          text={t(
            'ستُحذف كل تعديلاتك وطلباتك التجريبية من هذا المتصفح.',
            'All your edits and demo orders in this browser will be deleted.'
          )}
          yes={t('استعادة البيانات', 'Reset data')}
          onYes={() => {
            resetDemo();
            say(t('استُعيدت البيانات', 'Demo data reset'));
          }}
          onClose={() => setAsk(false)}
        />
      )}
    </div>
  );
}

function Confirm({
  title,
  text,
  yes,
  onYes,
  onClose,
}: {
  title: string;
  text: string;
  yes: string;
  onYes: () => void;
  onClose: () => void;
}) {
  const { t } = useStore();
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-6">{text}</p>
      <div className="flex justify-end gap-3">
        <button type="button" className="btn line" onClick={onClose}>
          {t('إلغاء', 'Cancel')}
        </button>
        <button
          type="button"
          className="btn danger"
          onClick={() => {
            onYes();
            onClose();
          }}
        >
          {yes}
        </button>
      </div>
    </Modal>
  );
}

/* ---------- Overview & Inbox Sections ---------- */

function Overview() {
  const { t, tx, db, lang } = useStore();
  const realOrders = db.orders.filter((o) => !o.sample);
  const n = (s: Status) => db.products.filter((p) => p.status === s).length;
  const sold: Record<string, number> = {};

  realOrders
    .filter((o) => o.status !== 'cancelled')
    .forEach((o) =>
      o.lines.forEach((l) => {
        if (l.kind === 'p') sold[l.id] = (sold[l.id] ?? 0) + l.qty;
      })
    );

  const top = Object.entries(sold)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const max = top[0]?.[1] ?? 1;
  const low = db.products
    .filter((p) => p.status === 'available' && p.stock <= 13)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 5);
  const pend = realOrders.filter((o) => o.status === 'new' || o.status === 'review').length;

  const K = ({ v, l, to, slug }: { v: number; l: string; to: string; slug: string }) => (
    <Link to={to} slug={slug} className="block rounded-2xl bg-white p-4 hover:bg-beige">
      <strong className="display block text-4xl font-normal text-olive">{v}</strong>
      <span className="text-soft">{l}</span>
    </Link>
  );

  return (
    <>
      <h1 className="mb-5 !text-3xl">{t('نظرة عامة', 'Overview')}</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <K v={realOrders.length} l={t('إجمالي الطلبات', 'Total orders')} to="admin" slug="orders" />
        <K v={pend} l={t('طلبات معلقة', 'Pending requests')} to="admin" slug="orders" />
        <K
          v={db.products.length}
          l={t('إجمالي المنتجات', 'Total products')}
          to="admin"
          slug="products"
        />
        <K v={n('available')} l={t('متاحة الآن', 'Available')} to="admin" slug="products" />
        <K v={n('request')} l={t('متاحة بالطلب', 'On request')} to="admin" slug="products" />
        <K
          v={n('unavailable')}
          l={t('غير متاحة', 'Unavailable')}
          to="admin"
          slug="products"
        />
      </div>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        <section className="panel">
          <h2 className="mb-4 !text-xl">{t('الأكثر طلبًا', 'Best-selling products')}</h2>
          {top.length ? (
            <ul className="grid gap-3">
              {top.map(([id, q]) => (
                <li key={id}>
                  <div className="flex justify-between gap-3">
                    <span className="truncate">{tx(byId(db.products, id)?.name) || id}</span>
                    <strong className="font-medium">{q}</strong>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-beige">
                    <div
                      className="h-2 rounded-full bg-sage"
                      style={{ width: `${(q / max) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-soft">{t('تظهر هنا بعد أول طلب.', 'Appears after your first order.')}</p>
          )}
        </section>

        <section className="panel">
          <h2 className="mb-4 !text-xl">
            {t('أحدث استفسارات العملاء', 'Recent customer inquiries')}
          </h2>
          {db.messages.length ? (
            <ul className="grid gap-4">
              {db.messages.slice(0, 4).map((m) => (
                <li key={m.id}>
                  <p className="line-clamp-2" dir="auto">
                    {m.text}
                  </p>
                  <p className="text-sm text-soft">
                    {m.name || t('بدون اسم', 'No name')}
                    {t('، ', ', ')}
                    {tx(TOPICS[m.topic])}
                    {t('، ', ', ')}
                    {day(m.created, lang)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-soft">{t('لا توجد استفسارات.', 'No inquiries.')}</p>
          )}
          <Link to="admin" slug="messages" className="txt mt-3 inline-block py-2">
            {t('كل الرسائل', 'All messages')}
          </Link>
        </section>

        <section className="panel xl:col-span-2">
          <h2 className="mb-4 !text-xl">{t('أقل المنتجات مخزونًا', 'Lowest stock')}</h2>
          <ul className="grid gap-x-10 gap-y-2 sm:grid-cols-2">
            {low.map((p) => (
              <li key={p.id} className="flex justify-between gap-3">
                <span className="truncate">{tx(p.name)}</span>
                <strong className="font-medium">{p.stock}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

const TAKEN: OrderStatus[] = ['confirmed', 'preparing', 'completed'];

function Orders() {
  const { t, tx, db, lang, save, remove, say, move: moveLive } = useStore();
  const [f, setF] = useState('');
  const realOrders = db.orders.filter((o) => !o.sample);
  const list = realOrders.filter((o) => !f || o.status === f);

  const [del, setDel] = useState<Order | null>(null);

  /** Orders arrive from the visitor's browser, so every price is compared with the catalogue. */
  const priceOk = (o: Order) => {
    const unit = (l: Order['lines'][number]) => {
      if (l.kind === 'b') return byId(db.bundles, l.id)?.price;
      const p = byId(db.products, l.id);
      return p && priceOf(db, p).now;
    };
    const s = settings(db);
    const sub = o.lines.reduce((n, l) => n + l.price * l.qty, 0);
    const code = db.codes.find((c) => c.active && c.id === o.code);
    const fee = areaOf(s, o.area)?.fee ?? 0; // typed areas have no fee until the pharmacy sets one
    const free = s.free_over > 0 && sub - o.discount >= s.free_over;
    return (
      o.lines.every((l) => unit(l) === l.price) &&
      sub === o.subtotal &&
      o.discount === (code ? Math.round((sub * code.percent) / 100) : 0) &&
      o.delivery === (free ? 0 : fee) &&
      o.total === o.subtotal - o.discount + o.delivery
    );
  };

  const move = async (o: Order, status: OrderStatus) => {
    // The live store changes status and stock together in one Firestore transaction.
    if (api.live) {
      if (await moveLive(o, status)) say(t('حُدثت حالة الطلب', 'Order status updated'));
      return;
    }
    if (!(await save('orders', { ...o, status }))) return;
    const was = TAKEN.includes(o.status);
    const is = TAKEN.includes(status);
    if (was !== is) {
      for (const l of o.lines) {
        for (const id of l.kind === 'b' ? byId(db.bundles, l.id)?.products ?? [] : [l.id]) {
          const p = byId(db.products, id);
          if (!p || p.status === 'request') continue;
          const stock = Math.max(0, p.stock + (is ? -l.qty : l.qty));
          await save('products', { ...p, stock, status: stock ? 'available' : 'unavailable' });
        }
      }
    }
    say(t('حُدثت حالة الطلب', 'Order status updated'));
  };

  return (
    <>
      <h1 className="mb-5 !text-3xl">{t('الطلبات', 'Orders')}</h1>
      <div className="scroller !gap-2 mb-4">
        {['', ...Object.keys(ORDER)].map((s) => (
          <button
            key={s}
            type="button"
            className="chip"
            aria-pressed={f === s}
            onClick={() => setF(s)}
          >
            {s ? tx(ORDER[s as OrderStatus]) : t('الكل', 'All')}{' '}
            <bdi className="ms-1.5 opacity-70">
              {s ? realOrders.filter((o) => o.status === s).length : realOrders.length}
            </bdi>
          </button>
        ))}
      </div>

      {list.length ? (
        <div className="grid gap-3">
          {list.map((o) => (
            <article key={o.id} className="panel !p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="!text-xl">
                    <bdi>{o.id}</bdi>
                    {o.sample && (
                      <span className="ms-2 font-body text-sm text-soft">
                        {t('بيانات تجريبية', 'sample')}
                      </span>
                    )}
                  </h2>
                  <p>
                    {o.name}
                    {t('، ', ', ')}
                    <bdi>{o.phone}</bdi>
                  </p>
                  <p className="text-sm text-soft">
                    {o.area}
                    {t('، ', ', ')}
                    {o.address}
                    {t('، ', ', ')}
                    {day(o.created, lang)}
                  </p>
                </div>
                <label>
                  <span className="sr-only">{t('حالة الطلب', 'Order status')}</span>
                  <select
                    id={`st-${o.id}`}
                    className="field !w-auto"
                    value={o.status}
                    onChange={(e) => move(o, e.target.value as OrderStatus)}
                  >
                    {(Object.keys(ORDER) as OrderStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {tx(ORDER[s])}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <ul className="my-3 grid gap-1 border-y border-beige py-3">
                {o.lines.map((l) => (
                  <li key={l.kind + l.id} className="flex justify-between gap-3">
                    <span>
                      {tx(
                        l.kind === 'b'
                          ? byId(db.bundles, l.id)?.title
                          : byId(db.products, l.id)?.name
                      ) || l.name}{' '}
                      <bdi>× {l.qty}</bdi>
                    </span>
                    <bdi className="flex-none">{money(l.price * l.qty, lang)}</bdi>
                  </li>
                ))}
              </ul>

              <p className="flex flex-wrap justify-between gap-2">
                <span className="text-soft">
                  {o.discount > 0 && `${o.code}: -${money(o.discount, lang)}${t('، ', ', ')}`}
                  {t('التوصيل', 'Delivery')}:{' '}
                  {o.delivery
                    ? money(o.delivery, lang)
                    : areaOf(settings(db), o.area) || settings(db).free_over > 0
                      ? t('مجاني', 'Free')
                      : t('حدده مع العميل', 'Agree it with the customer')}
                </span>
                <strong className="font-semibold text-olive">
                  {t('الإجمالي', 'Total')}: <bdi>{money(o.total, lang)}</bdi>
                </strong>
              </p>

              {o.notes && (
                <p className="mt-2 text-soft">
                  {t('ملاحظات: ', 'Notes: ')}
                  {o.notes}
                </p>
              )}

              {(o.status === 'new' || o.status === 'review') && !priceOk(o) && (
                <p role="alert" className="mt-3 rounded-xl bg-[#f3dcd2] p-3">
                  {t(
                    'الأسعار في هذا الطلب لا تطابق أسعار المتجر الحالية. راجعها قبل التأكيد.',
                    'Prices in this order don’t match the store’s current prices. Check them before confirming.'
                  )}
                </p>
              )}

              <div className="mt-3 flex justify-end">
                <button type="button" className="btn danger small" onClick={() => setDel(o)}>
                  <Icon n="trash" s={16} />
                  {t('حذف الطلب', 'Delete order')}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty title={t('لا توجد طلبات بهذه الحالة', 'No orders with this status')} />
      )}

      {del && (
        <Confirm
          title={t(`حذف الطلب ${del.id}؟`, `Delete order ${del.id}?`)}
          text={
            TAKEN.includes(del.status)
              ? t(
                  'لا يمكن التراجع عن الحذف، والمخزون لن يرجع. لو عايز ترجّع الكمية، خلي الحالة «ملغي» الأول ثم احذفه.',
                  'This can’t be undone, and stock will not be returned. To return it, set the status to Cancelled first, then delete.'
                )
              : t('لا يمكن التراجع عن الحذف.', 'This can’t be undone.')
          }
          yes={t('حذف الطلب', 'Delete order')}
          onYes={async () => {
            if (await remove('orders', del.id)) say(t('حُذف الطلب', 'Order deleted'));
          }}
          onClose={() => setDel(null)}
        />
      )}
    </>
  );
}

function Messages() {
  const { t, tx, db, lang, save, remove } = useStore();
  const [del, setDel] = useState<{ c: Coll; id: string } | null>(null);

  const all = [
    ...db.messages.map((m) => ({
      c: 'messages' as Coll,
      r: m as any,
      h: tx(TOPICS[m.topic]),
    })),
    ...db.prescriptions.map((m) => ({
      c: 'prescriptions' as Coll,
      r: m as any,
      h: t('طلب روشتة', 'Prescription request'),
    })),
  ].sort(
    (a, b) => Number(a.r.done) - Number(b.r.done) || b.r.created.localeCompare(a.r.created)
  );

  return (
    <>
      <h1 className="mb-2 !text-3xl">{t('رسائل العملاء', 'Customer messages')}</h1>
      <p className="mb-5 text-soft">
        {t(
          'صور الروشتات تصل عبر واتساب ولا تُحفظ هنا.',
          'Prescription images arrive on WhatsApp and are not stored here.'
        )}
      </p>

      {all.length ? (
        <div className="grid gap-3">
          {all.map(({ c, r, h }) => (
            <article key={r.id} className={`panel !p-5 ${r.done ? 'opacity-65' : ''}`}>
              <div className="flex flex-wrap justify-between gap-2">
                <h2 className="!text-lg">
                  {h}
                  {r.sample && (
                    <span className="ms-2 font-body text-sm text-soft">
                      {t('بيانات تجريبية', 'sample')}
                    </span>
                  )}
                </h2>
                <span className="text-sm text-soft">{day(r.created, lang)}</span>
              </div>
              <p className="my-2 whitespace-pre-wrap" dir="auto">
                {r.text ?? r.notes}
              </p>
              {r.product && <p className="text-soft">{tx(byId(db.products, r.product)?.name)}</p>}
              <p className="text-soft">
                {r.name || t('بدون اسم', 'No name')} <bdi>{r.phone}</bdi>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn line small"
                  onClick={() => save(c, { ...r, done: !r.done })}
                >
                  {r.done ? t('إعادة فتح', 'Reopen') : t('تم الرد', 'Mark as answered')}
                </button>
                {/\d{8}/.test(r.phone.replace(/\D/g, '')) && !r.sample && (
                  <a
                    className="btn line small"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={`https://wa.me/${r.phone
                      .replace(/\D/g, '')
                      .replace(/^0(?=1)/, '20')
                      .replace(/^1/, '201')}`}
                  >
                    {t('رد عبر واتساب', 'Reply on WhatsApp')}
                  </a>
                )}
                <button
                  type="button"
                  className="btn danger small"
                  onClick={() => setDel({ c, id: r.id })}
                >
                  {t('حذف', 'Delete')}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty title={t('لا توجد رسائل', 'No messages')} />
      )}

      {del && (
        <Confirm
          title={t('حذف الرسالة؟', 'Delete this message?')}
          text={t('لا يمكن التراجع عن الحذف.', 'This can’t be undone.')}
          yes={t('حذف', 'Delete')}
          onYes={() => remove(del.c, del.id)}
          onClose={() => setDel(null)}
        />
      )}
    </>
  );
}

function Reviews() {
  const { t, tx, db, save, remove, say } = useStore();
  const s = settings(db);
  const formOpen = s.allow_reviews ?? true;
  const [toggling, setToggling] = useState(false);

  const toggleForm = async () => {
    setToggling(true);
    const next = !formOpen;
    const ok = await save('settings', {
      ...s,
      allow_reviews: next,
    } as any);
    setToggling(false);
    if (ok) {
      say(
        next
          ? t('تم فتح فورم إضافة الآراء', 'Review form opened')
          : t('تم إغلاق فورم إضافة الآراء', 'Review form closed')
      );
    }
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="!text-3xl">{t('آراء العملاء', 'Customer reviews')}</h1>
        <button
          type="button"
          disabled={toggling}
          onClick={toggleForm}
          className={`btn ${formOpen ? 'line' : ''}`}
        >
          {formOpen
            ? t('إغلاق فورم الآراء', 'Close review form')
            : t('فتح فورم الآراء', 'Open review form')}
        </button>
      </div>

      {db.reviews.length ? (
        <div className="grid gap-3">
          {db.reviews.map((r) => (
            <article key={r.id} className="panel !p-5">
              <Stars v={r.stars} />
              <p className="my-2" dir="auto">
                {r.text}
              </p>
              <p className="text-sm text-soft">
                {r.name}
                {t('، ', ', ')}
                {tx(byId(db.products, r.product)?.name)}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className={`btn small ${r.approved ? 'line' : ''}`}
                  onClick={() => save('reviews', { ...r, approved: !r.approved })}
                >
                  {r.approved ? t('إخفاء', 'Hide') : t('نشر', 'Publish')}
                </button>
                <button
                  type="button"
                  className="btn danger small"
                  onClick={() => remove('reviews', r.id)}
                >
                  {t('حذف', 'Delete')}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          title={t('لا توجد آراء بعد', 'No reviews yet')}
          text={t(
            'تظهر هنا آراء العملاء لتراجعها قبل النشر.',
            'Reviews from customers appear here for you to approve.'
          )}
        />
      )}
    </>
  );
}

/* ---------- CRUD Table & Image Helpers ---------- */

function Crud({ coll }: { coll: Coll }) {
  const { t, tx, db, save, remove, say } = useStore();
  const F = FORMS[coll]!;
  const [edit, setEdit] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');

  const isP = coll === 'products';
  const rows = (db[coll] as any[]).filter(
    (r) =>
      (!q || JSON.stringify([r.name, r.title, r.text, r.id]).toLowerCase().includes(q.toLowerCase())) &&
      (!st || r.status === st)
  );

  const label = (r: any) => (isP ? tx(r.name) : F.label(r, db, tx)[0]);

  const quick = async (p: Product, patch: Partial<Product>) => {
    const n = { ...p, ...patch };
    if (n.stock === 0 && n.status === 'available') n.status = 'unavailable';
    if (await save('products', n)) say(t('حُفظ التعديل', 'Change saved'));
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="!text-3xl">
          {tx(F.title)} <span className="text-soft">({(db[coll] as any[]).length})</span>
        </h1>
        <button type="button" className="btn" onClick={() => setEdit(F.blank())}>
          <Icon n="plus" s={18} />
          {t(`إضافة ${F.one.ar}`, `Add ${F.one.en}`)}
        </button>
      </div>

      {(isP || (db[coll] as any[]).length > 10) && (
        <div className="mb-4 flex flex-wrap gap-3">
          <input
            id={`q-${coll}`}
            type="search"
            className="field min-w-0 flex-1"
            placeholder={t('بحث بالاسم', 'Search by name')}
            aria-label={t('بحث', 'Search')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {isP && (
            <select
              id="q-status"
              className="field !w-auto"
              aria-label={t('التوفر', 'Availability')}
              value={st}
              onChange={(e) => setSt(e.target.value)}
            >
              <option value="">{t('كل الحالات', 'Any availability')}</option>
              {(Object.keys(STATUS) as Status[]).map((s) => (
                <option key={s} value={s}>
                  {tx(STATUS[s])}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="panel !p-3 sm:!p-5">
        {isP ? (
          <table className="stack">
            <thead>
              <tr>
                <th>{t('المنتج', 'Product')}</th>
                <th>{t('السعر', 'Price')}</th>
                <th>{t('المخزون', 'Stock')}</th>
                <th>{t('التوفر', 'Availability')}</th>
                <th>
                  <span className="sr-only">{t('إجراءات', 'Actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(rows as Product[]).map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="flex items-center gap-3">
                      <Pic src={p.images[0]} className="!h-14 !w-12 flex-none rounded-lg" />
                      <span>
                        <strong className="block font-medium leading-snug">{tx(p.name)}</strong>
                        <span className="text-sm text-soft">
                          {byId(db.brands, p.brand)?.name || p.brand}
                          {p.review && t('، مراجعة الصيدلي', ', pharmacist review')}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td data-l={t('السعر', 'Price')}>
                    <NumCell
                      key={p.price}
                      v={p.price}
                      min={1}
                      label={t('السعر', 'Price')}
                      on={(price) => quick(p, { price })}
                    />
                  </td>
                  <td data-l={t('المخزون', 'Stock')}>
                    <NumCell
                      key={p.stock}
                      v={p.stock}
                      min={0}
                      label={t('المخزون', 'Stock')}
                      on={(stock) => quick(p, { stock })}
                    />
                  </td>
                  <td data-l={t('التوفر', 'Availability')}>
                    <select
                      className="field !min-h-11 !w-auto max-w-full"
                      aria-label={t('التوفر', 'Availability')}
                      value={p.status}
                      onChange={(e) =>
                        quick(p, {
                          status: e.target.value as Status,
                          ...(e.target.value === 'available' && !p.stock ? { stock: 1 } : {}),
                        })
                      }
                    >
                      {(Object.keys(STATUS) as Status[]).map((s) => (
                        <option key={s} value={s}>
                          {tx(STATUS[s])}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className="flex justify-end">
                      <Act p={() => setEdit(p)} d={() => setDel(p)} n={tx(p.name)} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <ul>
            {rows.map((r) => {
              const [a, b, img] = F.label(r, db, tx);
              return (
                <li
                  key={r.id}
                  className="flex items-center gap-3 border-b border-beige py-3 last:border-0"
                >
                  {img !== undefined && (
                    <Pic src={img} className="!h-14 !w-14 flex-none rounded-lg" />
                  )}
                  <span className="min-w-0 flex-1">
                    <strong className="block font-medium">{a}</strong>
                    <span className="line-clamp-1 text-sm text-soft">
                      {b}
                      {r.active === false && ` (${t('مخفي', 'hidden')})`}
                    </span>
                  </span>
                  <Act
                    p={() => setEdit(r)}
                    d={r.kind === 'hero' ? undefined : () => setDel(r)}
                    n={a}
                  />
                </li>
              );
            })}
          </ul>
        )}
        {!rows.length && (
          <p className="p-6 text-center text-soft">{t('لا توجد نتائج', 'Nothing matches')}</p>
        )}
      </div>

      {edit && <Editor coll={coll} row={edit} onClose={() => setEdit(null)} />}
      {del && (
        <Confirm
          title={t(`حذف "${label(del)}"؟`, `Delete “${label(del)}”?`)}
          text={t(
            'لا يمكن التراجع عن الحذف. يمكنك إخفاء العنصر أو تغيير توفره بدلًا من ذلك.',
            'This can’t be undone. You could hide it or change its availability instead.'
          )}
          yes={t('حذف', 'Delete')}
          onYes={async () => {
            if (await remove(coll, del.id)) say(t('حُذف', 'Deleted'));
          }}
          onClose={() => setDel(null)}
        />
      )}
    </>
  );
}

const Act = ({ p, d, n }: { p: () => void; d?: () => void; n: string }) => {
  const { t } = useStore();
  return (
    <span className="flex flex-none">
      <button
        type="button"
        className="icon"
        aria-label={t(`تعديل ${n}`, `Edit ${n}`)}
        onClick={p}
      >
        <Icon n="edit" s={20} />
      </button>
      {d && (
        <button
          type="button"
          className="icon !text-alert"
          aria-label={t(`حذف ${n}`, `Delete ${n}`)}
          onClick={d}
        >
          <Icon n="trash" s={20} />
        </button>
      )}
    </span>
  );
};

function NumCell({
  v,
  on,
  min,
  label,
}: {
  v: number;
  on: (n: number) => void;
  min: number;
  label: string;
}) {
  const [x, set] = useState(String(v));
  const done = () => {
    const n = Math.round(+x);
    if (x !== '' && n >= min && n !== v) on(n);
    else set(String(v));
  };

  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      aria-label={label}
      className="field !min-h-11 !w-28"
      value={x}
      onChange={(e) => set(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

/** Shrinks uploads to a web-friendly size in the browser before saving. */
async function toImage(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const draw = (size: number) => {
    const k = Math.min(1, size / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  };

  if (api.live) {
    try {
      const blob = await new Promise<Blob>((ok, no) =>
        draw(1400).toBlob((b) => (b ? ok(b) : no(new Error('Image failed'))), 'image/webp', 0.86)
      );
      return await api.uploadImage(blob);
    } catch {
      /* Firebase Storage is off: keep a small copy inside the document */
    }
  }

  let url = '';
  for (const size of [640, 520, 400]) {
    url = draw(size).toDataURL('image/webp', 0.75);
    if (url.length < 150_000) break;
  }
  return url;
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

/* ---------- Editor, Multi-Select & Store Settings ---------- */

function Editor({ coll, row, onClose }: { coll: Coll; row: any; onClose: () => void }) {
  const { t, tx, db, save, say } = useStore();
  const F = FORMS[coll]!;
  const isNew = !row.id;
  const [r, setR] = useState<any>(() => {
    const copy = structuredClone(row);
    if (coll === 'products') copy.brand = byId(db.brands, copy.brand)?.name ?? copy.brand;
    return copy;
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const set = (k: string, v: any) => {
    setR((o: any) => ({ ...o, [k]: v }));
    setErr((o) => ({ ...o, [k]: '' }));
  };

  const upload = async (f: File | undefined, on: (s: string) => void) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return say(t('الملف ليس صورة', 'That file isn’t an image'));
    try {
      on(await toImage(f));
    } catch {
      say(t('تعذر قراءة الصورة', 'Couldn’t read that image'));
    }
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    for (const f of F.fields) {
      if (f.when && !f.when(r)) continue;
      const v = r[f.k];
      if (
        f.type === 'num' &&
        (Number.isNaN(+v) ||
          v === '' ||
          (f.min !== undefined && +v < f.min) ||
          (f.max !== undefined && +v > f.max))
      ) {
        e[f.k] =
          f.max !== undefined
            ? t(`أدخل رقمًا بين ${f.min} و${f.max}`, `A number from ${f.min} to ${f.max}`)
            : t(
                `أدخل رقمًا لا يقل عن ${f.min ?? 0}`,
                `A number of at least ${f.min ?? 0}`
              );
      }
      if (f.optional || f.type === 'num' || f.type === 'bool') continue;
      if ((f.type === 'bi' || f.type === 'biarea') && !(v?.ar?.trim() && v?.en?.trim())) {
        e[f.k] = t('يرجى إدخال النص بالعربية والإنجليزية', 'Fill in both Arabic and English');
      }
      if (['text', 'select', 'id', 'date'].includes(f.type) && !String(v ?? '').trim()) {
        e[f.k] = t('هذا الحقل مطلوب', 'This is required');
      }
      if (f.type === 'multi' && !v?.length) {
        e[f.k] = t('اختر عنصرًا واحدًا على الأقل', 'Choose at least one');
      }
    }

    setErr(e);
    if (Object.keys(e).length) {
      if (coll === 'products' && F.fields.some((f) => f.advanced && e[f.k])) {
        setShowAdvanced(true);
      }
      return say(t('يرجى مراجعة الحقول المحددة', 'Check the highlighted fields'));
    }

    const out = { ...r };
    for (const f of F.fields) if (f.type === 'num') out[f.k] = +out[f.k];

    if (isNew || coll === 'codes') {
      out.id =
        coll === 'codes'
          ? String(r.id).trim().toUpperCase()
          : slugify(
              typeof r.name === 'string'
                ? r.name
                : r.name?.en ?? r.title?.en ?? r.text?.en ?? ''
            ) || uid();
      if (isNew && (db[coll] as any[]).some((x) => x.id === out.id)) {
        if (coll === 'codes') {
          setErr({ id: t('هذا الكود موجود مسبقًا', 'This code already exists') });
          return;
        }
        out.id += `-${uid().slice(0, 4)}`;
      }
    }

    if (coll === 'products') {
      // The brand field takes a name. Known names are stored as their brand id, so brand pages keep working.
      const typed = String(out.brand).trim().toLowerCase();
      out.brand = db.brands.find((b) => b.id === typed || b.name.toLowerCase() === typed)?.id ?? String(out.brand).trim();
    }

    if (coll === 'products' && out.stock === 0 && out.status === 'available') {
      out.status = 'unavailable';
    }

    setBusy(true);
    const ok = await save(coll, out);
    setBusy(false);
    if (ok) {
      say(isNew ? t('تمت الإضافة بنجاح', 'Added') : t('تم حفظ التعديلات', 'Changes saved'));
      onClose();
    }
  };

  const Multi = ({
    v,
    on,
    opts,
    id,
  }: {
    v: string[];
    on: (v: string[]) => void;
    opts: Opt[];
    id: string;
  }) => <PickMany v={v} on={on} opts={opts} id={id} />;

  const input = (f: FieldDef) => {
    const id = `e-${f.k}`;
    const v = r[f.k];
    const bad = err[f.k] ? true : undefined;

    switch (f.type) {
      case 'bi':
      case 'biarea': {
        const Tag = f.type === 'bi' ? 'input' : 'textarea';
        return (
          <div className="grid gap-2 sm:grid-cols-2">
            {(['ar', 'en'] as const).map((l) => (
              <Tag
                key={l}
                id={`${id}-${l}`}
                dir={l === 'ar' ? 'rtl' : 'ltr'}
                lang={l}
                className="field"
                aria-invalid={bad}
                placeholder={
                  f.ph?.[l] ?? (l === 'ar' ? 'اكتب بالعربية...' : 'Write in English...')
                }
                aria-label={`${tx(f.l)} (${l === 'ar' ? 'العربية' : 'English'})`}
                value={v?.[l] ?? ''}
                onChange={(e: any) => set(f.k, { ...(v ?? nil), [l]: e.target.value })}
              />
            ))}
          </div>
        );
      }
      case 'num':
        return (
          <input
            id={id}
            type="number"
            inputMode="decimal"
            className="field"
            placeholder={f.ph?.ar ?? f.ph?.en}
            aria-invalid={bad}
            value={v}
            onChange={(e) => set(f.k, e.target.value)}
          />
        );
      case 'date':
        return (
          <input
            id={id}
            type="date"
            className="field"
            aria-invalid={bad}
            value={v}
            onChange={(e) => set(f.k, e.target.value)}
          />
        );
      case 'select':
        return (
          <select
            id={id}
            className="field"
            aria-invalid={bad}
            value={v}
            onChange={(e) => set(f.k, e.target.value)}
          >
            <option value="" disabled>
              {t('اختر من القائمة', 'Choose')}
            </option>
            {f.opts!(db, tx).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        );
      case 'multi':
        return Multi({ v, on: (x) => set(f.k, x), opts: f.opts!(db, tx), id });
      case 'img':
        return (
          <div className="flex flex-wrap items-center gap-3">
            {v && <Pic src={v} className="!h-20 !w-24 rounded-xl" />}
            <label className="btn line small cursor-pointer">
              <Icon n="upload" s={18} />
              {v ? t('تغيير الصورة', 'Change image') : t('رفع صورة', 'Upload image')}
              <input
                id={id}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => upload(e.target.files?.[0], (s) => set(f.k, s))}
              />
            </label>
            {v && (
              <button type="button" className="txt min-h-11" onClick={() => set(f.k, '')}>
                {t('إزالة', 'Remove')}
              </button>
            )}
          </div>
        );
      case 'imgs':
        return (
          <div className="flex flex-wrap items-center gap-3">
            {(v as string[]).map((s, i) => (
              <span key={i} className="relative">
                <Pic src={asset(s)} className="!h-24 !w-20 rounded-xl" />
                <button
                  type="button"
                  className="icon absolute -end-3 -top-3 !h-9 !w-9 !bg-white shadow-card"
                  aria-label={t('إزالة الصورة', 'Remove image')}
                  onClick={() => set(f.k, v.filter((_: any, j: number) => j !== i))}
                >
                  <Icon n="close" s={16} />
                </button>
              </span>
            ))}
            <label className="btn line small cursor-pointer">
              <Icon n="upload" s={18} />
              {t('رفع صورة', 'Upload image')}
              <input
                id={id}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => upload(e.target.files?.[0], (s) => set(f.k, [...v, s]))}
              />
            </label>
          </div>
        );
      case 'steps':
        return (
          <div className="grid gap-3">
            {v.map((s: any, i: number) => (
              <div key={i} className="grid gap-2 rounded-2xl bg-beige p-4">
                <div className="flex items-center justify-between">
                  <strong className="font-medium">
                    {t(`خطوة ${i + 1}`, `Step ${i + 1}`)}
                  </strong>
                  <button
                    type="button"
                    className="icon !text-alert"
                    aria-label={t('حذف الخطوة', 'Delete step')}
                    onClick={() => set(f.k, v.filter((_: any, j: number) => j !== i))}
                  >
                    <Icon n="trash" s={18} />
                  </button>
                </div>
                {(['title', 'text'] as const).map((k) => (
                  <div key={k} className="grid gap-2 sm:grid-cols-2">
                    {(['ar', 'en'] as const).map((l) => (
                      <input
                        key={l}
                        id={`${id}-${i}-${k}-${l}`}
                        dir={l === 'ar' ? 'rtl' : 'ltr'}
                        className="field"
                        aria-label={`${k === 'title' ? t('العنوان', 'Title') : t('الشرح', 'Text')} ${l}`}
                        placeholder={`${k === 'title' ? t('العنوان', 'Title') : t('الشرح', 'Text')} (${l === 'ar' ? 'العربية' : 'English'})`}
                        value={s[k][l]}
                        onChange={(e) =>
                          set(
                            f.k,
                            v.map((x: any, j: number) =>
                              j === i ? { ...x, [k]: { ...x[k], [l]: e.target.value } } : x
                            )
                          )
                        }
                      />
                    ))}
                  </div>
                ))}
                {Multi({
                  v: s.products,
                  on: (ps) =>
                    set(
                      f.k,
                      v.map((x: any, j: number) => (j === i ? { ...x, products: ps } : x))
                    ),
                  opts: f.opts!(db, tx),
                  id: `${id}-${i}`,
                })}
              </div>
            ))}
            <button
              type="button"
              className="btn line small justify-self-start"
              onClick={() => set(f.k, [...v, { title: nil, text: nil, products: [] }])}
            >
              <Icon n="plus" s={16} />
              {t('إضافة خطوة', 'Add step')}
            </button>
          </div>
        );
      default: {
        const isBrand = f.k === 'brand' && !!f.opts;
        const rawVal = String(v ?? '');
        const query = rawVal.trim().toLowerCase();
        const suggestions = isBrand
          ? f
              .opts!(db, tx)
              .map(([, labelText]) => labelText)
              .filter((labelText, idx, arr) => arr.indexOf(labelText) === idx)
              .filter((labelText) =>
                query ? labelText.toLowerCase().includes(query) : true
              )
              .slice(0, 7)
          : [];

        return (
          <div className="relative">
            <input
              id={id}
              type="text"
              autoComplete="off"
              className="field !bg-none !px-3.5"
              style={{ backgroundImage: 'none' }}
              aria-invalid={bad}
              disabled={f.type === 'id' && !isNew}
              placeholder={
                f.ph?.ar ??
                (isBrand
                  ? t('اكتب اسم العلامة التجارية…', 'Type brand name…')
                  : undefined)
              }
              value={v ?? ''}
              onChange={(e) => set(f.k, e.target.value)}
            />
            {isBrand && suggestions.length > 0 && rawVal.trim().length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestions.map((nameText) => (
                  <button
                    key={nameText}
                    type="button"
                    onClick={() => set(f.k, nameText)}
                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                      rawVal === nameText
                        ? 'border-olive bg-olive text-white'
                        : 'border-sand bg-white text-ink hover:bg-beige'
                    }`}
                  >
                    {nameText}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }
    }
  };

  const b = coll === 'bundles' ? bundleOf(db, { ...r, price: +r.price || 0 }) : null;
  const pr =
    coll === 'products' && +r.price
      ? priceOf(db, { ...r, price: +r.price, discount: +r.discount || 0 })
      : null;

  const visibleFields = F.fields.filter((f) => {
    if (f.when && !f.when(r)) return false;
    if (coll === 'products' && f.advanced && !showAdvanced) return false;
    return true;
  });

  const hasAdvanced = coll === 'products' && F.fields.some((f) => f.advanced);

  return (
    <Modal
      wide
      title={
        isNew
          ? t(`إضافة ${F.one.ar}`, `Add ${F.one.en}`)
          : t(`تعديل ${F.one.ar}`, `Edit ${F.one.en}`)
      }
      onClose={onClose}
    >
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {coll === 'products' && (
          <p className="rounded-xl bg-beige/70 px-4 py-2.5 text-sm text-soft">
            {t(
              'أدخل البيانات الأساسية للمنتج أولًا، ويمكنك فتح التفاصيل الطبية ومكتشف البشرة متى احتجت إليها.',
              'Enter basic product details first; open clinical and skin-finder options anytime if needed.'
            )}
          </p>
        )}

        {visibleFields.map((f) =>
          f.type === 'bool' ? (
            <label key={f.k} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                id={`e-${f.k}`}
                type="checkbox"
                className="h-5 w-5 accent-olive"
                checked={!!r[f.k]}
                onChange={(e) => set(f.k, e.target.checked)}
              />
              {tx(f.l)}
            </label>
          ) : (
            <div key={f.k} role="group" aria-label={tx(f.l)}>
              <span className="mb-1.5 flex items-center gap-2 font-medium">
                <span>{tx(f.l)}</span>
                {f.optional && (
                  <span className="text-xs font-normal text-soft">
                    ({t('اختياري', 'Optional')})
                  </span>
                )}
              </span>
              {input(f)}
              {err[f.k] ? (
                <p role="alert" className="mt-1 text-sm text-alert">
                  {err[f.k]}
                </p>
              ) : (
                f.hint && <p className="mt-1 text-sm text-soft">{tx(f.hint)}</p>
              )}
            </div>
          )
        )}

        {hasAdvanced && (
          <div className="border-t border-beige pt-3">
            <button
              type="button"
              className="btn line small"
              onClick={() => setShowAdvanced((v) => !v)}
            >
              {showAdvanced
                ? t('إخفاء التفاصيل الطبية ومكتشف البشرة', 'Hide clinical & skin-finder details')
                : t(
                    'إظهار التفاصيل الطبية ومكتشف البشرة (اختياري)',
                    'Show clinical & skin-finder details (optional)'
                  )}
            </button>
          </div>
        )}

        {b && (
          <p className="rounded-xl bg-mist p-4">
            {t(
              `السعر الأصلي ${b.was} ج.م، الخصم المحسوب ${b.pct}%`,
              `Original total EGP ${b.was}, calculated discount ${b.pct}%`
            )}
          </p>
        )}
        {pr && pr.pct > 0 && (
          <p className="rounded-xl bg-mist p-4">
            {t(
              `سعر البيع بعد الخصم: ${pr.now} ج.م (-${pr.pct}%)`,
              `Selling price after discount: EGP ${pr.now} (-${pr.pct}%)`
            )}
          </p>
        )}

        <div className="sticky bottom-0 -mx-5 -mb-5 flex justify-end gap-3 border-t border-sand bg-ivory p-4 sm:-mx-7 sm:-mb-7">
          <button type="button" className="btn line" onClick={onClose}>
            {t('إلغاء', 'Cancel')}
          </button>
          <button className="btn" disabled={busy}>
            {isNew ? t('إضافة', 'Add') : t('حفظ التعديلات', 'Save changes')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PickMany({
  v,
  on,
  opts,
  id,
}: {
  v: string[];
  on: (v: string[]) => void;
  opts: Opt[];
  id: string;
}) {
  const { t } = useStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const blurTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (blurTimer.current) window.clearTimeout(blurTimer.current);
    },
    []
  );

  const optMap = useMemo(() => new Map(opts), [opts]);
  const available = useMemo(
    () => opts.filter(([k]) => !v.includes(k)),
    [opts, v]
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return available.slice(0, 7);
    return available
      .filter(
        ([k, l]) =>
          l.toLowerCase().includes(q) || k.toLowerCase().includes(q)
      )
      .slice(0, 7);
  }, [available, query]);

  const pickKey = (key: string) => {
    if (!v.includes(key)) on([...v, key]);
    setQuery('');
    setOpen(false);
  };

  const commitQuery = () => {
    const clean = query.trim();
    if (!clean) return;

    const exact = available.find(
      ([k, l]) =>
        l.toLowerCase() === clean.toLowerCase() ||
        k.toLowerCase() === clean.toLowerCase()
    );
    if (exact) {
      pickKey(exact[0]);
      return;
    }

    if (matches.length === 1) {
      pickKey(matches[0][0]);
      return;
    }

    if (!v.includes(clean)) {
      on([...v, clean]);
    }
    setQuery('');
    setOpen(false);
  };

  return (
    <div className="grid gap-2.5">
      {v.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {v.map((k) => {
            const text = optMap.get(k) ?? k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed="true"
                className="chip !px-4 text-[.95rem]"
                onClick={() => on(v.filter((x) => x !== k))}
              >
                {text}
                <span className="ms-2 inline-flex">
                  <Icon n="close" s={14} />
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="relative">
        <div className="flex items-center gap-2">
          <input
            id={id}
            type="text"
            autoComplete="off"
            className="field !bg-none min-w-0 flex-1"
            style={{ backgroundImage: 'none' }}
            value={query}
            placeholder={t(
              'ابحث أو اكتب الاسم واضغط Enter…',
              'Search or type name and press Enter…'
            )}
            aria-label={t('ابحث أو اكتب الاسم', 'Search or type name')}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              blurTimer.current = window.setTimeout(() => setOpen(false), 140);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitQuery();
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
          <button
            type="button"
            className="btn small flex-none"
            onClick={commitQuery}
          >
            {t('إضافة', 'Add')}
          </button>
        </div>

        {open && matches.length > 0 && (
          <div
            role="listbox"
            className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-52 overflow-y-auto rounded-2xl border border-sand bg-white p-1.5 shadow-card"
          >
            {matches.map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="option"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickKey(k);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-start text-sm transition-colors hover:bg-beige"
              >
                <span className="font-medium text-ink">{l}</span>
                <span className="text-xs text-soft">{t('إضافة', 'Add')}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Store() {
  const { t, db, save, say } = useStore();
  const [s, set] = useState<Settings>(() => structuredClone(settings(db)));
  const [err, setErr] = useState('');

  const Bi = (k: 'name' | 'address' | 'hours', l: string) => (
    <div>
      <span className="mb-1.5 block font-medium">{l}</span>
      <div className="grid gap-2 sm:grid-cols-2">
        {(['ar', 'en'] as const).map((g) => (
          <input
            key={g}
            id={`g-${k}-${g}`}
            className="field"
            dir={g === 'ar' ? 'rtl' : 'ltr'}
            aria-label={`${l} (${g})`}
            value={s[k][g]}
            onChange={(e) => set({ ...s, [k]: { ...s[k], [g]: e.target.value } })}
          />
        ))}
      </div>
    </div>
  );

  const Tx = (
    k:
      | 'phone'
      | 'whatsapp'
      | 'email'
      | 'facebook'
      | 'instagram'
      | 'tiktok'
      | 'maps'
      | 'site_url',
    l: string,
    hint?: string
  ) => (
    <label className="block">
      <span className="mb-1.5 block font-medium">{l}</span>
      <input
        id={`g-${k}`}
        className="field"
        dir="ltr"
        value={s[k]}
        onChange={(e) => set({ ...s, [k]: e.target.value })}
      />
      {hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}
    </label>
  );

  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const w = s.whatsapp.replace(/\D/g, '');
        if (w && !/^\d{10,15}$/.test(w)) {
          return setErr(
            t(
              'اكتب رقم واتساب مع كود الدولة، مثل 201012345678',
              'Enter the WhatsApp number with country code, such as 201012345678'
            )
          );
        }
        if (/^0/.test(w)) {
          return setErr(
            t(
              'ابدأ بكود الدولة 20 بدلًا من الصفر',
              'Start with country code 20 instead of 0'
            )
          );
        }
        setErr('');
        if (
          await save('settings', {
            ...s,
            whatsapp: w,
            free_over: 0,
            areas: [], // delivery is agreed with each customer
          })
        ) {
          say(t('تم حفظ بيانات المتجر', 'Store details saved'));
        }
      }}
    >
      <h1 className="!text-3xl">{t('بيانات المتجر', 'Store details')}</h1>
      <section className="panel grid gap-5">
        {Bi('name', t('اسم الصيدلية', 'Pharmacy name'))}
        {Bi('address', t('العنوان', 'Address'))}
        {Bi('hours', t('مواعيد العمل', 'Opening hours'))}
        <div className="grid gap-5 sm:grid-cols-2">
          {Tx(
            'whatsapp',
            t('رقم واتساب', 'WhatsApp number'),
            t('مع كود الدولة وبلا مسافات: 201012345678', 'With country code, no spaces: 201012345678')
          )}
          {Tx('phone', t('الهاتف', 'Phone'))}
          {Tx('email', t('البريد الإلكتروني', 'Email'))}
          {Tx('maps', t('رابط خرائط Google', 'Google Maps link'))}
          {Tx('instagram', 'Instagram')}
          {Tx('facebook', 'Facebook')}
          {Tx('tiktok', 'TikTok')}
          {Tx(
            'site_url',
            t('رابط الموقع', 'Website address'),
            t('يُستخدم في روابط المنتجات داخل رسائل واتساب.', 'Used for product links in WhatsApp messages.')
          )}
        </div>
      </section>

      <section className="panel">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            id="g-demo"
            type="checkbox"
            className="h-5 w-5 accent-olive"
            checked={s.demo}
            onChange={(e) => set({ ...s, demo: e.target.checked })}
          />
          {t('إظهار تنبيهات "بيانات توضيحية"', 'Show “sample data” notices')}
        </label>
        <p className="text-sm text-soft">
          {t(
            'أوقفها فقط بعد إدخال منتجاتك وأسعارك الحقيقية.',
            'Turn this off only once your real products and prices are in.'
          )}
        </p>
      </section>

      {err && (
        <p role="alert" className="text-alert">
          {err}
        </p>
      )}
      <button className="btn justify-self-start">
        {t('حفظ بيانات المتجر', 'Save store details')}
      </button>
    </form>
  );
}