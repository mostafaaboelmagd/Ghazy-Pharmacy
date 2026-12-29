import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcDir = path.join(root, 'src');

let building = false;
let pending = false;
let debounceTimer = null;

function runBuild(onInitialDone) {
  if (building) {
    pending = true;
    return;
  }
  building = true;
  console.log('\n[watch] Building dist...');

  const child = spawn(process.execPath, ['scripts/build.mjs'], {
    cwd: root,
    stdio: 'inherit',
  });

  child.on('exit', (code) => {
    building = false;
    if (code === 0) {
      console.log('[watch] Build succeeded.');
    } else {
      console.error(`[watch] Build exited with code ${code}.`);
    }
    if (onInitialDone) {
      const cb = onInitialDone;
      onInitialDone = null;
      cb();
    }
    if (pending) {
      pending = false;
      runBuild();
    }
  });
}

function scheduleBuild() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    runBuild();
  }, 120);
}

runBuild(() => {
  const server = spawn(process.execPath, ['scripts/serve.mjs'], {
    cwd: root,
    stdio: 'inherit',
  });

  server.on('exit', (code) => {
    process.exit(code ?? 0);
  });
});

if (fs.existsSync(srcDir)) {
  fs.watch(srcDir, { recursive: true }, (_eventType, filename) => {
    if (!filename) return;
    if (filename.endsWith('~') || filename.endsWith('.tmp')) return;
    console.log(`\n[watch] Changed: src/${filename}`);
    scheduleBuild();
  });
}