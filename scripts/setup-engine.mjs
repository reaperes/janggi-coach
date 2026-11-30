// Places the Fairy-Stockfish WASM engine and the Janggi NNUE network under public/.
// Runs automatically after pnpm install; rerun it with `pnpm setup:engine`.
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const engineSrc = join(root, 'node_modules', 'fairy-stockfish-nnue.wasm');
const engineDst = join(root, 'public', 'engine');
const nnueDst = join(root, 'public', 'nnue');

// Must match NNUE_FILE in src/engine.ts.
const NNUE_FILE = 'janggi-9991472750de.nnue';
const NNUE_URL = `https://github.com/fairy-stockfish/Fairy-Stockfish-NNUE/raw/master/${NNUE_FILE}`;

const exists = (p) => stat(p).then(() => true, () => false);

await mkdir(engineDst, { recursive: true });
await mkdir(nnueDst, { recursive: true });

for (const f of ['stockfish.js', 'stockfish.wasm', 'stockfish.worker.js']) {
  await copyFile(join(engineSrc, f), join(engineDst, f));
}
console.log('[setup] Fairy-Stockfish WASM -> public/engine');

const nnuePath = join(nnueDst, NNUE_FILE);
if (await exists(nnuePath)) {
  console.log(`[setup] NNUE already present: public/nnue/${NNUE_FILE}`);
} else {
  try {
    console.log(`[setup] Downloading NNUE: ${NNUE_URL}`);
    const res = await fetch(NNUE_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeFile(nnuePath, Buffer.from(await res.arrayBuffer()));
    console.log(`[setup] NNUE -> public/nnue/${NNUE_FILE}`);
  } catch (err) {
    console.warn(
      `[setup] NNUE download failed (${err.message}).\n` +
        `        ${NNUE_URL}\n        Download the file above manually and put it in public/nnue/.`,
    );
  }
}
