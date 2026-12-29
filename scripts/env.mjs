// Reads .env and turns the VITE_FIREBASE_* lines into the Firebase web config.
import fs from 'node:fs';
const KEYS = { apiKey: 'API_KEY', authDomain: 'AUTH_DOMAIN', projectId: 'PROJECT_ID', storageBucket: 'STORAGE_BUCKET', messagingSenderId: 'MESSAGING_SENDER_ID', appId: 'APP_ID' };

export function readEnv(root) {
  const env = { ...process.env }; const file = `${root}/.env`;
  if (fs.existsSync(file)) for (const line of fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/); if (!m) continue;
    const q = m[2].match(/^(["'])(.*?)\1/); const v = (q ? q[2] : m[2].replace(/\s+#.*$/, '')).trim();
    if (v) env[m[1]] = v; // .env wins over old values left in the terminal
  }
  return env;
}
/** Null when no Firebase value is set (demo mode). Stops the build when the config is only half filled. */
export function firebaseConfig(env) {
  const cfg = Object.fromEntries(Object.entries(KEYS).map(([k, n]) => [k, env[`VITE_FIREBASE_${n}`] || env[`FIREBASE_${n}`] || '']));
  if (!cfg.apiKey && !cfg.projectId) return null;
  if (!cfg.apiKey || !cfg.projectId) throw new Error(`.env is missing ${cfg.apiKey ? 'VITE_FIREBASE_PROJECT_ID' : 'VITE_FIREBASE_API_KEY'}.`);
  if (!/^AIza[\w-]{35}$/.test(cfg.apiKey)) throw new Error('VITE_FIREBASE_API_KEY does not look like a Firebase web key. It starts with AIza and has 39 characters. Copy it from Firebase, Project settings, Your apps.');
  return cfg;
}
