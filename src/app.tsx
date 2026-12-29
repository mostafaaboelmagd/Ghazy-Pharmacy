import React, { useEffect } from 'react';
import { useStore } from './lib/store';
import { live } from './lib/backend';
import { Footer, Header, NotifyDialog, QuickView, WaDialog } from './shell';
import { Home } from './pages/home';
import { Missing, ProductPage, Shop } from './pages/catalog';
import { Finder, Routines } from './pages/care';
import {
  ArticlePage,
  Ask,
  Brands,
  Cart,
  Checkout,
  Contact,
  Faq,
  Info,
  Journal,
  Offers,
  Rx,
  Wishlist,
} from './pages/more';
import { Admin } from './admin/admin';
import { Empty } from './ui';
import { pageTitle } from './lib/seo';

/* ---------- Route Screen Switch ---------- */

function Screen() {
  const {
    route: { page, slug },
  } = useStore();

  switch (page) {
    case 'home':
    case 'account':
      return <Home />;
    case 'shop':
      return <Shop scope="shop" />;
    case 'category':
      return <Shop scope="category" slug={slug} />;
    case 'brand':
      return <Shop scope="brand" slug={slug} />;
    case 'product':
      return <ProductPage id={slug} />;
    case 'brands':
      return <Brands />;
    case 'offers':
      return <Offers />;
    case 'finder':
      return <Finder />;
    case 'routines':
      return <Routines id={slug} />;
    case 'prescription':
      return <Rx />;
    case 'ask':
      return <Ask />;
    case 'contact':
      return <Contact />;
    case 'delivery':
      return <Contact delivery />;
    case 'cart':
      return <Cart />;
    case 'checkout':
      return <Checkout />;
    case 'wishlist':
      return <Wishlist />;
    case 'journal':
      return <Journal />;
    case 'article':
      return <ArticlePage id={slug} />;
    case 'about':
    case 'returns':
    case 'privacy':
    case 'terms':
      return <Info k={page} />;
    case 'faq':
      return <Faq />;
    case 'admin':
      return <Admin tab={slug} />;
    default:
      return <Missing />;
  }
}

/* ---------- Root App Layout ---------- */

export function App() {
  const { route, lang, db, t, wa, quick, toast, loading, error, reload } = useStore();

  useEffect(() => {
    document.title = pageTitle(db, route, lang).title;
  }, [db, route, lang]);

  return (
    <>
      <a
        href="#main"
        className="btn sr-only focus:not-sr-only focus:!fixed focus:!start-3 focus:!top-3 focus:!z-50"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        {t('انتقلي إلى المحتوى', 'Skip to content')}
      </a>

      <Header />

      <main id="main" tabIndex={-1} style={{ outline: 'none' }} className="min-h-[60vh]">
        {live && loading ? (
          <div
            role="status"
            aria-label={t('جارٍ التحميل', 'Loading')}
            className="wrap grid grid-cols-2 gap-5 py-10 md:grid-cols-4"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[5/6] rounded-2xl bg-beige" />
                <div className="mt-3 h-4 w-3/4 rounded bg-beige" />
                <div className="mt-2 h-4 w-1/3 rounded bg-beige" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="wrap py-14">
            <Empty title={t('تعذر تحميل المتجر', 'The store couldn’t load')} text={error}>
              <button type="button" className="btn" onClick={reload}>
                {t('إعادة المحاولة', 'Try again')}
              </button>
            </Empty>
          </div>
        ) : (
          <Screen />
        )}
      </main>

      <Footer />

      {quick &&
        (quick.startsWith('notify:') ? (
          <NotifyDialog id={quick.slice(7)} />
        ) : (
          <QuickView id={quick} />
        ))}

      {wa && <WaDialog d={wa} />}

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4"
      >
        {toast && (
          <p className="rounded-full bg-ink px-6 py-3 text-white shadow-card">{toast}</p>
        )}
      </div>
    </>
  );
}
