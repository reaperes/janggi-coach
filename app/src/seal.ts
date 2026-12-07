import { argon2id } from 'hash-wasm';

/**
 * A sealed note. The text below is AES-256-GCM ciphertext; its key is not stored anywhere.
 * It is derived with Argon2id from a passphrase that describes something done on the
 * board, so the note can only be read by doing that thing (the GCM tag tells a right
 * passphrase from a wrong one). Neither the contents nor what unlocks them appear in the
 * source or the built bundle.
 *
 * This follows current password-storage practice: Argon2id (RFC 9106) with a random
 * per-secret salt, at the OWASP baseline cost of 19 MiB of memory, 2 passes, 1 lane.
 * Argon2id is not in browsers' Web Crypto yet, so it runs as WebAssembly here; the
 * decryption itself uses Web Crypto.
 *
 * It is concealment, not real secrecy: the passphrases worth trying are few, so anyone
 * who reads this file can brute-force the note. It is meant to keep it out of a text search.
 */
const SEALED = {
  salt: 'MPNh7fZy+OQ9EZ/WtU5uYw==',
  nonce: '9vuObC2YCvEfnFGZ',
  box: 'ZZidlhPPnbH3+6HCvhKO/7Vau6XIz2WRympj0gsJ/6UvnLeX01K0ab2xKT3FZQ0=',
};
const CONTEXT = 'janggi-coach/seal/v1';
const COST = { parallelism: 1, iterations: 2, memorySize: 19456, hashLength: 32 } as const;

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));
}

const attempts = new Map<string, Promise<string | null>>();

async function open(passphrase: string): Promise<string | null> {
  const raw = await argon2id({
    password: passphrase.normalize('NFKC'),
    salt: fromBase64(SEALED.salt),
    ...COST,
    outputType: 'binary',
  });
  const key = await crypto.subtle.importKey('raw', new Uint8Array(raw), 'AES-GCM', false, ['decrypt']);
  try {
    const plain = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: fromBase64(SEALED.nonce),
        additionalData: new TextEncoder().encode(CONTEXT),
      },
      key,
      fromBase64(SEALED.box),
    );
    return new TextDecoder().decode(plain);
  } catch {
    // Wrong passphrase: authentication fails and nothing is revealed.
    return null;
  }
}

/** Returns the note's text when the passphrase is the right one, otherwise null. */
export function unseal(passphrase: string): Promise<string | null> {
  let attempt = attempts.get(passphrase);
  if (!attempt) {
    attempt = open(passphrase).catch(() => null);
    attempts.set(passphrase, attempt);
  }
  return attempt;
}
