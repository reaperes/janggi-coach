/**
 * Client for the Telegram relay (integrations/telegram-relay).
 *
 * The relay watches a Telegram chat and announces each screenshot posted there over
 * Server-Sent Events. This module listens for those announcements and downloads the
 * image, so the app can run its screenshot import on it. The bot token never reaches
 * the browser; only the relay talks to Telegram.
 */

/** The web server passes /relay on to the relay (see vite.config.ts). */
export const DEFAULT_RELAY_URL = `${window.location.origin}/relay`;

/**
 * Waits between attempts to connect. A relay that never answered is given up on after the
 * last one; one that was connected before keeps being retried at the last wait.
 */
const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 15000];

export type RelayStatus =
  /** Trying to reach the relay for the first time. */
  | { kind: 'connecting' }
  /** Connected. `relaying` is false when the relay has no chat configured yet. */
  | { kind: 'connected'; relaying: boolean }
  /** The relay cannot be reached. `retrying` is false once it has been given up on. */
  | { kind: 'unreachable'; retrying: boolean };

export interface RelayHandlers {
  onStatus: (status: RelayStatus) => void;
  onScreenshot: (image: Blob) => void;
  onError: (message: string) => void;
}

/** Returns the relay's base URL without a trailing slash, or null when it is not a usable URL. */
export function normalizeRelayUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin + url.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/** Starts listening to the relay. Call the returned function to stop. */
export function connectRelay(baseUrl: string, handlers: RelayHandlers): () => void {
  let closed = false;
  let source: EventSource | null = null;
  let retryTimer: number | undefined;
  let failures = 0;
  let everConnected = false;
  handlers.onStatus({ kind: 'connecting' });

  const onHello = (ev: Event): void => {
    failures = 0;
    everConnected = true;
    let relaying = true;
    try {
      relaying = (JSON.parse((ev as MessageEvent<string>).data) as { relaying?: boolean }).relaying !== false;
    } catch {
      // An unreadable greeting still means the relay is there.
    }
    handlers.onStatus({ kind: 'connected', relaying });
  };

  const onScreenshot = (ev: Event): void => {
    void (async () => {
      try {
        const { url } = JSON.parse((ev as MessageEvent<string>).data) as { url: string };
        const response = await fetch(`${baseUrl}${url}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const image = await response.blob();
        if (!closed) handlers.onScreenshot(image);
      } catch (err) {
        if (!closed) {
          handlers.onError(`스크린샷을 받지 못했습니다 (${err instanceof Error ? err.message : String(err)}).`);
        }
      }
    })();
  };

  const open = (): void => {
    const opened = new EventSource(`${baseUrl}/events`);
    source = opened;
    opened.addEventListener('hello', onHello);
    opened.addEventListener('screenshot', onScreenshot);
    // The browser would retry a dropped connection without end, yet give up at once on an
    // HTTP error (what a proxy answers while the relay is down), so retry here instead.
    opened.onerror = () => {
      opened.close();
      if (closed) return;
      const retrying = everConnected || failures < RETRY_DELAYS_MS.length;
      handlers.onStatus({ kind: 'unreachable', retrying });
      if (!retrying) return;
      const delay = RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length - 1)];
      failures += 1;
      retryTimer = window.setTimeout(open, delay);
    };
  };
  open();

  return () => {
    closed = true;
    window.clearTimeout(retryTimer);
    source?.close();
  };
}
