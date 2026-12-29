// npm run doctor: asks Google whether the values in .env work. It only reads.
import path from 'node:path';
import { firebaseConfig, readEnv } from './env.mjs';
const cfg = firebaseConfig(readEnv(path.resolve(import.meta.dirname, '..')));
if (!cfg) { console.error('No Firebase values in .env.'); process.exit(1); }
let bad = 0; const say = (ok, m) => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${m}`); if (!ok) bad++; };
const ask = async (url, init) => { try { const r = await fetch(url, init); return { code: r.status, body: await r.json().catch(() => ({})) }; } catch (e) { return { code: 0, body: { error: { message: e.cause?.message || e.message } } }; } };
const why = (r) => r.body?.error?.message ?? `HTTP ${r.code}`;
const root = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents`;

// Signs in with an address that cannot exist: a working setup answers "wrong login", and nothing is created.
const a = await ask(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${cfg.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'doctor@example.invalid', password: 'not-a-real-login', returnSecureToken: true }) });
const m = why(a);
if (/API key not valid/i.test(m)) say(false, 'API key: Google does not know this key. Copy apiKey again from Firebase, Project settings, General, Your apps.');
else if (/CONFIGURATION_NOT_FOUND|OPERATION_NOT_ALLOWED|PASSWORD_LOGIN_DISABLED/.test(m)) { say(true, 'API key works'); say(false, 'Sign-in: turn on Email/Password in Firebase, Authentication, Sign-in method.'); }
else if (/EMAIL_NOT_FOUND|INVALID_LOGIN_CREDENTIALS|INVALID_EMAIL/.test(m)) { say(true, 'API key works'); say(true, 'Email/Password sign-in is on'); }
else if (a.code === 0) { console.error(`No connection to Google (${m}). Check the internet on this computer.`); process.exit(1); }
else say(false, `Sign-in: ${m}`);
const s = await ask(`${root}/settings/main`); say(s.code === 200 || s.code === 404, s.code === 200 ? 'Firestore: settings/main found' : s.code === 404 ? 'Firestore reachable. settings/main is not there yet: open /admin and copy the starter data' : `Firestore: ${why(s)}`);
const p = await ask(`${root}/products?pageSize=1`); say(p.code === 200, p.code === 200 ? 'Products can be read by visitors' : `Products: ${why(p)}. Deploy firestore.rules.`);
const o = await ask(`${root}/orders?pageSize=1`); if (o.code !== 0) say(o.code === 403, o.code === 403 ? 'Orders are closed to visitors' : 'Orders can be read by anyone. Deploy firestore.rules before taking orders.');
process.exit(bad ? 1 : 0);
