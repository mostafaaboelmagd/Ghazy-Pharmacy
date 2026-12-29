import React, { useRef, useState } from 'react';
import { asset, blankFinder, useStore } from '../lib/store';
import { settings } from '../lib/catalog';
import { SKIN } from '../lib/finder';
import { DemoNote, Grid, Head, Icon, Link, Pic, ProductCard, uid } from '../ui';

const STAR_ACTIVE = 'text-[#eab308]';
const STAR_EMPTY = 'text-[#e5e0d5]';

function SendIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 2 11 13" />
      <path d="m22 2-7 20-4-9-9-4 20-7Z" />
    </svg>
  );
}

function ArrowBtn({
  dir,
  onClick,
  label,
  className = '',
}: {
  dir: 'prev' | 'next';
  onClick: () => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`grid h-10 w-10 place-items-center rounded-full border border-sand bg-ivory/95 text-olive shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-olive hover:bg-beige active:scale-95 ${className}`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {dir === 'prev' ? (
          <path d="m15 18-6-6 6-6" />
        ) : (
          <path d="m9 18 6-6-6-6" />
        )}
      </svg>
    </button>
  );
}

function NewArrivalsSection({
  fresh,
}: {
  fresh: ReturnType<typeof useStore>['db']['products'];
}) {
  const { t, lang } = useStore();
  const trackRef = useRef<HTMLDivElement>(null);

  const slide = (step: number) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.75)) * step;
    el.scrollBy({ left: distance, behavior: 'smooth' });
  };

  const prevStep = lang === 'ar' ? 1 : -1;
  const nextStep = lang === 'ar' ? -1 : 1;

  return (
    <section className="band">
      <div className="wrap">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="!text-2xl sm:!text-3xl">{t('وصل حديثًا', 'New arrivals')}</h2>
          <div className="hidden items-center gap-2 sm:flex">
            <ArrowBtn
              dir="prev"
              label={t('السابق', 'Previous')}
              onClick={() => slide(prevStep)}
            />
            <ArrowBtn
              dir="next"
              label={t('التالي', 'Next')}
              onClick={() => slide(nextStep)}
            />
          </div>
        </div>

        <div
          ref={trackRef}
          className="scroller -mx-1 px-1 py-1"
        >
          {fresh.map((p) => (
            <div
              key={p.id}
              className="w-[78%] sm:w-[46%] lg:w-[23.5%]"
            >
              <ProductCard p={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HomeReviewSection() {
  const { t, tx, db, submit, say } = useStore();
  const s = settings(db);
  const isOpen = s.allow_reviews ?? true;
  const approvedReviews = db.reviews.filter((r) => r.approved);

  const [name, setName] = useState('');
  const [product, setProduct] = useState('');
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      return setErr(t('اكتبي الاسم الكريم', 'Enter your name'));
    }
    if (text.trim().length < 4) {
      return setErr(t('اكتبي رأيك في المنتج أو التجربة', 'Write your review'));
    }

    setErr('');
    setBusy(true);
    const ok = await submit('reviews', {
      id: uid(),
      product,
      name: name.trim(),
      stars,
      text: text.trim(),
      approved: false,
      created: new Date().toISOString(),
    });
    setBusy(false);

    if (ok) {
      setName('');
      setProduct('');
      setStars(5);
      setText('');
      setSent(true);
      say(t('تم إرسال رأيك للمراجعة', 'Your review was submitted for approval'));
    }
  };

  return (
    <section className="band border-t border-sand/70 bg-ivory">
      <div className="wrap">
        {!isOpen ? (
          <div className="mx-auto max-w-2xl rounded-3xl border border-sand bg-white px-6 py-10 text-center shadow-card">
            <h2 className="!text-2xl text-olive">{t('شاركينا رأيك', 'Share your review')}</h2>
            <p className="mt-2 text-soft">
              {t(
                'إضافة الآراء مغلقة حاليًا من قِبل إدارة المتجر.',
                'Submitting reviews is currently closed by the store admin.'
              )}
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl rounded-3xl border border-sand/80 bg-white p-6 shadow-card sm:p-10">
            <h2 className="mb-7 text-center !text-2xl font-semibold text-ink sm:!text-3xl">
              {t('شاركينا رأيك في منتجاتنا', 'Share your review')}
            </h2>

            {sent && (
              <p className="mb-5 rounded-2xl bg-mist px-4 py-3 text-center text-sm font-medium text-olive">
                {t(
                  'شكرًا لمشاركتك! سيظهر رأيك بعد مراجعته من الإدارة.',
                  'Thank you! Your review will appear once approved by admin.'
                )}
              </p>
            )}

            <form noValidate onSubmit={handleSubmit} className="grid gap-4">
              <div>
                <input
                  type="text"
                  className="field !min-h-12 !rounded-2xl !px-4"
                  placeholder={t('اسمك الكريم *', 'Your name *')}
                  aria-label={t('اسمك الكريم', 'Your name')}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (err) setErr('');
                  }}
                />
              </div>

              {db.products.length > 0 && (
                <div>
                  <select
                    className="field !min-h-12 !rounded-2xl !px-4"
                    aria-label={t('اختاري المنتج الذي جربته', 'Choose the product you tried')}
                    value={product}
                    onChange={(e) => setProduct(e.target.value)}
                  >
                    <option value="">
                      {t('اختاري المنتج الذي جربته (اختياري)', 'Choose the product you tried (optional)')}
                    </option>
                    {db.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {tx(p.name)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="rounded-2xl border border-beige bg-[#faf9f5] px-4 py-4 text-center">
                <p className="mb-2.5 text-sm font-medium text-ink">
                  {t('تقييمك للمنتج والتجربة:', 'Your rating:')}
                </p>
                <div
                  className="flex items-center justify-center gap-2"
                  role="radiogroup"
                  aria-label={t('التقييم', 'Rating')}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={stars === n}
                      aria-label={`${n}`}
                      onClick={() => setStars(n)}
                      className={`cursor-pointer border-0 bg-transparent p-0.5 text-3xl leading-none transition-transform hover:scale-110 focus:outline-none ${
                        stars >= n ? STAR_ACTIVE : STAR_EMPTY
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <textarea
                  rows={4}
                  className="field !rounded-2xl !p-4"
                  dir="auto"
                  placeholder={t(
                    'اكتبي رأيك في المنتج وتجربتك معه بكل صراحة... *',
                    'Write your review about the product and your experience... *'
                  )}
                  aria-label={t('رأيك في المنتج', 'Your product review')}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (err) setErr('');
                  }}
                />
              </div>

              {err && (
                <p role="alert" className="text-center text-sm text-alert">
                  {err}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn mt-2 flex min-h-12 w-full items-center justify-center gap-2 !rounded-2xl"
              >
                <span>{t('إرسال الرأي للمراجعة', 'Submit review')}</span>
                <SendIcon />
              </button>
            </form>
          </div>
        )}

        {approvedReviews.length > 0 && (
          <div className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {approvedReviews.map((r) => {
              const prod = r.product ? db.products.find((p) => p.id === r.product) : undefined;
              return (
                <article
                  key={r.id}
                  className="flex flex-col justify-between rounded-2xl border border-sand bg-white p-5"
                >
                  <div>
                    <div
                      className="mb-2 flex items-center gap-0.5 text-lg leading-none"
                      aria-label={`${r.stars} / 5`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <span key={n} className={r.stars >= n ? STAR_ACTIVE : STAR_EMPTY}>
                          ★
                        </span>
                      ))}
                    </div>
                    {prod && (
                      <p className="mb-1.5 text-xs font-semibold text-bronze">
                        {tx(prod.name)}
                      </p>
                    )}
                    <p className="leading-relaxed text-ink" dir="auto">
                      {r.text}
                    </p>
                  </div>
                  <div className="mt-4 border-t border-beige pt-3 text-sm">
                    <strong className="block font-medium text-olive">{r.name}</strong>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function Home() {
  const { db, t, tx, lang, go, setFinder } = useStore();

  const hero = db.banners.find((b) => b.kind === 'hero')!;
  const best = [...db.products].sort((a, b) => b.best - a.best).slice(0, 8);
  const fresh = db.products
    .filter((p) => p.is_new)
    .sort((a, b) => b.created.localeCompare(a.created))
    .slice(0, 6);
  const cats = [...db.categories].sort((a, b) => a.sort - b.sort);
  const [lead, ...rest] = [...db.articles].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      {/* Hero section */}
      <section className="relative overflow-hidden bg-[#ede2cd]">
        <picture>
          {!hero.image && (
            <source media="(min-width: 768px)" srcSet={asset(`img/hero-${lang}.webp`)} />
          )}
          <img
            src={asset(hero.image || 'img/hero-m.webp')}
            alt={t(
              'عبوات عناية بالبشرة على قواعد حجرية',
              'Skincare bottles and jars on stone plinths'
            )}
            fetchPriority="high"
            className="block h-[80vw] max-h-[460px] w-full object-cover md:h-[clamp(480px,50vw,720px)] md:max-h-none"
          />
        </picture>

        <div className="md:absolute md:inset-0">
          <div className="wrap flex h-full items-center">
            <div className="pb-10 pt-6 md:w-[42%] md:py-0">
              <h1 className="anim-fade-up">{tx(hero.text)}</h1>
              <p className="anim-fade-up anim-delay-1 mt-4 max-w-[46ch] text-lg leading-relaxed">
                {tx(hero.sub)}
              </p>
              <div className="anim-fade-up anim-delay-2 mt-7 flex flex-wrap gap-3">
                <Link to="shop" className="btn">
                  {t('استكشفي المنتجات', 'Explore products')}
                </Link>
                <Link to="finder" className="btn line">
                  {t('اكتشفي روتين بشرتك', 'Discover your skin routine')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by category */}
      <section className="band">
        <div className="wrap">
          <Head title={t('تسوقي حسب الفئة', 'Shop by category')} />
          <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-5 lg:grid-cols-6">
            {cats.map((c) => (
              <Link key={c.id} to="category" slug={c.id} className="group block text-center">
                <Pic
                  src={c.image}
                  className="aspect-square rounded-2xl transition-opacity group-hover:opacity-85"
                />
                <span className="mt-2.5 block text-[.95rem] font-medium leading-snug group-hover:underline">
                  {tx(c.name)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Best sellers */}
      <section className="pb-[clamp(40px,6vw,84px)]">
        <div className="wrap">
          <Head
            title={t('الأكثر مبيعًا', 'Best sellers')}
            action={
              <Link to="shop" className="txt py-2">
                {t('كل المنتجات', 'Shop all')}
              </Link>
            }
          />
          <Grid items={best} />
          <DemoNote />
        </div>
      </section>

      {/* Skin finder banner */}
      <section className="bg-olive text-ivory">
        <div className="wrap grid items-center gap-8 py-14 md:grid-cols-[1.1fr_1fr] md:gap-14 md:py-20">
          <div>
            <h2 className="!text-ivory">
              {t('لستِ متأكدة مما تحتاجه بشرتك؟', 'Not sure what your skin needs?')}
            </h2>
            <p className="mt-3 max-w-[52ch] text-lg text-mist">
              {t(
                'أجيبي عن أسئلة بسيطة واستكشفي منتجات تناسب نوع بشرتك واهتماماتك.',
                'Answer a few simple questions and explore skincare products that match your skin type and concerns.'
              )}
            </p>
            <p className="mb-3 mt-8 font-medium">
              {t('ابدئي بنوع بشرتك:', 'Start with your skin type:')}
            </p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(SKIN).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  className="chip !border-white/40 !bg-transparent hover:!bg-ivory hover:!text-olive"
                  onClick={() => {
                    setFinder({ ...blankFinder, skin: k });
                    go('finder');
                  }}
                >
                  {tx(v)}
                </button>
              ))}
            </div>
            <Link to="finder" className="btn light mt-7">
              {t('اكتشفي روتينك', 'Discover your routine')}
            </Link>
          </div>
          <Pic src="img/bundle-oily.webp" className="aspect-[4/3] rounded-3xl md:aspect-square" />
        </div>
      </section>

      {/* Special offers */}
      <section className="bg-beige">
        <div className="wrap band">
          <Head
            title={t('عروض خاصة', 'Special offers')}
            sub={
              settings(db).demo
                ? t('عروض تجريبية لأغراض العرض.', 'Demonstration offers.')
                : undefined
            }
            action={
              <Link to="offers" className="txt py-2">
                {t('العروض والمجموعات', 'Offers and bundles')}
              </Link>
            }
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {db.offers
              .filter((o) => o.active)
              .map((o) => (
                <Link
                  key={o.id}
                  to="offers"
                  className="group grid grid-cols-[116px_minmax(0,1fr)] overflow-hidden rounded-2xl bg-white sm:flex sm:flex-col"
                >
                  <Pic src={o.image} className="h-full sm:!h-auto sm:aspect-[4/3]" />
                  <span className="flex flex-1 items-start justify-between gap-3 p-5">
                    <span>
                      <span className="display block text-xl leading-snug text-olive group-hover:underline">
                        {tx(o.title)}
                      </span>
                      <span className="mt-1 block text-soft">{tx(o.text)}</span>
                    </span>
                    <bdi className="display flex-none text-3xl leading-none text-bronze">
                      -{o.percent}%
                    </bdi>
                  </span>
                </Link>
              ))}
          </div>
        </div>
      </section>

      {/* New arrivals */}
      <NewArrivalsSection fresh={fresh} />

      {/* Beauty journal */}
      <section className="bg-mist">
        <div className="wrap band">
          <Head
            title={t('مجلة الجمال', 'The beauty journal')}
            sub={t(
              'مقالات وإرشادات مبسطة للعناية اليومية بالبشرة والجمال.',
              'Practical guides and tips for everyday skin and beauty care.'
            )}
            action={
              <Link to="journal" className="txt py-2">
                {t('كل المقالات', 'All articles')}
              </Link>
            }
          />
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-start">
            {lead && (
              <Link
                to="article"
                slug={lead.id}
                className="group block overflow-hidden rounded-3xl border border-sand/80 bg-ivory p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-olive/35 hover:shadow-md sm:p-5"
              >
                <Pic
                  src={lead.image}
                  alt={tx(lead.title)}
                  className="aspect-[3/2] rounded-2xl transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="mt-4">
                  <div className="mb-2 flex items-center gap-2 text-xs text-soft">
                    <span className="rounded-full bg-beige px-3 py-1 font-medium text-olive">
                      {t('مقال مميز', 'Featured')}
                    </span>
                    {lead.minutes && (
                      <span>
                        {t(`${lead.minutes} دقائق قراءة`, `${lead.minutes} min read`)}
                      </span>
                    )}
                  </div>
                  <h3 className="!text-2xl leading-snug text-olive transition-colors group-hover:underline">
                    {tx(lead.title)}
                  </h3>
                  <p className="mt-1.5 leading-relaxed text-soft">{tx(lead.intro)}</p>
                </div>
              </Link>
            )}

            <div className="divide-y divide-sand/70 overflow-hidden rounded-3xl border border-sand/80 bg-ivory">
              {rest.slice(0, 4).map((a) => (
                <Link
                  key={a.id}
                  to="article"
                  slug={a.id}
                  className="group grid grid-cols-[104px_minmax(0,1fr)] items-center gap-4 p-3.5 transition-colors hover:bg-beige/60 sm:grid-cols-[136px_minmax(0,1fr)] sm:p-4"
                >
                  <Pic
                    src={a.image}
                    alt={tx(a.title)}
                    className="aspect-[4/3] rounded-xl transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="min-w-0">
                    <span className="display block text-lg leading-snug text-olive group-hover:underline">
                      {tx(a.title)}
                    </span>
                    <span className="mt-1 block text-sm text-soft">
                      {t(`${a.minutes} دقائق قراءة`, `${a.minutes} min read`)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Customer reviews form & approved reviews */}
      <HomeReviewSection />

      {/* Prescription CTA */}
      <section className="wrap band grid items-center gap-6 md:grid-cols-[1fr_auto]">
        <div>
          <h2>{t('لديكِ روشتة؟', 'Have a prescription?')}</h2>
          <p className="mt-2 max-w-[60ch] text-soft">
            {t(
              'أرسليها للصيدلية عبر واتساب لمعرفة توفر الأدوية. يراجعها فريق مؤهل.',
              'Send it to the pharmacy on WhatsApp to check availability. Qualified staff review it.'
            )}
          </p>
        </div>
        <Link to="prescription" className="btn line">
          <Icon n="upload" s={18} />
          {t('إرسال روشتة', 'Send a prescription')}
        </Link>
      </section>
    </>
  );
}