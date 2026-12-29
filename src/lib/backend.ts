import type { Account, Coll, DB, Order, OrderStatus } from '../types';
import { CATALOGUE, cleanRow } from './clean';

/**
 * Firebase Auth, Firestore and Storage over their official HTTPS APIs, so the site needs no Firebase package.
 * The config is read once, here. It comes from .env through scripts/build.mjs, or from firebase-config.js on the host.
 * With no config, `live` is false and everything stays in this browser.
 * A Firebase web key is public by design. firestore.rules does the protecting.
 */
const cfg = (globalThis as { FIREBASE_CONFIG?: typeof __FIREBASE__ }).FIREBASE_CONFIG ?? __FIREBASE__;
export const live = !!(cfg?.apiKey && cfg?.projectId);
const key = encodeURIComponent((cfg?.apiKey ?? '').trim());
const emu = __EMULATORS__;
const AUTH = emu.auth ? `http://${emu.auth}/identitytoolkit.googleapis.com/v1` : 'https://identitytoolkit.googleapis.com/v1';
const TOKEN = emu.auth ? `http://${emu.auth}/securetoken.googleapis.com/v1/token` : 'https://securetoken.googleapis.com/v1/token';
const ROOT = `projects/${cfg?.projectId}/databases/(default)/documents`;
const STORE = `${emu.firestore ? `http://${emu.firestore}` : 'https://firestore.googleapis.com'}/v1/${ROOT}`;

let session: Account | null = null;
export const useSession = (a: Account | null) => { session = a; };

// ---------- Errors in plain words ----------
const SAY: [RegExp, string, string][] = [
  [/API key not valid|API_KEY_INVALID/i, 'مفتاح Firebase غير صحيح. انسخي apiKey من إعدادات المشروع في Firebase إلى ملف .env ثم أعيدي البناء.', 'The Firebase API key is not valid. Copy apiKey from your Firebase project settings into .env and build again.'],
  [/API_KEY_HTTP_REFERRER_BLOCKED|referer/i, 'مفتاح Firebase لا يسمح بهذا الموقع. أضيفي النطاق إلى قيود المفتاح في Google Cloud.', 'The Firebase key does not allow this website. Add its domain to the key restrictions in Google Cloud.'],
  [/CONFIGURATION_NOT_FOUND|OPERATION_NOT_ALLOWED|PASSWORD_LOGIN_DISABLED/i, 'فعّلي تسجيل الدخول بالبريد وكلمة المرور من Firebase، قسم Authentication.', 'Turn on Email/Password sign-in in Firebase, under Authentication.'],
  [/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/i, 'البريد أو كلمة المرور غير صحيحة.', 'Wrong email or password.'],
  [/EMAIL_EXISTS/i, 'هذا البريد مسجل بالفعل. سجلي الدخول.', 'This email already has an account. Sign in instead.'],
  [/WEAK_PASSWORD/i, 'كلمة المرور ضعيفة.', 'That password is too weak.'],
  [/USER_DISABLED/i, 'هذا الحساب موقوف.', 'This account is disabled.'],
  [/TOO_MANY_ATTEMPTS/i, 'محاولات كثيرة. انتظري قليلًا ثم حاولي مرة أخرى.', 'Too many attempts. Wait a little, then try again.'],
  [/TOKEN_EXPIRED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/i, 'انتهت الجلسة. سجلي الدخول مرة أخرى.', 'Your session ended. Sign in again.'],
  [/PERMISSION_DENIED|insufficient permissions/i, 'لا توجد صلاحية لهذه العملية. راجعي قواعد Firestore وصلاحية الحساب.', 'No permission for this. Check the Firestore rules and this account’s role.'],
  [/RESOURCE_EXHAUSTED|quota/i, 'تجاوز المشروع حد Firebase اليومي. حاولي لاحقًا.', 'The project reached its daily Firebase limit. Try later.'],
  [/exceeds the maximum allowed size|too large/i, 'حجم البيانات كبير. استخدمي صورًا أقل أو أصغر.', 'Too much data. Use fewer or smaller images.'],
  [/Failed to fetch|NetworkError|Load failed/i, 'تعذر الاتصال. تأكدي من الإنترنت وحاولي مرة أخرى.', 'Couldn’t connect. Check your internet and try again.'],
];
export class ApiError extends Error { constructor(public code: number, public raw: string) { const hit = SAY.find(([r]) => r.test(raw)); const ar = typeof document === 'undefined' || document.documentElement.lang !== 'en'; super(hit ? (ar ? hit[1] : hit[2]) : raw); } }

async function send(url: string, init: RequestInit): Promise<any> {
  let res: Response;
  try { res = await fetch(url, init); } catch (e) { throw new ApiError(0, e instanceof Error ? e.message : 'Failed to fetch'); }
  const body = await res.json().catch(() => null);
  if (!res.ok) { const e = Array.isArray(body) ? body[0]?.error : body?.error; throw new ApiError(res.status, `${e?.message ?? `HTTP ${res.status}`} ${e?.status ?? ''}`.trim()); }
  return body;
}
let refreshing: Promise<void> | null = null;
async function headers(): Promise<Record<string, string>> {
  if (session?.refresh && Date.now() > (session.expires ?? 0) - 60_000) await (refreshing ??= refresh().finally(() => { refreshing = null; }));
  return { 'Content-Type': 'application/json', ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}) };
}
const fs = async (path: string, method = 'GET', body?: unknown) => send(STORE + path, { method, headers: await headers(), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

// ---------- Firestore values ----------
const enc = (v: any): any => v === null || v === undefined ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: fields(v) } };
const fields = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, enc(v)]));
const dec = (v: any): any => 'stringValue' in v ? v.stringValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue : 'timestampValue' in v ? v.timestampValue : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(dec) : 'mapValue' in v ? obj(v.mapValue.fields) : 'referenceValue' in v ? v.referenceValue : null;
const obj = (f: any = {}): any => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));
const row = (d: any) => ({ ...obj(d.fields), id: d.name.slice(d.name.lastIndexOf('/') + 1) });
const at = (...p: string[]) => `/${p.map(encodeURIComponent).join('/')}`;
const nameOf = (...p: string[]) => `${ROOT}/${p.join('/')}`;
const idOf = (coll: Coll, id: string) => (coll === 'settings' ? 'main' : id);

async function list(path: string): Promise<any[]> {
  const out: any[] = []; let page = '';
  do { const r = await fs(`${path}?pageSize=300${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`); out.push(...(r?.documents ?? []).map(row)); page = r?.nextPageToken ?? ''; } while (page);
  return out;
}
async function get(...p: string[]): Promise<any | null> { try { return row(await fs(at(...p))); } catch (e) { if (e instanceof ApiError && e.code === 404) return null; throw e; } }
async function where(coll: string, field: string, value: unknown): Promise<any[]> {
  const r = await fs(':runQuery', 'POST', { structuredQuery: { from: [{ collectionId: coll }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: enc(value) } } } });
  return (r ?? []).filter((x: any) => x.document).map((x: any) => row(x.document));
}
const put = (path: string, data: Record<string, any>, only?: string[]) => { const { id: _id, ...rest } = data; return fs(`${path}${only ? `?${only.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&')}` : ''}`, 'PATCH', { fields: fields(rest) }); };
const newest = (a: any, b: any) => String(b.created ?? '').localeCompare(String(a.created ?? ''));

// ---------- Reading the store ----------
/** One section failing (for example a rule not deployed yet) leaves that section on starter data. Products failing is an error. */
export async function load(admin: boolean): Promise<Partial<DB>> {
  const jobs: [Coll, Promise<any[]>][] = [
    ...CATALOGUE.map((c) => [c, list(`/${c}`)] as [Coll, Promise<any[]>]),
    ['settings', get('settings', 'main').then((s) => (s ? [s] : []))],
    ['reviews', admin ? list('/reviews') : where('reviews', 'approved', true)],
    ...(admin ? (['orders', 'messages', 'prescriptions', 'codes'] as Coll[]).map((c) => [c, list(`/${c}`)] as [Coll, Promise<any[]>]) : session ? [['orders', where('orders', 'customer', session.id)] as [Coll, Promise<any[]>]] : []),
  ];
  const done = await Promise.allSettled(jobs.map(([, p]) => p)); const out: any = {};
  done.forEach((r, i) => { const c = jobs[i][0]; if (r.status === 'fulfilled') out[c] = ['orders', 'messages', 'prescriptions', 'reviews'].includes(c) ? r.value.sort(newest) : r.value; else if (c === 'products') throw r.reason; else console.warn(`Firestore: ${c} not loaded.`, (r.reason as Error).message); });
  return out;
}

// ---------- Writing ----------
const commit = (writes: any[]) => fs(':commit', 'POST', { writes });
const markReady = (coll: Coll) => ({ update: { name: nameOf('settings', 'main'), fields: {} }, updateMask: { fieldPaths: [] }, updateTransforms: [{ fieldPath: 'ready', appendMissingElements: { values: [enc(coll)] } }] });
/** Copies the starter rows that Firestore does not have yet, then marks the section as set up. Existing documents are never touched. */
export async function setUp(coll: Coll, rows: any[]) {
  const have = new Set((await list(`/${coll}`)).map((r) => r.id)); const add = rows.filter((r) => !have.has(r.id)).map((r) => { const { id, ...rest } = r; return { update: { name: nameOf(coll, id), fields: fields(rest) }, currentDocument: { exists: false } }; });
  for (let i = 0; i < add.length; i += 200) await commit(add.slice(i, i + 200));
  await commit([markReady(coll)]);
}
export async function saveRow(coll: Coll, r: any) {
  const { ready: _r, ...data } = r;
  if (coll === 'products') delete data.rating;
  return put(at(coll, idOf(coll, r.id)), data, coll === 'settings' ? Object.keys(data).filter((k) => k !== 'id') : undefined);
}
export const removeRow = (coll: Coll, id: string) => fs(at(coll, idOf(coll, id)), 'DELETE');
/** Visitors may add these but not read them back. */
export const insertRow = (coll: 'messages' | 'prescriptions' | 'reviews', r: any) => { const { id, ...rest } = r; return fs(`/${coll}?documentId=${encodeURIComponent(id)}`, 'POST', { fields: fields(rest) }); };
export const placeOrder = async (o: Order): Promise<Order> => { const { id, ...rest } = o; await fs(`/orders?documentId=${encodeURIComponent(id)}`, 'POST', { fields: fields(rest) }); return o; };
/** A code can be looked up by name, but rules stop visitors from listing codes. */
export const checkCode = async (code: string): Promise<number | null> => { if (!/^[A-Z0-9_-]{2,40}$/.test(code)) return null; const c = await get('codes', code); return c?.active ? Number(c.percent) || null : null; };
export const subscribe = (email: string) => fs('/newsletter', 'POST', { fields: fields({ email, created: new Date().toISOString() }) });

const TAKEN: OrderStatus[] = ['confirmed', 'preparing', 'completed'];
/**
 * Status and stock change together or not at all. Firestore only gives server transactions to servers,
 * so each write says which version of the document it read. If anyone changed one meanwhile, all are refused and we try again.
 */
export async function moveOrder(id: string, status: OrderStatus, partsOf: (kind: string, id: string) => string[]) {
  const read = async (coll: string, docId: string) => {
    try {
      const d = await fs(at(coll, docId));
      return { data: row(d), seen: { updateTime: d.updateTime as string } };
    } catch (e) {
      if (e instanceof ApiError && e.code === 404) return null;
      throw e;
    }
  };
  for (let tries = 0; ; tries++) {
    const o = await read('orders', id);
    if (!o) throw new ApiError(404, 'Order not found');
    const was = TAKEN.includes(o.data.status), is = TAKEN.includes(status);
    const need: Record<string, number> = {};
    if (was !== is) for (const l of cleanRow('orders', o.data).lines) for (const p of partsOf(l.kind, l.id)) need[p] = (need[p] ?? 0) + l.qty;

    const writes: any[] = [{ update: { name: nameOf('orders', id), fields: fields({ status }) }, updateMask: { fieldPaths: ['status'] }, currentDocument: o.seen }];
    for (const p of await Promise.all(Object.keys(need).map((k) => read('products', k)))) {
      if (!p || p.data.status === 'request') continue;
      const stock = Math.max(0, (Number(p.data.stock) || 0) + (is ? -need[p.data.id] : need[p.data.id]));
      writes.push({ update: { name: nameOf('products', p.data.id), fields: fields({ stock, status: stock ? 'available' : 'unavailable' }) }, updateMask: { fieldPaths: ['stock', 'status'] }, currentDocument: p.seen });
    }
    try {
      await commit(writes);
      return;
    } catch (e) {
      if (tries < 3 && e instanceof ApiError && /FAILED_PRECONDITION|ABORTED/.test(e.raw)) continue;
      throw e;
    }
  }
}
/** Needs Firebase Storage (Blaze plan). The dashboard falls back to a small image inside the document when it is off. */
export async function uploadImage(file: Blob): Promise<string> {
  if (!cfg?.storageBucket) throw new Error('No storage bucket'); await headers();
  const base = `https://firebasestorage.googleapis.com/v0/b/${cfg.storageBucket}/o`; const name = encodeURIComponent(`products/${crypto.randomUUID()}.webp`);
  const r = await send(`${base}?name=${name}`, { method: 'POST', body: file, headers: { Authorization: `Firebase ${session?.token}`, 'Content-Type': file.type } });
  return `${base}/${name}?alt=media&token=${r.downloadTokens}`;
}

// ---------- Accounts ----------
const auth = (action: string, body: unknown) => send(`${AUTH}/accounts:${action}?key=${key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
async function refresh() {
  const s = session!; const r = await send(`${TOKEN}?key=${key}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(s.refresh!)}` });
  Object.assign(s, { token: r.id_token, refresh: r.refresh_token, expires: Date.now() + Number(r.expires_in) * 1000 });
}
/** Admin means a document at admins/{uid}, or admin: true on customers/{uid}. The rules check the same two places. */
async function profile(a: Account): Promise<Account> {
  session = a; const [c, m] = await Promise.all([get('customers', a.id), get('admins', a.id).catch(() => null)]);
  session = { ...session, name: String(c?.name ?? a.name ?? ''), phone: String(c?.phone ?? a.phone ?? ''), addresses: Array.isArray(c?.addresses) ? c.addresses : [], admin: !!m || c?.admin === true };
  return session;
}
const fresh = (r: any): Account => ({ id: r.localId, email: r.email, name: '', phone: '', addresses: [], admin: false, token: r.idToken, refresh: r.refreshToken, expires: Date.now() + Number(r.expiresIn) * 1000 });
export async function signUp(email: string, password: string, name: string, phone: string): Promise<Account> {
  const a = { ...fresh(await auth('signUp', { email, password, returnSecureToken: true })), name, phone }; session = a;
  await put(at('customers', a.id), { name, phone, email: a.email, addresses: [], created: new Date().toISOString() });
  return profile(a);
}
export const signIn = async (email: string, password: string) => profile(fresh(await auth('signInWithPassword', { email, password, returnSecureToken: true })));
export const resetPassword = (email: string) => auth('sendOobCode', { requestType: 'PASSWORD_RESET', email });
/** Checks a remembered sign-in again on every visit, so a removed admin loses the dashboard. */
export const restore = (a: Account) => profile({ ...a, admin: false });
export const signOut = async () => { session = null; };
export const saveProfile = (a: Account) => put(at('customers', a.id), { name: a.name, phone: a.phone, email: a.email, addresses: a.addresses }, ['name', 'phone', 'email', 'addresses']);

export async function loadMine(id: string) {
  const [w, r] = await Promise.all([list(at('customers', id, 'wishlist')), list(at('customers', id, 'routines'))]);
  return { wish: w.map((x) => x.id) as string[], routines: r.map((x) => ({ id: x.id, name: String(x.name ?? ''), products: Array.isArray(x.products) ? x.products : [], created: String(x.created ?? '') })).sort(newest) };
}
export const setWish = (id: string, product: string, on: boolean) => (on ? put(at('customers', id, 'wishlist', product), { created: new Date().toISOString() }) : fs(at('customers', id, 'wishlist', product), 'DELETE'));
export const setRoutine = (id: string, r: any, on: boolean) => (on ? put(at('customers', id, 'routines', r.id), r) : fs(at('customers', id, 'routines', r.id), 'DELETE'));
