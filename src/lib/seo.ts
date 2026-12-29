import type { DB, Lang } from '../types';
import { byId, priceOf, settings } from './catalog';

/* ---------- Route Metadata & Access ---------- */

const PAGES: Record<string, [string, string]> = {
  shop: ['كل المنتجات', 'Shop all products'],
  brands: ['العلامات', 'Brands'],
  offers: ['العروض والمجموعات', 'Offers and bundles'],
  finder: ['مكتشف البشرة', 'Skin finder'],
  routines: ['روتينات العناية', 'Skincare routines'],
  prescription: ['إرسال روشتة', 'Send a prescription'],
  ask: ['اسألي الصيدلي', 'Ask the pharmacist'],
  contact: ['تواصل معنا', 'Contact'],
  delivery: ['التوصيل', 'Delivery'],
  cart: ['السلة', 'Cart'],
  checkout: ['الطلب', 'Order'],
  wishlist: ['المفضلة', 'Wishlist'],
  account: ['حسابي', 'My account'],
  journal: ['مجلة الجمال', 'Beauty journal'],
  about: ['من نحن', 'About us'],
  faq: ['أسئلة شائعة', 'FAQ'],
  returns: ['سياسة الإرجاع', 'Returns policy'],
  privacy: ['سياسة الخصوصية', 'Privacy policy'],
  terms: ['الشروط والأحكام', 'Terms'],
  admin: ['الإدارة', 'Store admin'],
};

export const PRIVATE = ['cart', 'checkout', 'wishlist', 'account', 'admin'];

/* ---------- Title & SEO Builder ---------- */

export function pageTitle(
  db: DB,
  r: { page: string; slug: string },
  l: Lang,
  /** True when the data came from Firestore, so prices may be shown to search engines. */
  real = false
): { title: string; text: string; image: string; schema?: object } {
  const s = settings(db);
  const store = s.name[l];
  const base = {
    text:
      l === 'ar'
        ? 'منتجات عناية بالبشرة وجمال مع صيدلي يمكنك سؤاله.'
        : 'Skincare and beauty, with a pharmacist you can ask.',
    image: 'img/hero-m.webp',
  };

  const wrap = (name: string, text?: string, image?: string, schema?: object) => ({
    title: `${name} | ${store}`,
    text: text || base.text,
    image: image || base.image,
    schema,
  });

  if (r.page === 'product') {
    const p = byId(db.products, r.slug);
    if (p) {
      return wrap(
        p.name[l],
        p.short[l],
        p.images[0],
        !real || s.demo
          ? undefined
          : {
              '@context': 'https://schema.org',
              '@type': 'Product',
              name: p.name[l],
              description: p.short[l],
              brand: {
                '@type': 'Brand',
                name: byId(db.brands, p.brand)?.name,
              },
              offers: {
                '@type': 'Offer',
                price: priceOf(db, p).now,
                priceCurrency: 'EGP',
                availability: `https://schema.org/${
                  p.status === 'available'
                    ? 'InStock'
                    : p.status === 'request'
                      ? 'BackOrder'
                      : 'OutOfStock'
                }`,
              },
            }
      );
    }
  }

  if (r.page === 'category') {
    const c = byId(db.categories, r.slug);
    return wrap(
      c?.name[l] ?? (l === 'ar' ? 'العناية بالبشرة' : 'Skincare'),
      c?.intro[l],
      c?.image
    );
  }

  if (r.page === 'brand') {
    const b = byId(db.brands, r.slug);
    if (b) return wrap(b.name, b.intro[l]);
  }

  if (r.page === 'article') {
    const a = byId(db.articles, r.slug);
    if (a) return wrap(a.title[l], a.intro[l], a.image);
  }

  if (r.page === 'routines' && r.slug) {
    const x = byId(db.routines, r.slug);
    if (x) return wrap(x.title[l], x.intro[l], x.image);
  }

  const p = PAGES[r.page];
  return p ? wrap(p[l === 'ar' ? 0 : 1]) : { title: store, ...base };
}

/* ---------- Sitemap & Prerender Routes ---------- */

/** Every public address, for prerendering and the sitemap. */
export const allRoutes = (db: DB) => [
  { page: 'home', slug: '' },
  ...Object.keys(PAGES).map((page) => ({ page, slug: '' })),
  { page: 'category', slug: 'skin' },
  ...db.categories.map((c) => ({ page: 'category', slug: c.id })),
  ...db.brands.map((c) => ({ page: 'brand', slug: c.id })),
  ...db.products.map((c) => ({ page: 'product', slug: c.id })),
  ...db.articles.map((c) => ({ page: 'article', slug: c.id })),
  ...db.routines.map((c) => ({ page: 'routines', slug: c.id })),
];