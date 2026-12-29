import React, { useEffect, useMemo, useState } from 'react';
import type { Product, Status } from '../types';
import { byId, useStore } from '../lib/store';
import { priceOf, search, STATUS } from '../lib/catalog';
import { SKIN } from '../lib/finder';
import { askText, reserveText } from '../lib/messages';
import {
  AddButton,
  Crumbs,
  DemoNote,
  Empty,
  Field,
  Grid,
  Icon,
  Lines,
  Link,
  Modal,
  Pic,
  Price,
  ProductCard,
  Qty,
  Stars,
  StatusTag,
  uid,
  useForm,
} from '../ui';

/* ---------- Catalog Groups & Filters ---------- */

const GROUPS: Record<string, { ar: string; en: string; ia: string; ie: string }> = {
  skin: {
    ar: 'العناية بالبشرة',
    en: 'Skincare',
    ia: 'من التنظيف حتى واقي الشمس.',
    ie: 'From cleanser to sunscreen.',
  },
};

interface F {
  cat: string[];
  brand: string[];
  skin: string[];
  concern: string[];
  status: string[];
  max: number;
  min: number;
  rating: number;
}

const none: F = {
  cat: [],
  brand: [],
  skin: [],
  concern: [],
  status: [],
  max: 0,
  min: 0,
  rating: 0,
};

/* ---------- Shop & Filtered Listings ---------- */

export function Shop({ scope, slug }: { scope: 'shop' | 'category' | 'brand'; slug?: string }) {
  const { db, t, tx, query, setQuery, openWa } = useStore();
  const [f, setF] = useState<F>(none);
  const [sort, setSort] = useState('featured');
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(16);

  useEffect(() => {
    setF(none);
    setN(16);
    if (scope !== 'shop') setQuery('');
  }, [scope, slug]);

  const brand = scope === 'brand' ? byId(db.brands, slug!) : undefined;
  const cat = scope === 'category' ? byId(db.categories, slug!) : undefined;
  const grp = scope === 'category' ? GROUPS[slug!] : undefined;

  const base = useMemo(() => {
    const all = query && scope === 'shop' ? search(db, query) : db.products;
    if (brand) return all.filter((p) => p.brand === brand.id);
    if (cat) return all.filter((p) => p.category === cat.id || p.also.includes(cat.id));
    if (grp) {
      const ids = db.categories.filter((c) => c.grp === slug).map((c) => c.id);
      return all.filter((p) => ids.includes(p.category));
    }
    return all;
  }, [db, query, scope, slug]);

  const list = useMemo(() => {
    const any = (a: string[], b: string[]) => !a.length || a.some((x) => b.includes(x));
    const out = base.filter((p) => {
      const c = priceOf(db, p).now;
      return (
        any(f.cat, [p.category, ...p.also]) &&
        any(f.brand, [p.brand]) &&
        any(f.skin, p.skins) &&
        any(f.concern, p.concerns) &&
        any(f.status, [p.status]) &&
        (!f.min || c >= f.min) &&
        (!f.max || c <= f.max) &&
        p.rating >= f.rating
      );
    });
    const by: Record<string, (a: Product, b: Product) => number> = {
      best: (a, b) => b.best - a.best,
      newest: (a, b) => b.created.localeCompare(a.created),
      low: (a, b) => priceOf(db, a).now - priceOf(db, b).now,
      high: (a, b) => priceOf(db, b).now - priceOf(db, a).now,
    };
    return by[sort]
      ? [...out].sort(by[sort])
      : query
        ? out
        : [...out].sort(
            (a, b) => Number(b.status === 'available') - Number(a.status === 'available') || b.best - a.best
          );
  }, [base, f, sort, db]);

  if (scope !== 'shop' && !brand && !cat && !grp) return <Missing />;

  const title = brand
    ? brand.name
    : cat
      ? tx(cat.name)
      : grp
        ? t(grp.ar, grp.en)
        : query
          ? t(`نتائج "${query}"`, `Results for “${query}”`)
          : t('كل المنتجات', 'Shop all products');

  const sub = brand ? tx(brand.intro) : cat ? tx(cat.intro) : grp ? t(grp.ia, grp.ie) : '';

  const count =
    f.cat.length +
    f.brand.length +
    f.skin.length +
    f.concern.length +
    f.status.length +
    (f.max || f.min ? 1 : 0) +
    (f.rating ? 1 : 0);

  const toggle = (k: 'cat' | 'brand' | 'skin' | 'concern' | 'status', v: string) => {
    setN(16);
    setF((o) => ({
      ...o,
      [k]: o[k].includes(v) ? o[k].filter((x) => x !== v) : [...o[k], v],
    }));
  };

  const Group = ({
    k,
    h,
    opts,
    start,
  }: {
    k: 'cat' | 'brand' | 'skin' | 'concern' | 'status';
    h: string;
    opts: [string, string][];
    start?: boolean;
  }) => (
    <details open={start || f[k].length > 0} className="border-b border-sand py-1">
      <summary className="flex min-h-12 list-none items-center justify-between font-medium">
        {h}
        <Icon n="down" s={16} />
      </summary>
      <div className="grid pb-3">
        {opts.map(([v, l]) => (
          <label key={v} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              id={`f-${k}-${v}`}
              type="checkbox"
              className="h-5 w-5 accent-olive"
              checked={f[k].includes(v)}
              onChange={() => toggle(k, v)}
            />
            {l}
          </label>
        ))}
      </div>
    </details>
  );

  const filters = (
    <div>
      {scope !== 'category' &&
        Group({
          k: 'cat',
          h: t('الفئة', 'Category'),
          start: true,
          opts: db.categories
            .filter((c) => base.some((p) => p.category === c.id || p.also.includes(c.id)))
            .map((c) => [c.id, tx(c.name)]),
        })}
      {scope !== 'brand' &&
        Group({
          k: 'brand',
          h: t('العلامة', 'Brand'),
          opts: db.brands
            .filter((b) => base.some((p) => p.brand === b.id))
            .map((b) => [b.id, b.name]),
        })}
      {Group({
        k: 'status',
        h: t('التوفر', 'Availability'),
        start: true,
        opts: (Object.keys(STATUS) as Status[]).map((s) => [s, tx(STATUS[s])]),
      })}
      <fieldset className="border-b border-sand py-4">
        <legend className="float-start mb-2 w-full font-medium">{t('السعر (ج.م)', 'Price (EGP)')}</legend>
        <div className="clear-both flex items-center gap-2">
          <input
            id="f-min"
            type="number"
            inputMode="numeric"
            min={0}
            className="field"
            placeholder={t('من', 'Min')}
            aria-label={t('أقل سعر', 'Minimum price')}
            value={f.min || ''}
            onChange={(e) => setF({ ...f, min: Math.max(0, +e.target.value) })}
          />
          <input
            id="f-max"
            type="number"
            inputMode="numeric"
            min={0}
            className="field"
            placeholder={t('إلى', 'Max')}
            aria-label={t('أعلى سعر', 'Maximum price')}
            value={f.max || ''}
            onChange={(e) => setF({ ...f, max: Math.max(0, +e.target.value) })}
          />
        </div>
      </fieldset>
      {Group({
        k: 'skin',
        h: t('نوع البشرة', 'Skin type'),
        opts: Object.entries(SKIN)
          .filter(([k]) => k !== 'unsure')
          .map(([k, v]) => [k, tx(v)]),
      })}
      {Group({
        k: 'concern',
        h: t('الاهتمام الأساسي', 'Main concern'),
        opts: db.concerns.map((c) => [c.id, tx(c.name)]),
      })}
      <div className="py-4">
        <p className="mb-2 font-medium">{t('التقييم', 'Rating')}</p>
        <div className="flex flex-wrap gap-2">
          {[0, 4, 4.5].map((r) => (
            <button
              key={r}
              type="button"
              className="chip !px-4"
              aria-pressed={f.rating === r}
              onClick={() => setF({ ...f, rating: r })}
            >
              {r ? t(`${r} فأكثر`, `${r} and up`) : t('الكل', 'Any')}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="wrap pb-20 pt-6">
      <Crumbs
        items={
          brand
            ? [[t('العلامات', 'Brands'), 'brands'], [brand.name]]
            : cat || grp
              ? [[t('كل المنتجات', 'Shop all'), 'shop'], [title]]
              : [[t('كل المنتجات', 'Shop all')]]
        }
      />

      <div
        className={
          cat
            ? 'mb-8 grid items-center gap-5 overflow-hidden rounded-3xl bg-beige sm:grid-cols-[1.4fr_1fr]'
            : 'mb-7'
        }
      >
        <div className={cat ? 'p-6 sm:p-10' : ''}>
          <h1>{title}</h1>
          {sub && <p className="mt-2 text-lg text-soft">{sub}</p>}
        </div>
        {cat && <Pic src={cat.image} eager className="h-44 sm:h-64" />}
      </div>

      {grp && (
        <div className="scroller mb-6 !gap-2">
          {db.categories
            .filter((c) => c.grp === slug)
            .map((c) => (
              <Link key={c.id} to="category" slug={c.id} className="chip">
                {tx(c.name)}
              </Link>
            ))}
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="hidden lg:block">{!open && filters}</aside>

        <div>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn line small lg:!hidden"
              onClick={() => setOpen(true)}
            >
              <Icon n="filter" s={18} />
              {t('تصفية', 'Filter')}
              {count ? ` (${count})` : ''}
            </button>

            <p className="text-soft" aria-live="polite">
              {t(
                `${list.length} منتج`,
                `${list.length} ${list.length === 1 ? 'product' : 'products'}`
              )}
            </p>

            {(count > 0 || query) && (
              <button
                type="button"
                className="txt min-h-11"
                onClick={() => {
                  setF(none);
                  setQuery('');
                }}
              >
                {t('مسح الكل', 'Clear all')}
              </button>
            )}

            <select
              id="sort"
              aria-label={t('الترتيب', 'Sort')}
              className="field ms-auto !w-auto"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="featured">{t('المميزة', 'Featured')}</option>
              <option value="best">{t('الأكثر مبيعًا', 'Best selling')}</option>
              <option value="newest">{t('الأحدث', 'Newest')}</option>
              <option value="low">{t('السعر: من الأقل', 'Price: low to high')}</option>
              <option value="high">{t('السعر: من الأعلى', 'Price: high to low')}</option>
            </select>
          </div>

          {list.length ? (
            <>
              <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4 lg:grid-cols-3">
                {list.slice(0, n).map((p) => (
                  <ProductCard key={p.id} p={p} />
                ))}
              </div>
              {n < list.length && (
                <div className="mt-10 text-center">
                  <button type="button" className="btn line" onClick={() => setN(n + 16)}>
                    {t(`عرض المزيد (${list.length - n})`, `Show more (${list.length - n})`)}
                  </button>
                </div>
              )}
            </>
          ) : (
            <Empty
              title={t('لا توجد منتجات مطابقة', 'No products match')}
              text={t(
                'أزيلي بعض الفلاتر، أو اسألينا عن المنتج الذي تبحثين عنه.',
                'Remove a filter or two, or ask us about what you’re looking for.'
              )}
            >
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setF(none);
                  setQuery('');
                }}
              >
                {t('مسح الفلاتر', 'Clear filters')}
              </button>
              <button
                type="button"
                className="btn line"
                onClick={() =>
                  openWa({
                    title: { ar: 'اسألي عن منتج', en: 'Ask about a product' },
                    text: t(
                      `مرحبًا، أبحث عن منتج: ${query}`,
                      `Hello, I’m looking for: ${query}`
                    ),
                  })
                }
              >
                {t('اسألي عبر واتساب', 'Ask on WhatsApp')}
              </button>
            </Empty>
          )}

          <DemoNote />
        </div>
      </div>

      {open && (
        <Modal title={t('تصفية المنتجات', 'Filter products')} onClose={() => setOpen(false)}>
          {filters}
          <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-3 border-t border-sand bg-ivory p-4">
            <button type="button" className="btn line flex-1" onClick={() => setF(none)}>
              {t('مسح', 'Clear')}
            </button>
            <button type="button" className="btn flex-1" onClick={() => setOpen(false)}>
              {t(`عرض ${list.length}`, `Show ${list.length}`)}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ---------- Missing Route Fallback ---------- */

export const Missing = () => {
  const { t } = useStore();
  return (
    <div className="wrap py-16">
      <Empty
        top
        title={t('الصفحة غير موجودة', 'Page not found')}
        text={t('ربما تغير الرابط أو حُذف المنتج.', 'The link may have changed, or the item was removed.')}
      >
        <Link to="shop" className="btn">
          {t('كل المنتجات', 'Shop all')}
        </Link>
        <Link to="home" className="btn line">
          {t('الرئيسية', 'Home')}
        </Link>
      </Empty>
    </div>
  );
};

/* ---------- Product Details ---------- */

export function ProductPage({ id }: { id: string }) {
  const { db, t, tx, add, wish, toggleWish, openWa, link, submit, say } = useStore();
  const p = byId(db.products, id);
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [write, setWrite] = useState(false);
  const [stars, setStars] = useState(5);
  const f = useForm({ name: '', text: '' });

  useEffect(() => {
    setImg(0);
    setQty(1);
    setWrite(false);
  }, [id]);

  if (!p) return <Missing />;

  const c = priceOf(db, p);
  const brand = byId(db.brands, p.brand);
  const cat = byId(db.categories, p.category);
  const on = wish.includes(p.id);
  const url = link('product', p.id);

  const related = db.products
    .filter((x) => x.id !== p.id && !x.review)
    .map((x) => ({
      x,
      s:
        Number(x.category === p.category) * 3 +
        x.concerns.filter((k) => p.concerns.includes(k)).length +
        Number(x.brand === p.brand) +
        x.best / 100,
    }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 4)
    .map((r) => r.x);

  const reviews = db.reviews.filter((r) => r.product === p.id && r.approved);

  const faqs: [string, string][] = [
    [
      t('هل يناسب بشرتي؟', 'Is it right for my skin?'),
      p.skins.length
        ? t(
            `المنتج مدرج للبشرة: ${p.skins.map((s) => SKIN[s].ar).join('، ')}. إذا لم تكوني متأكدة، جربي مكتشف البشرة أو اسألي الصيدلي.`,
            `It’s listed for ${p.skins.map((s) => SKIN[s].en.toLowerCase()).join(', ')} skin. If you’re not sure, try the skin finder or ask a pharmacist.`
          )
        : t(
            'هذا المنتج لا يرتبط بنوع بشرة معين.',
            'This item isn’t tied to a skin type.'
          ),
    ],
    [
      t('هل أستخدمه أثناء الحمل أو الرضاعة؟', 'Can I use it while pregnant or breastfeeding?'),
      t(
        'اسألي طبيبك أو الصيدلي قبل البدء، وأخبريه بكل المنتجات التي تستخدمينها.',
        'Ask your doctor or pharmacist before starting, and tell them everything else you use.'
      ),
    ],
    [
      t('متى يتأكد طلبي؟', 'When is my order confirmed?'),
      t(
        'بعد أن تراجع الصيدلية الطلب وتتواصل معك لتأكيد التوفر والسعر.',
        'Once the pharmacy reviews it and contacts you to confirm availability and price.'
      ),
    ],
  ];

  const Block = ({
    h,
    children,
    open,
  }: {
    h: string;
    children: React.ReactNode;
    open?: boolean;
  }) => (
    <details open={open} className="group border-b border-sand">
      <summary className="display flex min-h-14 list-none items-center justify-between text-xl text-olive">
        {h}
        <span className="transition-transform group-open:rotate-180">
          <Icon n="down" s={18} />
        </span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );

  return (
    <div className="wrap pb-16 pt-6">
      <Crumbs
        items={[
          ...(cat ? [[tx(cat.name), 'category', cat.id] as [string, string, string]] : []),
          [tx(p.name)],
        ]}
      />

      <div className="grid gap-8 md:grid-cols-2 lg:gap-14">
        <div className="md:sticky md:top-24 md:self-start">
          <Pic src={p.images[img]} alt={tx(p.name)} eager className="aspect-[5/6] max-h-[640px] rounded-3xl" />
          {p.images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {p.images.map((s, i) => (
                <button
                  key={s + i}
                  type="button"
                  aria-label={t(`صورة ${i + 1}`, `Image ${i + 1}`)}
                  aria-pressed={i === img}
                  onClick={() => setImg(i)}
                  className={`overflow-hidden rounded-xl border-2 ${
                    i === img ? 'border-olive' : 'border-transparent'
                  }`}
                >
                  <Pic src={s} className="!h-20 !w-20" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <Link to="brand" slug={p.brand} className="txt">
            {brand?.name}
          </Link>
          <h1 className="mt-2 !text-[clamp(1.7rem,1.3rem+1.6vw,2.6rem)]">{tx(p.name)}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-soft">
            <bdi>{p.size}</bdi>
            {p.rating > 0 && (
              <span className="inline-flex items-center gap-2">
                <Stars v={p.rating} />
                <span>{p.rating.toFixed(1)}</span>
              </span>
            )}
          </div>

          <p className="mt-5 max-w-[60ch] text-lg">{tx(p.description)}</p>
          <div className="mt-6 grid gap-2">
            <Price big {...c} />
            <StatusTag s={p.status} />
          </div>

          {p.review && (
            <p className="mt-5 rounded-2xl bg-sand p-4">
              {t(
                'هذا المنتج يخضع لمراجعة الصيدلي قبل تأكيد الطلب، ولا يظهر في التوصيات التلقائية.',
                'A pharmacist reviews this item before any order is confirmed. It never appears in automatic recommendations.'
              )}
            </p>
          )}

          <div className="mt-6 grid gap-3">
            {p.status !== 'unavailable' && (
              <div className="flex flex-wrap gap-3">
                <Qty
                  v={qty}
                  max={p.status === 'available' ? Math.max(1, p.stock) : 10}
                  on={(n) => setQty(Math.max(1, n))}
                />
                <button type="button" className="btn min-w-48 flex-1" onClick={() => add(p.id, qty)}>
                  {t('أضيفي إلى السلة', 'Add to cart')}
                </button>
              </div>
            )}

            {p.status === 'unavailable' && <AddButton p={p} />}

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                className="btn line"
                onClick={() =>
                  openWa({
                    title: { ar: 'حجز عبر واتساب', en: 'Reserve on WhatsApp' },
                    note: {
                      ar: 'لا يعد الحجز مؤكدًا حتى ترد الصيدلية.',
                      en: 'Your reservation isn’t confirmed until the pharmacy replies.',
                    },
                    text: reserveText(t, tx(p.name), qty, url),
                  })
                }
              >
                <Icon n="chat" s={18} />
                {t('احجزي عبر واتساب', 'Reserve via WhatsApp')}
              </button>
              <button
                type="button"
                className="btn line"
                aria-pressed={on}
                onClick={() => toggleWish(p.id)}
              >
                <Icon n="heart" s={18} fill={on} />
                {on ? t('في المفضلة', 'In your wishlist') : t('أضيفي إلى المفضلة', 'Add to wishlist')}
              </button>
            </div>

            <button
              type="button"
              className="txt min-h-11 justify-self-start"
              onClick={() =>
                openWa({
                  title: { ar: 'اسألي عن هذا المنتج', en: 'Ask about this product' },
                  text: askText(t, tx(p.name), url),
                })
              }
            >
              {t('اسألي عن هذا المنتج', 'Ask about this product')}
            </button>
          </div>

          <div className="mt-6 border-t border-sand">
            <Block h={t('الفوائد', 'Benefits')} open>
              <Lines v={tx(p.benefits)} />
            </Block>

            <Block h={t('المكونات الرئيسية', 'Main ingredients')} open>
              <p>
                {p.ingredients
                  .map((i) => tx(byId(db.ingredients, i)?.name))
                  .filter(Boolean)
                  .join(t('، ', ', '))}
              </p>
              <p className="mt-2 text-sm text-soft">
                {t(
                  'راجعي القائمة الكاملة على العبوة، خصوصًا إذا كانت لديك حساسية.',
                  'Check the full list on the pack, especially if you have allergies.'
                )}
              </p>
            </Block>

            {p.skins.length > 0 && (
              <Block h={t('أنواع البشرة المناسبة', 'Suitable skin types')} open>
                <div className="flex flex-wrap gap-2">
                  {p.skins.map((s) => (
                    <span key={s} className="rounded-full bg-mist px-4 py-1.5">
                      {tx(SKIN[s])}
                    </span>
                  ))}
                </div>
              </Block>
            )}

            <Block h={t('طريقة الاستخدام', 'How to use')}>
              <ol className="grid list-decimal gap-1.5 ps-5">
                {tx(p.howto)
                  .split('\n')
                  .map((x) => (
                    <li key={x}>{x}</li>
                  ))}
              </ol>
            </Block>

            <Block h={t('تحذيرات واحتياطات', 'Warnings and precautions')}>
              <Lines v={tx(p.warnings)} />
            </Block>

            <Block h={t('أسئلة شائعة', 'Frequently asked questions')}>
              <dl className="grid gap-4">
                {faqs.map(([q, a]) => (
                  <div key={q}>
                    <dt className="font-medium">{q}</dt>
                    <dd className="mt-1 text-soft">{a}</dd>
                  </div>
                ))}
              </dl>
            </Block>
          </div>
        </div>
      </div>

      <section className="mt-16">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2>{t('آراء العملاء', 'Customer reviews')}</h2>
          {!write && (
            <button type="button" className="btn line small" onClick={() => setWrite(true)}>
              {t('اكتبي رأيك', 'Write a review')}
            </button>
          )}
        </div>

        {write && (
          <form
            noValidate
            className="panel mb-6 grid max-w-2xl gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (f.v.text.trim().length < 10)
                return f.setErr({ text: t('اكتبي 10 أحرف على الأقل', 'Write at least 10 characters') });
              if (
                await submit('reviews', {
                  id: uid(),
                  product: p.id,
                  name: f.v.name.trim() || t('عميلة', 'Customer'),
                  stars,
                  text: f.v.text.trim(),
                  created: new Date().toISOString(),
                  approved: false,
                })
              ) {
                setWrite(false);
                f.set({ name: '', text: '' });
                say(t('شكرًا. سيظهر رأيك بعد مراجعته', 'Thanks. Your review appears once approved'));
              }
            }}
          >
            <div role="radiogroup" aria-label={t('التقييم', 'Rating')} className="flex">
              {[1, 2, 3, 4, 5].map((i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={stars === i}
                  aria-label={t(`${i} من 5`, `${i} out of 5`)}
                  className="icon !text-bronze"
                  onClick={() => setStars(i)}
                >
                  <Icon n="star" s={28} fill={i <= stars} />
                </button>
              ))}
            </div>
            <Field label={t('الاسم (اختياري)', 'Name (optional)')}>
              <input id="r-name" {...f.bind('name')} />
            </Field>
            <Field label={t('رأيك', 'Your review')} error={f.err.text}>
              <textarea id="r-text" {...f.bind('text')} />
            </Field>
            <button className="btn justify-self-start">{t('إرسال الرأي', 'Send review')}</button>
          </form>
        )}

        {reviews.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <figure key={r.id} className="panel">
                <Stars v={r.stars} />
                <blockquote className="mt-2">{r.text}</blockquote>
                <figcaption className="mt-3 text-sm text-soft">{r.name}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          !write && (
            <p className="text-soft">
              {t('لا توجد آراء بعد. كوني أول من يكتب.', 'No reviews yet. Be the first to write one.')}
            </p>
          )
        )}
      </section>

      <section className="mt-16">
        <h2 className="mb-7">{t('منتجات ذات صلة', 'Related products')}</h2>
        <Grid items={related} />
        <DemoNote />
      </section>
    </div>
  );
}