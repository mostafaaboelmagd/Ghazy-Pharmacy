/** Filled in by scripts/build.mjs from .env. */
declare const __MODE__: 'hash' | 'path';
declare const __FIREBASE__: { apiKey: string; authDomain: string; projectId: string; storageBucket: string; messagingSenderId: string; appId: string } | null;
/** Only for local testing with the Firebase emulators. */
declare const __EMULATORS__: { auth: string; firestore: string };
