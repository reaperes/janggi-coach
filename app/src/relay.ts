/**
 * Client for the Telegram relay (integrations/telegram-relay).
 *
 * The relay watches a Telegram chat and announces each screenshot posted there over
 * Server-Sent Events. This module listens for those announcements and downloads the
 * image, so the app can run its screenshot import on it. The bot token never reaches
 * the browser; only the relay talks to Telegram.
 */

export const DEFAULT_RELAY_URL = 'http://127.0.0.1:8787';

export type RelayStatus =
  /** Trying to reach the relay (also while the browser retries after a drop). */
  | { kind: 'connecting' }
  /** Connected. `relaying` is false when the relay has no chat configured yet. */
  | { kind: 'connected'; relaying: boolean }
  /** The relay cannot be reached right now; the browser keeps retrying. */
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
  handlers.onStatus({ kind: 'connecting' });
  const source = new EventSource(`${baseUrl}/events`);

  source.addEventListener('hello', (ev) => {
    let relaying = true;
    try {
      relaying = (JSON.parse((ev as MessageEvent<string>).data) as { relaying?: boolean }).relaying !== false;
    } catch {
      // An unreadable greeting still means the relay is there.
    }
    handlers.onStatus({ kind: 'connected', relaying });
  });

  source.addEventListener('screenshot', (ev) => {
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
  });

  // EventSource reconnects by itself; this only reports that the link is down meanwhile.
  source.onerror = () => {
    if (!closed) handlers.onStatus({ kind: 'unreachable' });
  };

  return () => {
    closed = true;
    source.close();
  };
}
