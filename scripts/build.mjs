// Builds the store. `node scripts/build.mjs` writes dist/ (real page addresses, one HTML file per page for search engines).
// `--preview` writes dist-preview/ (one page with #links, for hosts that only serve a single file).
import { build } from 'esbuild';
import { compile } from 'tailwindcss';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { firebaseConfig, readEnv } from './env.mjs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const preview = process.argv.includes('--preview');
const out = path.join(root, preview ? 'dist-preview' : 'dist');
const env = readEnv(root);
const firebase = preview ? null : firebaseConfig(env);
const site = (env.SITE_URL || 'https://www.example.com').replace(/\/$/, '');
const define = {
  __MODE__: JSON.stringify(preview ? 'hash' : 'path'),
  __FIREBASE__: JSON.stringify(firebase),
  __EMULATORS__: JSON.stringify({
    auth: env.FIREBASE_AUTH_EMULATOR_HOST || '',
    firestore: env.FIRESTORE_EMULATOR_HOST || '',
  }),
  'process.env.NODE_ENV': '"production"',
};
const common = { bundle: true, define, jsx: 'automatic', legalComments: 'none', absWorkingDir: root };

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(`${root}/public`, out, { recursive: true });
await build({
  ...common,
  entryPoints: ['src/main.tsx'],
  outfile: `${out}/app.js`,
  minify: true,
  target: 'es2021',
  format: 'iife',
});

const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const words = new Set(
  walk(`${root}/src`)
    .filter((f) => /\.tsx?$/.test(f))
    .flatMap((f) => fs.readFileSync(f, 'utf8').match(/[^\s"'`<>{}]+/g) ?? [])
);
const require = createRequire(import.meta.url);
const tw = path.dirname(require.resolve('tailwindcss/package.json'));
const sheet = await compile(fs.readFileSync(`${root}/src/styles.css`, 'utf8'), {
  base: root,
  loadStylesheet: async (id) => {
    const p = path.join(tw, id === 'tailwindcss' ? 'index.css' : id.replace('tailwindcss/', ''));
    return { path: p, base: tw, content: fs.readFileSync(p, 'utf8') };
  },
});
fs.writeFileSync(`${out}/tmp.css`, sheet.build([...words]));
await build({
  entryPoints: [`${out}/tmp.css`],
  outfile: `${out}/styles.css`,
  minify: true,
  target: ['chrome111', 'safari16.4', 'firefox128'],
});
fs.rmSync(`${out}/tmp.css`);

const tmp = path.join(root, '.prerender.mjs');
await build({
  ...common,
  entryPoints: ['src/prerender.tsx'],
  outfile: tmp,
  platform: 'node',
  format: 'esm',
  banner: { js: "import{createRequire as __c}from'node:module';const require=__c(import.meta.url);" },
});
const app = await import(pathToFileURL(tmp).href);
fs.rmSync(tmp);

// Live store: read the real catalogue now, so the generated pages hold real products.
let data = null;
if (firebase) {
  try {
    data = await Promise.race([
      app.fetchLive(),
      new Promise((_, no) => setTimeout(() => no(new Error('timed out')), 15000)),
    ]);
  } catch (e) {
    console.warn(`Could not read Firestore while building (${e.message}). Pages load their products in the browser.`);
  }
}

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fonts =
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=El+Messiri:wght@500&family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=Marcellus&display=swap">';
if (preview) {
  const about =
    'Online store for Ghazy Pharmacy skincare and beauty in Arabic and English. Visitors search and filter products, answer a skin questionnaire, build routines, fill a cart and prepare WhatsApp orders with a dashboard for products, prices and orders.';
  fs.writeFileSync(
    `${out}/index.html`,
    `<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n<title>Ghazy Pharmacy</title>\n<meta name="claude:search" content="${about}">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n${fonts}\n<link rel="stylesheet" href="styles.css">\n</head>\n<body>\n<div id="root">${app.render({ page: 'home', slug: '' })}</div>\n<script src="app.js"></script>\n</body>\n</html>\n`
  );
} else {
  const routes = app.allRoutes(data ?? app.seed);
  const url = (r) => (r.page === 'home' ? '/' : `/${r.page}${r.slug ? `/${r.slug}` : ''}`);
  const page = (r, notFound) => {
    const m = app.pageTitle(data ?? app.seed, r, 'ar', !!data);
    const priv = notFound || app.PRIVATE.includes(r.page);
    return `<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${esc(m.title)}</title>\n<meta name="description" content="${esc(m.text)}">\n${priv ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${site}${url(r)}">`}\n<meta property="og:title" content="${esc(m.title)}"><meta property="og:description" content="${esc(m.text)}"><meta property="og:image" content="${site}/${m.image}">\n${m.schema ? `<script type="application/ld+json">${JSON.stringify(m.schema).replace(/</g, '\\u003c')}</script>\n` : ''}${fonts}\n<link rel="stylesheet" href="/styles.css">\n</head>\n<body>\n<div id="root">${priv ? '' : app.render(r, data ?? undefined)}</div>\n${firebase ? '<script src="/firebase-config.js"></script>\n' : ''}<script src="/app.js"></script>\n</body>\n</html>\n`;
  };
  for (const r of routes) {
    const f = r.page === 'home' ? `${out}/index.html` : `${out}${url(r)}/index.html`;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, page(r));
  }
  for (const f of ['404.html', 'app-shell.html']) {
    fs.writeFileSync(`${out}/${f}`, page({ page: 'home', slug: '' }, true));
  }
  if (firebase) {
    fs.writeFileSync(
      `${out}/firebase-config.js`,
      `// Public Firebase web config, written from .env. You can correct a value here without building again.\nwindow.FIREBASE_CONFIG = ${JSON.stringify(firebase, null, 2)};\n`
    );
  }
  fs.writeFileSync(`${out}/_redirects`, '/* /app-shell.html 200\n');
  fs.writeFileSync(
    `${out}/sitemap.xml`,
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
      .filter((r) => !app.PRIVATE.includes(r.page))
      .map((r) => `<url><loc>${site}${url(r)}</loc></url>`)
      .join('\n')}\n</urlset>\n`
  );
  fs.writeFileSync(
    `${out}/robots.txt`,
    `User-agent: *\nDisallow: /admin\nDisallow: /account\nSitemap: ${site}/sitemap.xml\n`
  );
}
console.log(
  `Built ${path.basename(out)}: app.js ${(fs.statSync(`${out}/app.js`).size / 1024).toFixed(0)} KB, styles.css ${(fs.statSync(`${out}/styles.css`).size / 1024).toFixed(0)} KB, ${walk(out).filter((f) => f.endsWith('.html')).length} pages`
);
console.log(
  firebase
    ? `Live mode: Firebase project ${firebase.projectId}${data ? ', catalogue read from Firestore' : ''}.`
    : 'Demo mode: no Firebase config.'
);
