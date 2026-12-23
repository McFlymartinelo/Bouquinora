import type { IncomingMessage } from 'node:http';

export class HttpError extends Error {
  status: number;
  code: string;
  retryAfter?: number;
  constructor(status: number, code: string, retryAfter?: number) {
    super(code);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  if (Number(req.headers['content-length'] ?? 0) > limit) throw new HttpError(413, 'too_large');
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > limit) throw new HttpError(413, 'too_large');
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** Compteur en mémoire : un redémarrage le remet à zéro. */
export function createLimiter() {
  const counts = new Map<string, { count: number; until: number }>();
  let cleaned = 0;
  return {
    /** Compte l'essai avant de le traiter, pour que des essais simultanés ne passent pas tous. */
    hit(key: string, max: number, minutes: number) {
      const now = Date.now();
      if (now - cleaned > 60_000) {
        for (const [k, v] of counts) if (v.until <= now) counts.delete(k);
        cleaned = now;
      }
      let entry = counts.get(key);
      if (!entry || entry.until <= now) counts.set(key, (entry = { count: 0, until: now + minutes * 60_000 }));
      if (entry.count >= max) throw new HttpError(429, 'too_many', Math.ceil((entry.until - now) / 1000));
      entry.count++;
    },
    clear: (key: string) => void counts.delete(key),
  };
}
