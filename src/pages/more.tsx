import React, { useEffect, useState } from 'react';
import type { Account, Bundle, Order, OrderStatus, T } from '../types';
import * as api from '../lib/backend';
import { asset, byId, useStore } from '../lib/store';
import { areaOf, areasOf, bundleOf, money, settings } from '../lib/catalog';
import { orderText, rxText } from '../lib/messages';
import {
  Crumbs,
  DemoNote,
  Empty,
  Field,
  Grid,
  Head,
  Icon,
  Link,
  phoneOk,
  Pic,
  Price,
  ProductCard,
  Qty,
  StatusTag,
  uid,
  useForm,
} from '../ui';
import { Missing } from './catalog';

/* ---------- Status & Topic Maps ---------- */

export const ORDER: Record<OrderStatus, T> = {
  new: { ar: 'طلب جديد', en: 'New request' },
  review: { ar: 'قيد المراجعة', en: 'Under review' },
  confirmed: { ar: 'مؤكد', en: 'Confirmed' },
  preparing: { ar: 'قيد التجهيز', en: 'Preparing' },
  completed: { ar: 'مكتمل', en: 'Completed' },
  cancelled: { ar: 'ملغي', en: 'Cancelled' },
};

export const TOPICS: Record<string, T> = {
  skincare: { ar: 'منتجات العناية بالبشرة', en: 'Skincare products' },
  ingredients: { ar: 'المكونات', en: 'Ingredients' },
  compatibility: { ar: 'توافق المنتجات', en: 'Product compatibility' },
  availability: { ar: 'التوفر', en: 'Availability' },
  orders: { ar: 'الطلبات', en: 'Orders' },
  general: { ar: 'استفسار صيدلي عام', en: 'General pharmacy inquiry' },
  restock: { ar: 'إعلام بالتوفر', en: 'Back-in-stock request' },
};

/* ---------- Shared Page & Date Helpers ---------- */

const Page = ({
  children,
  crumbs,
}: {
  children: React.ReactNode;
  crumbs: [string, string?, string?][];
}) => (
  <div className="wrap pb-20 pt-6">
    <Crumbs items={crumbs} />
    {children}
  </div>
);

export const day = (s: string, l: string) =>
  new Date(s.length === 10 ? `${s}T12:00` : s).toLocaleDateString(
    l === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB',
    {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }
  );

/* ---------- Brands ---------- */

export function Brands() {
  const { t, tx, db } = useStore();
  const list = [...db.brands].sort((a, b) => a.name.localeCompare(b.name, 'en'));

  return (
    <Page crumbs={[[t('العلامات', 'Brands')]]}>
      <h1>{t('كل العلامات', 'All brands')}</h1>
      <p className="mb-8 mt-2 text-soft">
        {t(
          'مرتبة أبجديًا. الأسماء نصية وليست شعارات رسمية.',
          'In alphabetical order. Names are set in plain type, not official logos.'
        )}
      </p>
      <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((b) => {
          const n = db.products.filter((p) => p.brand === b.id).length;
          return (
            <article key={b.id} className="flex flex-col border-t border-sand py-6">
              {b.image ? (
                <img
                  src={asset(b.image)}
                  alt=""
                  className="mb-2 h-12 w-auto self-start object-contain"
                />
              ) : null}
              <h2 dir="ltr" className="!text-3xl rtl:text-right">
                {b.name}
              </h2>
              <p className="mb-4 mt-2 text-soft">{tx(b.intro)}</p>
              <div className="mt-auto flex items-center justify-between gap-3">
                <span className="text-soft">
                  {t(`${n} منتجات`, `${n} ${n === 1 ? 'product' : 'products'}`)}
                </span>
                <Link
                  to="brand"
                  slug={b.id}
                  className="btn line small"
                  aria-label={t(`عرض منتجات ${b.name}`, `View ${b.name} products`)}
                >
                  {t('عرض المنتجات', 'View products')}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </Page>
  );
}

/* ---------- Offers & Bundles ---------- */

function BundleCard({ b }: { b: Bundle }) {
  const { t, tx, db, add } = useStore();
  const c = bundleOf(db, b);

  return (
    <article className="grid overflow-hidden rounded-3xl bg-white sm:grid-cols-[2fr_3fr]">
      <Pic src={b.image} className="h-full max-h-64 sm:max-h-none" />
      <div className="flex flex-col gap-3 p-5 sm:p-7">
        <h3 className="!text-2xl">{tx(b.title)}</h3>
        <p className="text-soft">{tx(b.text)}</p>
        <ul className="lines">
          {c.items.map((p) => (
            <li key={p.id}>
              <Link to="product" slug={p.id} className="hover:underline">
                {tx(p.name)}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto grid gap-2 pt-2">
          <Price big now={c.now} was={c.was} pct={c.pct} />
          <StatusTag s={c.status} />
          <button
            type="button"
            className="btn mt-2"
            disabled={c.status === 'unavailable'}
            onClick={() => add(b.id, 1, 'b')}
          >
            {c.status === 'unavailable'
              ? t('غير متاحة حاليًا', 'Currently unavailable')
              : t('أضيفي المجموعة إلى السلة', 'Add bundle to cart')}
          </button>
        </div>
      </div>
    </article>
  );
}

export function Offers() {
  const { t, tx, db } = useStore();

  return (
    <Page crumbs={[[t('العروض', 'Offers')]]}>
      <h1>{t('العروض والمجموعات', 'Offers and bundles')}</h1>
      <p className="mb-9 mt-2 text-lg text-soft">
        {t(
          'تُحسب نسبة الخصم من أسعار المنتجات الحالية.',
          'Discounts are worked out from current product prices.'
        )}
      </p>
      <h2 className="mb-6">{t('المجموعات', 'Bundles')}</h2>
      <div className="grid gap-5 lg:grid-cols-2">
        {db.bundles.filter((b) => b.active).map((b) => (
          <BundleCard key={b.id} b={b} />
        ))}
      </div>
      {db.offers
        .filter((o) => o.active)
        .map((o) => (
          <section key={o.id} className="mt-16">
            <Head
              title={t(`${o.title.ar}: خصم ${o.percent}%`, `${o.title.en}: ${o.percent}% off`)}
              sub={tx(o.text)}
            />
            <Grid items={o.products.map((x) => byId(db.products, x)!).filter(Boolean)} />
          </section>
        ))}
      <DemoNote />
    </Page>
  );
}

/* ---------- Cart & Checkout ---------- */

function AreaPick({ id, error }: { id: string; error?: string }) {
  const { t, tx, db, area, setArea } = useStore();

  return (
    <div>
      <Field label={t('منطقة التوصيل', 'Delivery area')} error={error}>
        <input
          id={id}
          type="text"
          dir="auto"
          maxLength={80}
          autoComplete="off"
          list={`${id}-list`}
          placeholder={t('اكتبي المحافظة والمنطقة، مثل: القاهرة، مدينة نصر', 'Type your city and area, such as Cairo, Nasr City')}
          value={area}
          onChange={(e) => setArea(e.target.value)}
        />
      </Field>
      <datalist id={`${id}-list`}>
        {areasOf(settings(db)).map((a) => (
          <option key={a.name.en} value={tx(a.name)} />
        ))}
      </datalist>
    </div>
  );
}

function Summary({ children }: { children?: React.ReactNode }) {
  const { t, lang, sum, db } = useStore();
  const s = settings(db);
  const Row = ({ a, b, big }: { a: string; b: React.ReactNode; big?: boolean }) => (
    <div
      className={`flex justify-between gap-4 ${
        big ? 'border-t border-sand pt-4 text-xl font-semibold text-olive' : ''
      }`}
    >
      <dt>{a}</dt>
      <dd>
        <bdi>{b}</bdi>
      </dd>
    </div>
  );
  const left = s.free_over - (sum.subtotal - sum.discount);

  return (
    <div className="grid gap-4">
      <dl className="grid gap-3">
        <Row a={t('المجموع الفرعي', 'Subtotal')} b={money(sum.subtotal, lang)} />
        {sum.discount > 0 && (
          <Row
            a={t(`خصم ${sum.code}`, `Discount ${sum.code}`)}
            b={`-${money(sum.discount, lang)}`}
          />
        )}
        <Row
          a={t('التوصيل', 'Delivery')}
          b={
            !sum.areaChosen && areasOf(s).length > 0
              ? t('اكتبي المنطقة', 'Enter your area')
              : sum.delivery
                ? money(sum.delivery, lang)
                : sum.feeKnown
                  ? t('مجاني', 'Free')
                  : t('تحدده الصيدلية', 'Set by the pharmacy')
          }
        />
        <Row
          big
          a={
            !sum.feeKnown && (sum.areaChosen || !areasOf(s).length)
              ? t('الإجمالي بدون التوصيل', 'Total before delivery')
              : t('الإجمالي', 'Total')
          }
          b={money(sum.total, lang)} />
      </dl>
      {s.free_over > 0 && left > 0 && (
        <p className="text-sm text-soft">
          {t(
            `أضيفي ${money(left, 'ar')} للحصول على توصيل مجاني.`,
            `Add ${money(left, 'en')} more for free delivery.`
          )}
        </p>
      )}
      {children}
    </div>
  );
}

export function Cart() {
  const { t, tx, lang, sum, setQty, code, setCode, db, say } = useStore();
  const [c, setC] = useState(code);
  const [err, setErr] = useState('');

  if (!sum.lines.length) {
    return (
      <Page crumbs={[[t('السلة', 'Cart')]]}>
        <Empty
          top
          title={t('سلتك فارغة', 'Your cart is empty')}
          text={t(
            'ابدئي من الأكثر مبيعًا أو دعي مكتشف البشرة يقترح عليك.',
            'Start with the best sellers, or let the skin finder suggest something.'
          )}
        >
          <Link to="shop" className="btn">
            {t('كل المنتجات', 'Shop all')}
          </Link>
          <Link to="finder" className="btn line">
            {t('مكتشف البشرة', 'Skin finder')}
          </Link>
        </Empty>
      </Page>
    );
  }

  const bad = sum.lines.some((l) => !l.ok);

  return (
    <Page crumbs={[[t('السلة', 'Cart')]]}>
      <h1 className="mb-7">{t('السلة', 'Your cart')}</h1>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <ul className="grid gap-3">
          {sum.lines.map((l) => (
            <li
              key={l.line.kind + l.line.id}
              className="panel grid grid-cols-[84px_minmax(0,1fr)] gap-4 !p-4 sm:grid-cols-[110px_minmax(0,1fr)]"
            >
              <Pic src={l.image} className="aspect-[4/5] rounded-xl" />
              <div className="grid content-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      to={l.page}
                      slug={l.page === 'product' ? l.line.id : ''}
                      className="font-medium leading-snug hover:underline"
                    >
                      {tx(l.title)}
                    </Link>
                    <div className="mt-1">
                      <StatusTag s={l.status} />
                    </div>
                    {l.review && (
                      <p className="text-sm text-bronze">
                        {t(
                          'يراجعه الصيدلي قبل التأكيد',
                          'Reviewed by a pharmacist before confirmation'
                        )}
                      </p>
                    )}
                    {!l.ok && (
                      <p className="text-sm text-alert">
                        {t('لن يُضاف إلى الطلب', 'Won’t be included in the order')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="icon -me-2 -mt-2"
                    aria-label={t(`إزالة ${l.title.ar}`, `Remove ${l.title.en}`)}
                    onClick={() => setQty(l.line, 0)}
                  >
                    <Icon n="trash" s={20} />
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {l.ok ? (
                    <Qty v={l.line.qty} max={l.max} on={(n) => setQty(l.line, n)} />
                  ) : (
                    <span />
                  )}
                  <strong className="font-semibold text-olive">
                    <bdi>{money(l.price * l.line.qty, lang)}</bdi>
                  </strong>
                </div>
              </div>
            </li>
          ))}
          <li>
            <Link to="shop" className="txt inline-block py-3">
              {t('متابعة التسوق', 'Continue shopping')}
            </Link>
          </li>
        </ul>

        <aside className="panel grid gap-5 lg:sticky lg:top-24">
          {areasOf(settings(db)).length > 0 && <AreaPick id="cart-area" />}
          <form
            className="grid gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const v = c.trim().toUpperCase();
              let ok = db.codes.some((x) => x.active && x.id.toUpperCase() === v);
              if (!ok && api.live && v) {
                try {
                  const pct = await api.checkCode(v);
                  if (pct) {
                    db.codes.push({ id: v, percent: pct, active: true });
                    ok = true;
                  }
                } catch {
                  /* shown as invalid below */
                }
              }
              if (ok) {
                setCode(v);
                setErr('');
                say(t('طُبق الكود', 'Code applied'));
              } else {
                setCode('');
                setErr(t('هذا الكود غير صالح', 'This code isn’t valid'));
              }
            }}
          >
            <span className="font-medium">{t('كود الخصم', 'Discount code')}</span>
            <div className="flex gap-2">
              <input
                id="code"
                className="field min-w-0"
                dir="ltr"
                autoCapitalize="characters"
                aria-label={t('كود الخصم', 'Discount code')}
                aria-invalid={!!err || undefined}
                value={c}
                onChange={(e) => {
                  setC(e.target.value);
                  setErr('');
                }}
              />
              <button className="btn line flex-none">{t('تطبيق', 'Apply')}</button>
            </div>
            {err ? (
              <p role="alert" className="text-sm text-alert">
                {err}
              </p>
            ) : (
              settings(db).demo && (
                <p className="text-sm text-soft">{t('للتجربة: WELCOME10', 'To try it: WELCOME10')}</p>
              )
            )}
          </form>
          <Summary>
            {bad && (
              <p className="text-sm text-alert">
                {t(
                  'المنتجات غير المتاحة مستبعدة من المجموع.',
                  'Unavailable items are left out of the total.'
                )}
              </p>
            )}
            {sum.good.length ? (
              <Link to="checkout" className="btn w-full">
                {t('متابعة الطلب', 'Continue to order')}
              </Link>
            ) : (
              <button type="button" className="btn w-full" disabled>
                {t('لا توجد منتجات متاحة', 'No available items')}
              </button>
            )}
          </Summary>
        </aside>
      </div>
    </Page>
  );
}

export function Checkout() {
  const { t, tx, lang, db, sum, area, account, place, clearCart, openWa } = useStore();
  const a0 = account?.addresses[0];
  const f = useForm({
    name: account?.name ?? '',
    phone: account?.phone ?? '',
    address: a0?.text ?? '',
    notes: '',
  });
  const [areaErr, setAreaErr] = useState('');
  const [done, setDone] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (area) setAreaErr('');
  }, [area]);

  const send = (o: Order) =>
    openWa({
      title: { ar: 'أرسلي الطلب عبر واتساب', en: 'Send your order on WhatsApp' },
      note: {
        ar: 'أرسلي الرسالة ليصل طلبك إلى الصيدلية. لا يعد الطلب مؤكدًا حتى ترد عليك.',
        en: 'Send this message so the pharmacy gets your order. It isn’t confirmed until they reply.',
      },
      text: orderText(
        t,
        lang,
        o,
        (k, id, fb) =>
          tx(k === 'b' ? byId(db.bundles, id)?.title : byId(db.products, id)?.name) || fb,
        o.area,
        !!areaOf(settings(db), o.area) || (settings(db).free_over > 0 && o.subtotal - o.discount >= settings(db).free_over)
      ),
    });

  if (done) {
    return (
      <Page crumbs={[[t('الطلب', 'Order')]]}>
        <Empty
          top
          title={t(`طلبك رقم ${done.id} جاهز للإرسال`, `Request ${done.id} is ready to send`)}
          text={t(
            'لم يُؤكد الطلب بعد. أرسليه عبر واتساب وستراجعه الصيدلية وتؤكد التوفر والسعر.',
            'It isn’t confirmed yet. Send it on WhatsApp and the pharmacy will confirm availability and price.'
          )}
        >
          <button type="button" className="btn" onClick={() => send(done)}>
            <Icon n="chat" s={18} />
            {t('إرسال عبر واتساب', 'Send on WhatsApp')}
          </button>
          <Link to="shop" className="btn line">
            {t('متابعة التسوق', 'Continue shopping')}
          </Link>
        </Empty>
      </Page>
    );
  }

  if (!sum.good.length) return <Cart />;

  return (
    <Page crumbs={[[t('السلة', 'Cart'), 'cart'], [t('الطلب', 'Order')]]}>
      <h1>{t('تفاصيل الطلب', 'Order details')}</h1>
      <p className="mb-7 mt-2 text-soft">
        {t(
          'لا تحتاجين إلى حساب. تؤكد الصيدلية الطلب معك عبر واتساب.',
          'No account needed. The pharmacy confirms the order with you on WhatsApp.'
        )}
      </p>
      <form
        noValidate
        className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]"
        onSubmit={async (e) => {
          e.preventDefault();
          const er: any = {};
          if (f.v.name.trim().length < 2) er.name = t('اكتبي الاسم', 'Enter your name');
          if (!phoneOk(f.v.phone))
            er.phone = t(
              'اكتبي رقمًا صحيحًا، مثل 010 1234 5678',
              'Enter a valid number, such as 010 1234 5678'
            );
          if (f.v.address.trim().length < 8)
            er.address = t('اكتبي الشارع ورقم المبنى والشقة', 'Enter street, building and flat');
          f.setErr(er);
          const noArea = area.trim().length < 2;
          if (noArea) setAreaErr(t('اكتبي منطقة التوصيل', 'Enter your delivery area'));
          if (Object.keys(er).length || noArea) return;
          setBusy(true);
          const o = await place({
            name: f.v.name.trim(),
            phone: f.v.phone.trim(),
            address: f.v.address.trim(),
            notes: f.v.notes.trim(),
          });
          setBusy(false);
          if (o) {
            setDone(o);
            clearCart();
            send(o);
            window.scrollTo(0, 0);
          }
        }}
      >
        <div className="panel grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t('الاسم', 'Name')} error={f.err.name}>
              <input id="o-name" autoComplete="name" {...f.bind('name')} />
            </Field>
            <Field label={t('رقم الهاتف', 'Phone number')} error={f.err.phone}>
              <input id="o-phone" type="tel" dir="ltr" autoComplete="tel" {...f.bind('phone')} />
            </Field>
          </div>
          {!!account?.addresses.length && (
            <div className="flex flex-wrap gap-2">
              {account.addresses.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="chip"
                  onClick={() => f.set({ ...f.v, address: a.text })}
                >
                  {a.label}
                </button>
              ))}
            </div>
          )}
          <AreaPick id="o-area" error={areaErr} />
          <Field label={t('العنوان', 'Delivery address')} error={f.err.address}>
            <textarea id="o-address" autoComplete="street-address" {...f.bind('address')} />
          </Field>
          <Field label={t('ملاحظات (اختياري)', 'Notes (optional)')}>
            <input id="o-notes" {...f.bind('notes')} />
          </Field>
        </div>

        <aside className="panel grid gap-5 lg:sticky lg:top-24">
          <ul className="grid gap-2">
            {sum.good.map((l) => (
              <li key={l.line.kind + l.line.id} className="flex justify-between gap-3">
                <span>
                  {tx(l.title)} <bdi>× {l.line.qty}</bdi>
                </span>
                <bdi className="flex-none">{money(l.price * l.line.qty, lang)}</bdi>
              </li>
            ))}
          </ul>
          <Summary>
            <button className="btn w-full" disabled={busy}>
              <Icon n="chat" s={18} />
              {busy ? t('جارٍ التجهيز…', 'Preparing…') : t('الطلب عبر واتساب', 'Order via WhatsApp')}
            </button>
            <p className="text-sm text-soft">
              {t(
                'الدفع الإلكتروني غير مفعّل. يمكن ربطه لاحقًا مع مزود دفع.',
                'Online payment isn’t switched on. A payment provider can be connected later.'
              )}
            </p>
          </Summary>
        </aside>
      </form>
    </Page>
  );
}

/* ---------- Wishlist & Account ---------- */

export function Wishlist() {
  const { t, wish, db, account } = useStore();
  const items = wish.map((x) => byId(db.products, x)!).filter(Boolean);

  return (
    <Page crumbs={[[t('المفضلة', 'Wishlist')]]}>
      <h1>{t('المفضلة', 'Your wishlist')}</h1>
      <p className="mb-7 mt-2 text-soft">
        {account && api.live
          ? t('محفوظة في حسابك.', 'Saved to your account.')
          : t('محفوظة على هذا الجهاز.', 'Saved on this device.')}
      </p>
      {items.length ? (
        <Grid items={items} />
      ) : (
        <Empty
          title={t('لا توجد منتجات محفوظة', 'Nothing saved yet')}
          text={t(
            'اضغطي على القلب في أي منتج لحفظه هنا.',
            'Tap the heart on any product to keep it here.'
          )}
        >
          <Link to="shop" className="btn">
            {t('كل المنتجات', 'Shop all')}
          </Link>
        </Empty>
      )}
    </Page>
  );
}

export function SignIn({ admin }: { admin?: boolean }) {
  const { t, setAccount, say, setAdminOpen } = useStore();
  const [up, setUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const f = useForm({ name: '', email: '', phone: '', password: '' });

  if (admin && !api.live) {
    return (
      <div className="panel mx-auto grid max-w-lg gap-4">
        <h1 className="!text-3xl">{t('لوحة الإدارة', 'Store admin')}</h1>
        <p>
          {t(
            'هذه نسخة تجريبية، لذلك تفتح اللوحة بلا كلمة مرور. تُحفظ تعديلاتك في هذا المتصفح فقط.',
            'This is a demo, so the dashboard opens without a password. Your changes are saved in this browser only.'
          )}
        </p>
        <p className="text-soft">
          {t(
            'عند ربط Firebase، يتطلب الدخول حسابًا بصلاحية مدير، وتتحقق قاعدة البيانات من الصلاحية في كل عملية.',
            'Once Firebase is connected, this needs an account with the admin role, and the database checks that role on every request.'
          )}
        </p>
        <button type="button" className="btn" onClick={() => setAdminOpen(true)}>
          {t('فتح اللوحة التجريبية', 'Open demo dashboard')}
        </button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="panel mx-auto grid max-w-lg gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const er: any = {};
        if (!/^\S+@\S+\.\S+$/.test(f.v.email))
          er.email = t('اكتبي بريدًا صحيحًا', 'Enter a valid email address');
        if (up && f.v.name.trim().length < 2) er.name = t('اكتبي الاسم', 'Enter your name');
        if (up && f.v.phone && !phoneOk(f.v.phone))
          er.phone = t('اكتبي رقمًا صحيحًا', 'Enter a valid number');
        if (api.live && f.v.password.length < 8)
          er.password = t('8 أحرف على الأقل', 'At least 8 characters');
        f.setErr(er);
        if (Object.keys(er).length) return;
        if (!api.live) {
          setAccount({
            id: 'demo',
            name: f.v.name.trim() || f.v.email.split('@')[0],
            email: f.v.email,
            phone: f.v.phone,
            addresses: [],
            admin: false,
          });
          say(t('أهلًا بك', 'Welcome'));
          return;
        }
        setBusy(true);
        try {
          const a = up
            ? await api.signUp(f.v.email, f.v.password, f.v.name.trim(), f.v.phone)
            : await api.signIn(f.v.email, f.v.password);
          if (a) {
            setAccount(a);
            say(t('أهلًا بك', 'Welcome'));
          } else {
            say(
              t(
                'أكدي بريدك من الرسالة التي وصلتك ثم سجلي الدخول',
                'Confirm your email from the message we sent, then sign in'
              )
            );
          }
        } catch (x: any) {
          f.setErr({ email: x.message });
        }
        setBusy(false);
      }}
    >
      <h1 className="!text-3xl">
        {admin
          ? t('دخول الإدارة', 'Admin sign in')
          : up
            ? t('إنشاء حساب', 'Create an account')
            : t('تسجيل الدخول', 'Sign in')}
      </h1>
      <p className="text-soft">
        {api.live
          ? t('الحساب اختياري. يمكنك الطلب بدونه.', 'An account is optional. You can order without one.')
          : t(
              'حساب تجريبي على هذا الجهاز: لا نطلب كلمة مرور ولا نرسل بياناتك.',
              'A demo account on this device: no password needed, and nothing is sent.'
            )}
      </p>
      {up && (
        <Field label={t('الاسم', 'Name')} error={f.err.name}>
          <input id="s-name" autoComplete="name" {...f.bind('name')} />
        </Field>
      )}
      <Field label={t('البريد الإلكتروني', 'Email')} error={f.err.email}>
        <input id="s-email" type="email" dir="ltr" autoComplete="email" {...f.bind('email')} />
      </Field>
      {up && (
        <Field label={t('الهاتف (اختياري)', 'Phone (optional)')} error={f.err.phone}>
          <input id="s-phone" type="tel" dir="ltr" autoComplete="tel" {...f.bind('phone')} />
        </Field>
      )}
      {api.live && (
        <Field label={t('كلمة المرور', 'Password')} error={f.err.password}>
          <input
            id="s-pass"
            type="password"
            dir="ltr"
            autoComplete={up ? 'new-password' : 'current-password'}
            {...f.bind('password')}
          />
        </Field>
      )}
      <button className="btn" disabled={busy}>
        {up ? t('إنشاء حساب', 'Create account') : t('تسجيل الدخول', 'Sign in')}
      </button>
      {!admin && (
        <button type="button" className="txt min-h-11" onClick={() => setUp(!up)}>
          {up
            ? t('لديك حساب؟ سجلي الدخول', 'Have an account? Sign in')
            : t('ليس لديك حساب؟ أنشئي واحدًا', 'New here? Create an account')}
        </button>
      )}
    </form>
  );
}

export function AccountPage() {
  const { account, t } = useStore();
  return (
    <Page crumbs={[[t('حسابي', 'My account')]]}>
      {account ? (
        <Mine a={account} key={account.id} />
      ) : (
        <>
          <SignIn />
          <SavedList />
        </>
      )}
    </Page>
  );
}

function SavedList() {
  const { t, tx, db, lang, saved, dropRoutine, add, say } = useStore();
  if (!saved.length) return null;

  return (
    <section className="mt-12">
      <h2 className="mb-5">{t('الروتينات المحفوظة', 'Saved routines')}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {saved.map((r) => {
          const ps = r.products.map((x) => byId(db.products, x)!).filter(Boolean);
          return (
            <article key={r.id} className="panel">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3>{r.name}</h3>
                  <p className="text-sm text-soft">{day(r.created, lang)}</p>
                </div>
                <button
                  type="button"
                  className="icon -me-2 -mt-2"
                  aria-label={t('حذف الروتين', 'Delete routine')}
                  onClick={() => dropRoutine(r.id)}
                >
                  <Icon n="trash" s={20} />
                </button>
              </div>
              <ul className="lines my-4">
                {ps.map((p) => (
                  <li key={p.id}>
                    <Link to="product" slug={p.id} className="hover:underline">
                      {tx(p.name)}
                    </Link>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="btn line small"
                onClick={() => {
                  ps.filter((p) => p.status !== 'unavailable').forEach((p) =>
                    add(p.id, 1, 'p', true)
                  );
                  say(t('أضيف الروتين إلى السلة', 'Routine added to cart'));
                }}
              >
                {t('أضيفي الكل للسلة', 'Add all to cart')}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Mine({ a }: { a: Account }) {
  const { t, tx, db, lang, setAccount, say, wish } = useStore();
  const f = useForm({ name: a.name, phone: a.phone });
  const ad = useForm({ label: '', area: areasOf(settings(db))[0]?.name.en ?? '', text: '' });
  const orders = db.orders.filter((o) => o.customer === a.id);

  const put = async (n: Account, m: string) => {
    try {
      if (api.live) await api.saveProfile(n);
      setAccount(n);
      say(m);
    } catch (e: any) {
      say(e.message);
    }
  };

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1>{t(`أهلًا، ${a.name || a.email}`, `Hello, ${a.name || a.email}`)}</h1>
          <p className="mt-1 text-soft" dir="ltr">
            {a.email}
          </p>
        </div>
        <button
          type="button"
          className="btn line"
          onClick={async () => {
            if (api.live) await api.signOut().catch(() => {});
            setAccount(null);
          }}
        >
          {t('تسجيل الخروج', 'Sign out')}
        </button>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <form
          noValidate
          className="panel grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (f.v.phone && !phoneOk(f.v.phone))
              return f.setErr({ phone: t('اكتبي رقمًا صحيحًا', 'Enter a valid number') });
            put({ ...a, ...f.v }, t('حُفظت البيانات', 'Details saved'));
          }}
        >
          <h2 className="!text-2xl">{t('بياناتي', 'Profile')}</h2>
          <Field label={t('الاسم', 'Name')}>
            <input id="p-name" {...f.bind('name')} />
          </Field>
          <Field label={t('الهاتف', 'Phone')} error={f.err.phone}>
            <input id="p-phone" type="tel" dir="ltr" {...f.bind('phone')} />
          </Field>
          <button className="btn justify-self-start">{t('حفظ البيانات', 'Save details')}</button>
        </form>

        <div className="panel grid gap-4">
          <h2 className="!text-2xl">{t('العناوين المحفوظة', 'Saved addresses')}</h2>
          {a.addresses.map((x) => (
            <div
              key={x.id}
              className="flex items-start justify-between gap-3 border-b border-beige pb-3"
            >
              <p>
                <strong className="font-medium">{x.label}</strong>
                <br />
                {tx(areasOf(settings(db)).find((r) => r.name.en === x.area)?.name) || x.area}
                {t('، ', ', ')}
                {x.text}
              </p>
              <button
                type="button"
                className="icon -mt-2"
                aria-label={t('حذف العنوان', 'Delete address')}
                onClick={() =>
                  put(
                    { ...a, addresses: a.addresses.filter((y) => y.id !== x.id) },
                    t('حُذف العنوان', 'Address deleted')
                  )
                }
              >
                <Icon n="trash" s={20} />
              </button>
            </div>
          ))}

          <form
            noValidate
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (ad.v.text.trim().length < 8)
                return ad.setErr({ text: t('اكتبي العنوان كاملًا', 'Enter the full address') });
              put(
                {
                  ...a,
                  addresses: [
                    ...a.addresses,
                    {
                      id: uid(),
                      label: ad.v.label.trim() || t('المنزل', 'Home'),
                      area: ad.v.area,
                      text: ad.v.text.trim(),
                    },
                  ],
                },
                t('حُفظ العنوان', 'Address saved')
              );
              ad.set({ ...ad.v, label: '', text: '' });
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('الاسم المختصر', 'Label')}>
                <input id="ad-label" placeholder={t('المنزل', 'Home')} {...ad.bind('label')} />
              </Field>
              <Field label={t('المنطقة', 'Area')}>
                <select id="ad-area" {...ad.bind('area')}>
                  {areasOf(settings(db)).map((x) => (
                    <option key={x.name.en} value={x.name.en}>
                      {tx(x.name)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label={t('العنوان', 'Address')} error={ad.err.text}>
              <input id="ad-text" {...ad.bind('text')} />
            </Field>
            <button className="btn line justify-self-start">
              {t('إضافة العنوان', 'Add address')}
            </button>
          </form>
        </div>
      </div>

      <section className="mt-12">
        <h2 className="mb-5">{t('سجل الطلبات', 'Order history')}</h2>
        {orders.length ? (
          <div className="grid gap-3">
            {orders.map((o) => (
              <details key={o.id} className="panel !py-4">
                <summary className="flex min-h-11 list-none flex-wrap items-center justify-between gap-3">
                  <strong className="font-medium">{o.id}</strong>
                  <span className="text-soft">{day(o.created, lang)}</span>
                  <span>{tx(ORDER[o.status])}</span>
                  <bdi>{money(o.total, lang)}</bdi>
                </summary>
                <ul className="lines pt-3">
                  {o.lines.map((l) => (
                    <li key={l.id}>
                      {tx(
                        l.kind === 'b'
                          ? byId(db.bundles, l.id)?.title
                          : byId(db.products, l.id)?.name
                      ) || l.name}{' '}
                      × {l.qty}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        ) : (
          <p className="text-soft">{t('لا توجد طلبات بعد.', 'No orders yet.')}</p>
        )}
      </section>

      <SavedList />

      <section className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-beige p-6">
        <p>{t(`لديك ${wish.length} منتجات في المفضلة`, `${wish.length} products in your wishlist`)}</p>
        <Link to="wishlist" className="btn line small">
          {t('عرض المفضلة', 'View wishlist')}
        </Link>
      </section>
    </>
  );
}

/* ---------- Prescription & Pharmacist Ask ---------- */

export function Rx() {
  const { t, openWa, submit } = useStore();
  const f = useForm({ name: '', phone: '', notes: '' });
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [fe, setFe] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  return (
    <Page crumbs={[[t('الروشتة', 'Prescription')]]}>
      <div className="mx-auto max-w-3xl">
        <h1>{t('أرسلي روشتتك', 'Send your prescription')}</h1>
        <p className="mb-7 mt-3 text-lg text-soft">
          {t(
            'أرفقي الروشتة وتواصلي مع الصيدلية لمعرفة توفر الأدوية.',
            'Upload your prescription and contact our pharmacy to check medicine availability.'
          )}
        </p>
        <form
          noValidate
          className="panel grid gap-5"
          onSubmit={async (e) => {
            e.preventDefault();
            const er: any = {};
            if (f.v.name.trim().length < 2)
              er.name = t('اكتبي اسم المريض', 'Enter the patient’s name');
            if (!phoneOk(f.v.phone))
              er.phone = t(
                'اكتبي رقمًا صحيحًا، مثل 010 1234 5678',
                'Enter a valid number, such as 010 1234 5678'
              );
            f.setErr(er);
            if (!file) setFe(t('اختاري صورة الروشتة', 'Choose the prescription image'));
            if (Object.keys(er).length || !file) return;
            const ok = await submit('prescriptions', {
              id: uid(),
              name: f.v.name.trim(),
              phone: f.v.phone.trim(),
              notes: f.v.notes.trim(),
              created: new Date().toISOString(),
              done: false,
            });
            if (!ok) return;
            setSent(true);
            openWa({
              file,
              title: { ar: 'أرسلي الروشتة عبر واتساب', en: 'Send it on WhatsApp' },
              note: {
                ar: 'افتحي واتساب بهذه الرسالة، ثم أرفقي صورة الروشتة من زر المشبك. لا يمكن للموقع إرفاقها تلقائيًا من الرابط.',
                en: 'Open WhatsApp with this message, then attach the prescription photo with the paperclip. A web link can’t attach it for you.',
              },
              text: rxText(t, f.v.name.trim(), f.v.phone.trim(), f.v.notes.trim()),
            });
          }}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t('اسم المريض', 'Patient name')} error={f.err.name}>
              <input id="x-name" autoComplete="name" {...f.bind('name')} />
            </Field>
            <Field label={t('رقم الهاتف', 'Phone number')} error={f.err.phone}>
              <input id="x-phone" type="tel" dir="ltr" autoComplete="tel" {...f.bind('phone')} />
            </Field>
          </div>
          <Field label={t('ملاحظات (اختياري)', 'Notes (optional)')}>
            <textarea id="x-notes" {...f.bind('notes')} />
          </Field>
          <div>
            <span className="mb-1.5 block font-medium">
              {t('صورة الروشتة', 'Prescription image')}
            </span>
            <label
              className={`grid min-h-40 cursor-pointer place-items-center rounded-2xl border-2 border-dashed p-4 text-center focus-within:outline-2 focus-within:outline-olive ${
                fe ? 'border-alert' : 'border-sage'
              }`}
            >
              {url ? (
                <img
                  src={url}
                  alt={t('معاينة الروشتة', 'Prescription preview')}
                  className="max-h-72 rounded-xl"
                />
              ) : (
                <span className="grid justify-items-center gap-2 text-olive">
                  <Icon n="upload" s={28} />
                  {t('اختاري صورة أو التقطيها', 'Choose or take a photo')}
                </span>
              )}
              <input
                id="x-file"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const x = e.target.files?.[0];
                  if (!x) return;
                  if (!x.type.startsWith('image/'))
                    return setFe(t('الملف ليس صورة', 'That file isn’t an image'));
                  if (x.size > 12e6)
                    return setFe(t('الصورة أكبر من 12 ميجابايت', 'The image is over 12 MB'));
                  setFe('');
                  setFile(x);
                }}
              />
            </label>
            {fe && (
              <p role="alert" className="mt-1 text-sm text-alert">
                {fe}
              </p>
            )}
            {file && (
              <button type="button" className="txt min-h-11" onClick={() => setFile(null)}>
                {t('إزالة الصورة', 'Remove image')}
              </button>
            )}
          </div>
          <button className="btn">
            <Icon n="chat" s={18} />
            {t('إرسال عبر واتساب', 'Send via WhatsApp')}
          </button>
          {sent && (
            <p className="rounded-2xl bg-mist p-4">
              {t(
                'لا تنسي إرفاق صورة الروشتة في محادثة واتساب.',
                'Remember to attach the prescription photo in the WhatsApp chat.'
              )}
            </p>
          )}
        </form>
        <ul className="lines mt-6 text-soft">
          <li>
            {t(
              'تبقى الصورة على جهازك ولا تُرفع إلى الموقع. ترسلينها أنتِ عبر واتساب.',
              'The image stays on your device and is never uploaded to this site. You send it yourself on WhatsApp.'
            )}
          </li>
          <li>
            {t(
              'يراجع الروشتة ويؤكد الأدوية فريق صيدلي مؤهل. لا يقرأ الموقع الروشتة آليًا.',
              'Qualified pharmacy staff review the prescription and confirm medicines. The site never reads it automatically.'
            )}
          </li>
          <li>
            {t(
              'في الحالات الطارئة اتصلي بالإسعاف على 123.',
              'In an emergency in Egypt, call an ambulance on 123.'
            )}
          </li>
        </ul>
      </div>
    </Page>
  );
}

function AskForm({ start = 'skincare' }: { start?: string }) {
  const { t, tx, openWa, submit } = useStore();
  const [topic, setTopic] = useState(start);
  const f = useForm({ name: '', phone: '', text: '' });

  return (
    <form
      noValidate
      className="panel grid gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const er: any = {};
        if (f.v.text.trim().length < 5) er.text = t('اكتبي سؤالك', 'Write your question');
        if (f.v.phone && !phoneOk(f.v.phone))
          er.phone = t('اكتبي رقمًا صحيحًا', 'Enter a valid number');
        f.setErr(er);
        if (Object.keys(er).length) return;
        await submit('messages', {
          id: uid(),
          topic,
          name: f.v.name.trim(),
          phone: f.v.phone.trim(),
          text: f.v.text.trim(),
          product: '',
          created: new Date().toISOString(),
          done: false,
        });
        openWa({
          title: { ar: 'اسألي الصيدلي', en: 'Ask the pharmacist' },
          text: t(
            `مرحبًا، لدي سؤال عن ${TOPICS[topic].ar}:\n${f.v.text.trim()}${
              f.v.name ? `\n\nالاسم: ${f.v.name}` : ''
            }`,
            `Hello, I have a question about ${TOPICS[topic].en.toLowerCase()}:\n${f.v.text.trim()}${
              f.v.name ? `\n\nName: ${f.v.name}` : ''
            }`
          ),
        });
      }}
    >
      <div role="radiogroup" aria-label={t('موضوع السؤال', 'Topic')} className="flex flex-wrap gap-2">
        {Object.entries(TOPICS)
          .filter(([k]) => k !== 'restock')
          .map(([k, v]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={topic === k}
              className="chip"
              onClick={() => setTopic(k)}
            >
              {tx(v)}
            </button>
          ))}
      </div>
      <Field label={t('سؤالك', 'Your question')} error={f.err.text}>
        <textarea id="k-text" {...f.bind('text')} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('الاسم (اختياري)', 'Name (optional)')}>
          <input id="k-name" autoComplete="name" {...f.bind('name')} />
        </Field>
        <Field label={t('الهاتف (اختياري)', 'Phone (optional)')} error={f.err.phone}>
          <input id="k-phone" type="tel" dir="ltr" autoComplete="tel" {...f.bind('phone')} />
        </Field>
      </div>
      <button className="btn justify-self-start">
        <Icon n="chat" s={18} />
        {t('إرسال عبر واتساب', 'Send via WhatsApp')}
      </button>
    </form>
  );
}

export function Ask() {
  const { t } = useStore();
  return (
    <Page crumbs={[[t('اسألي الصيدلي', 'Ask the pharmacist')]]}>
      <div className="mx-auto max-w-3xl">
        <h1>{t('اسألي الصيدلي', 'Ask the pharmacist')}</h1>
        <p className="mb-7 mt-3 text-lg text-soft">
          {t(
            'عن منتج أو مكوّن أو طلب. يصل الرد عبر واتساب خلال ساعات العمل.',
            'About a product, an ingredient or an order. Replies come on WhatsApp during opening hours.'
          )}
        </p>
        <AskForm />
      </div>
    </Page>
  );
}

/* ---------- Contact & Delivery ---------- */

export function Contact({ delivery }: { delivery?: boolean }) {
  const { t, tx, db, lang } = useStore();
  const s = settings(db);

  if (!delivery) {
    return (
      <Page crumbs={[[t('تواصل معنا', 'Contact')]]}>
        <div className="mx-auto max-w-3xl">
          <h1 className="mb-7">{t('تواصل معنا', 'Contact us')}</h1>
          <AskForm start="general" />
        </div>
      </Page>
    );
  }

  return (
    <Page crumbs={[[t('معلومات التوصيل', 'Delivery information')]]}>
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-7">{t('التوصيل', 'Delivery')}</h1>
        {areasOf(s).length > 0 ? (
          <>
            <h2 className="mb-4 !text-2xl">{t('مناطق ورسوم التوصيل', 'Delivery areas and fees')}</h2>
            <table className="mb-3">
              <tbody>
                {areasOf(s).map((a) => (
                  <tr key={a.name.en}>
                    <td>{tx(a.name)}</td>
                    <td className="text-end">
                      <bdi>{money(a.fee, lang)}</bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="mb-4 text-lg">
            {t(
              'اكتبي منطقتك وعنوانك عند الطلب، وتحدد الصيدلية رسوم التوصيل معك عبر واتساب.',
              'Enter your area and address when you order. The pharmacy agrees the delivery fee with you on WhatsApp.'
            )}
          </p>
        )}
        {s.free_over > 0 && (
          <p className="mb-4 text-soft">
            {t(
              `التوصيل مجاني للطلبات من ${money(s.free_over, 'ar')}.`,
              `Delivery is free on orders of ${money(s.free_over, 'en')} or more.`
            )}
          </p>
        )}
        <p className="text-soft">
          {t(
            'تؤكد الصيدلية موعد التوصيل معك عبر واتساب بعد مراجعة الطلب.',
            'The pharmacy agrees a delivery time with you on WhatsApp once your order is reviewed.'
          )}
        </p>
      </div>
    </Page>
  );
}

/* ---------- Journal & Articles ---------- */

export function Journal() {
  const { t, tx, db, lang } = useStore();

  return (
    <Page crumbs={[[t('مجلة الجمال', 'Beauty journal')]]}>
      <h1 className="mb-9">{t('مجلة الجمال', 'The beauty journal')}</h1>
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {[...db.articles]
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((a, i) => (
            <Link
              key={a.id}
              to="article"
              slug={a.id}
              className={`group block ${i === 0 ? 'sm:col-span-2' : ''}`}
            >
              <Pic
                src={a.image}
                className={`rounded-2xl ${i === 0 ? 'aspect-[2/1]' : 'aspect-[3/2]'}`}
              />
              <h2 className={`mt-4 group-hover:underline ${i === 0 ? '' : '!text-xl'}`}>
                {tx(a.title)}
              </h2>
              <p className="mt-1 text-soft">{tx(a.intro)}</p>
              <p className="mt-1 text-sm text-soft">{day(a.date, lang)}</p>
            </Link>
          ))}
      </div>
    </Page>
  );
}

/** Article bodies are plain text: a line starting with "## " is a heading. Nothing is rendered as HTML. */
const Body = ({ v }: { v: string }) => (
  <div className="prose">
    {v
      .split('\n')
      .filter(Boolean)
      .map((l, i) =>
        l.startsWith('## ') ? <h2 key={i}>{l.slice(3)}</h2> : <p key={i}>{l}</p>
      )}
  </div>
);

export function ArticlePage({ id }: { id: string }) {
  const { t, tx, db, lang } = useStore();
  const a = byId(db.articles, id);
  if (!a) return <Missing />;
  const ps = a.products.map((x) => byId(db.products, x)!).filter(Boolean);

  return (
    <Page crumbs={[[t('مجلة الجمال', 'Beauty journal'), 'journal'], [tx(a.title)]]}>
      <article className="mx-auto max-w-3xl">
        <h1>{tx(a.title)}</h1>
        <p className="mt-3 text-lg text-soft">{tx(a.intro)}</p>
        <p className="mt-2 text-sm text-soft">
          {day(a.date, lang)}
          {t('، ', ', ')}
          {t(`${a.minutes} دقائق قراءة`, `${a.minutes} min read`)}
        </p>
        <Pic src={a.image} eager className="my-7 aspect-[3/2] rounded-3xl" />
        <Body v={tx(a.body)} />
        <p className="mt-8 rounded-2xl bg-mist p-5">
          {t(
            'معلومات تجميلية عامة وليست نصيحة طبية. اسألي الصيدلي أو طبيب الجلدية عن حالتك.',
            'General cosmetic information, not medical advice. Ask a pharmacist or dermatologist about your own skin.'
          )}
        </p>
      </article>
      {ps.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-6">{t('منتجات مذكورة', 'Related products')}</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3">
            {ps.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
          <DemoNote />
        </section>
      )}
    </Page>
  );
}

/* ---------- Info Pages & FAQ ---------- */

const INFO: Record<string, { h: T; b: T }> = {
about: {
    h: { ar: 'من نحن', en: 'About us' },
    b: {
      ar: 'صيدلية غازي متجر للعناية بالبشرة والجمال تديره صيدلية. نجمع بين سهولة التسوق وإمكانية سؤال صيدلي قبل الشراء.\n## كيف نختار\nنعرض المكونات والاحتياطات بوضوح، ونحدد المنتجات التي تحتاج مراجعة الصيدلي.\n## ما لا نفعله\nلا نشخص الأمراض عبر الموقع، ولا نؤكد أي طلب قبل أن يراجعه فريقنا.',
      en: 'Ghazy Pharmacy is a skincare and beauty store run by a pharmacy. You shop as you would anywhere, and you can ask a pharmacist before you buy.\n## How we choose\nWe show ingredients and precautions plainly, and mark the items that need a pharmacist’s review.\n## What we don’t do\nWe don’t diagnose conditions through the site, and no order is confirmed before our team reviews it.',
    },
  },
  returns: {
    h: { ar: 'سياسة الإرجاع', en: 'Returns policy' },
    b: {
      ar: 'نص نموذجي يحتاج مراجعة قانونية قبل الإطلاق.\n## خلال 14 يومًا\nيمكن إرجاع المنتجات المغلقة وبحالتها الأصلية خلال 14 يومًا من الاستلام.\n## ما لا يمكن إرجاعه\nالأدوية والمنتجات المفتوحة ومنتجات النظافة الشخصية، إلا إذا وصلت تالفة أو خاطئة.\n## منتج تالف أو خاطئ\nصوريه وأرسليه لنا عبر واتساب خلال 48 ساعة، ونرتب الاستبدال أو رد المبلغ.',
      en: 'Template text. Have it reviewed by a lawyer before launch.\n## Within 14 days\nSealed items in original condition can be returned within 14 days of delivery.\n## What can’t be returned\nMedicines, opened products and personal hygiene items, unless they arrived damaged or wrong.\n## Damaged or wrong item\nSend us a photo on WhatsApp within 48 hours and we’ll arrange a replacement or refund.',
    },
  },
  privacy: {
    h: { ar: 'سياسة الخصوصية', en: 'Privacy policy' },
    b: {
      ar: 'نص نموذجي يحتاج مراجعة قانونية قبل الإطلاق.\n## ما نجمعه\nالاسم والهاتف والعنوان لتنفيذ الطلب، والبريد إذا أنشأتِ حسابًا.\n## مكتشف البشرة\nتبقى إجابات الحمل والحساسية والعلاج في صفحتك، ولا تُحفظ ولا تُضاف إلى رسائل واتساب.\n## الروشتات\nلا تُرفع صورة الروشتة إلى الموقع. ترسلينها مباشرة إلى الصيدلية عبر واتساب.\n## من يرى بياناتك\nفريق الصيدلية المخول فقط. لا نبيع بياناتك.\n## حقوقك\nيمكنك طلب نسخة من بياناتك أو حذفها بمراسلتنا.',
      en: 'Template text. Have it reviewed by a lawyer before launch.\n## What we collect\nName, phone and address to fulfil an order, and an email address if you create an account.\n## Skin finder\nAnswers about pregnancy, allergies and treatment stay on your page. They aren’t saved or added to WhatsApp messages.\n## Prescriptions\nThe prescription image is never uploaded to this site. You send it to the pharmacy yourself on WhatsApp.\n## Who sees your data\nAuthorised pharmacy staff only. We don’t sell it.\n## Your rights\nWrite to us to ask for a copy of your data or to have it deleted.',
    },
  },
  terms: {
    h: { ar: 'الشروط والأحكام', en: 'Terms and conditions' },
    b: {
      ar: 'نص نموذجي يحتاج مراجعة قانونية قبل الإطلاق.\n## الطلبات\nإرسال الطلب ليس تأكيدًا له. يصبح مؤكدًا عندما ترد الصيدلية بالتوفر والسعر النهائي.\n## الأسعار\nالأسعار بالجنيه المصري وقد تتغير حتى لحظة التأكيد.\n## المعلومات الصحية\nمحتوى الموقع للتوعية التجميلية العامة، ولا يحل محل الطبيب أو الصيدلي.\n## الأدوية\nيخضع صرف أي دواء للقوانين المصرية ولمراجعة صيدلي مرخص.',
      en: 'Template text. Have it reviewed by a lawyer before launch.\n## Orders\nSending an order doesn’t confirm it. It’s confirmed when the pharmacy replies with availability and the final price.\n## Prices\nPrices are in Egyptian pounds and may change until confirmation.\n## Health information\nSite content is general cosmetic guidance and doesn’t replace a doctor or pharmacist.\n## Medicines\nAny medicine is supplied under Egyptian law and after review by a licensed pharmacist.',
    },
  },
};

export function Info({ k }: { k: string }) {
  const { t, tx } = useStore();
  const x = INFO[k];

  return (
    <Page crumbs={[[tx(x.h)]]}>
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-5">{tx(x.h)}</h1>
        <Body v={tx(x.b)} />
        {k === 'about' && (
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="ask" className="btn">
              {t('اسألي الصيدلي', 'Ask the pharmacist')}
            </Link>
            <Link to="contact" className="btn line">
              {t('تواصل معنا', 'Contact')}
            </Link>
          </div>
        )}
      </div>
    </Page>
  );
}

export function Faq() {
  const { t } = useStore();
  const q: [string, string][] = [
    [
      t('هل أحتاج إلى حساب للطلب؟', 'Do I need an account to order?'),
      t(
        'لا. يمكنك الطلب والحجز عبر واتساب بدون حساب.',
        'No. You can order and reserve on WhatsApp without one.'
      ),
    ],
    [
      t('متى يصبح طلبي مؤكدًا؟', 'When is my order confirmed?'),
      t(
        'عندما ترد الصيدلية وتؤكد التوفر والسعر وموعد التوصيل.',
        'When the pharmacy replies to confirm availability, price and delivery time.'
      ),
    ],
    [
      t('ماذا يعني "متاح بالطلب"؟', 'What does “Available on request” mean?'),
      t(
        'المنتج غير موجود على الرف، لكن يمكننا توفيره. نخبرك بالمدة قبل التأكيد.',
        'It isn’t on the shelf, but we can get it. We tell you how long before confirming.'
      ),
    ],
    [
      t('هل مكتشف البشرة تشخيص طبي؟', 'Is the skin finder a medical diagnosis?'),
      t(
        'لا. يرتب منتجات تجميلية من الكتالوج حسب إجاباتك، ويستبعد المنتجات الدوائية.',
        'No. It sorts cosmetic products from the catalogue by your answers, and leaves out medicine-like items.'
      ),
    ],
    [
      t('كيف أرسل روشتة؟', 'How do I send a prescription?'),
      t(
        'من صفحة الروشتة: اكتبي البيانات، ثم أرسلي الصورة في محادثة واتساب.',
        'On the Prescription page: fill in the details, then send the photo in the WhatsApp chat.'
      ),
    ],
    [
      t('كيف أدفع؟', 'How do I pay?'),
      t(
        'تتفق الصيدلية معك على طريقة الدفع عند التأكيد. الدفع الإلكتروني غير مفعّل حاليًا.',
        'The pharmacy agrees payment with you when it confirms. Online payment isn’t switched on yet.'
      ),
    ],
  ];

  return (
    <Page crumbs={[[t('أسئلة شائعة', 'FAQ')]]}>
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-6">{t('أسئلة شائعة', 'Frequently asked questions')}</h1>
        {q.map(([a, b], i) => (
          <details key={a} open={i === 0} className="group border-b border-sand">
            <summary className="flex min-h-14 list-none items-center justify-between gap-4 text-lg font-medium">
              {a}
              <span className="transition-transform group-open:rotate-180">
                <Icon n="down" s={18} />
              </span>
            </summary>
            <p className="max-w-[65ch] pb-5 text-soft">{b}</p>
          </details>
        ))}
        <div className="mt-8">
          <Link to="ask" className="btn">
            {t('اسألي سؤالًا آخر', 'Ask something else')}
          </Link>
        </div>
      </div>
    </Page>
  );
}