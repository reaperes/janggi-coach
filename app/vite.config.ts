import { defineConfig } from 'vite';

// Fairy-Stockfish WASM is multi-threaded (SharedArrayBuffer), so the page
// must be cross-origin isolated.
const crossOriginIsolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  server: { headers: crossOriginIsolation },
  preview: { headers: crossOriginIsolation },
  optimizeDeps: { exclude: ['ffish-es6'] },
  build: { target: 'es2022' },
});
