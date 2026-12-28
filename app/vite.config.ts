import { defineConfig, loadEnv, type ProxyOptions } from 'vite';

// Fairy-Stockfish WASM is multi-threaded (SharedArrayBuffer), so the page
// must be cross-origin isolated.
const crossOriginIsolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

/** The one proxy event used below, typed here because the project does not install @types/node. */
interface ProxyEvents {
  on(
    event: 'proxyRes',
    listener: (
      fromRelay: { complete: boolean; on(event: 'close', listener: () => void): void },
      request: unknown,
      toBrowser: { destroy(): void },
    ) => void,
  ): void;
}

export default defineConfig(({ mode }) => {
  // Read from the environment or from .env.local in this directory (see .env.example).
  const env = loadEnv(mode, '.', 'APP_');

  // Hands /relay/* to the Telegram relay, so a browser on another machine reaches it
  // through this server and the relay itself can stay on 127.0.0.1.
  const proxy: Record<string, ProxyOptions> = {
    '^/relay/': {
      target: env.APP_RELAY_TARGET || 'http://127.0.0.1:8787',
      rewrite: (path) => path.replace(/^\/relay/, ''),
      configure: (server) => {
        // When the relay stops, the proxy would leave the browser's event stream open and
        // silent. Closing it lets the app notice and reconnect.
        (server as unknown as ProxyEvents).on('proxyRes', (fromRelay, _req, toBrowser) => {
          fromRelay.on('close', () => {
            if (!fromRelay.complete) toBrowser.destroy();
          });
        });
      },
    },
  };

  // Vite refuses requests for host names it does not know, such as a tunnel's domain.
  const allowedHosts = (env.APP_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean);

  const shared = { headers: crossOriginIsolation, proxy, allowedHosts };
  return {
    server: shared,
    preview: shared,
    optimizeDeps: { exclude: ['ffish-es6'] },
    build: { target: 'es2022' },
  };
});
