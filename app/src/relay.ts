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

/** Waits between attempts to reopen a stream the browser gave up on, the last one repeating. */
const REOPEN_DELAYS_MS = [1000, 2000, 4000, 8000, 15000];

export type RelayStatus =
  /** Trying to reach the relay for the first time. */
  | { kind: 'connecting' }
  /** Connected. `relaying` is false when the relay has no chat configured yet. */
  | { kind: 'connected'; relaying: boolean }
  /** The relay cannot be reached right now; it keeps being retried. */
  | { kind: 'unreachable' };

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
  let reopenTimer: number | undefined;
  let failures = 0;
  handlers.onStatus({ kind: 'connecting' });

  const onHello = (ev: Event): void => {
    failures = 0;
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
    // EventSource reconnects by itself after a dropped connection, but gives up for good on
    // an HTTP error, which is what a proxy or tunnel answers while the relay is down.
    opened.onerror = () => {
      if (closed) return;
      handlers.onStatus({ kind: 'unreachable' });
      if (opened.readyState !== EventSource.CLOSED) return;
      const delay = REOPEN_DELAYS_MS[Math.min(failures, REOPEN_DELAYS_MS.length - 1)];
      failures += 1;
      reopenTimer = window.setTimeout(open, delay);
    };
  };
  open();

  return () => {
    closed = true;
    window.clearTimeout(reopenTimer);
    source?.close();
  };
}
