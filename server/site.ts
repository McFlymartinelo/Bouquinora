import { createHash } from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json',
};

/** Site compilé, gardé en mémoire. Seuls les fichiers lus au démarrage sont servis. */
export function createSite(dir: string) {
  const files = new Map<string, { type: string; cache: string; etag: string; raw: Buffer; gzip: Buffer | null }>();
  if (fs.existsSync(dir))
    for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
      const type = TYPES[path.extname(entry.name)];
      if (!entry.isFile() || !type) continue;
      const file = path.join(entry.parentPath, entry.name);
      const url = `/${path.relative(dir, file).split(path.sep).join('/')}`;
      const raw = fs.readFileSync(file);
      files.set(url, {
        type, raw, gzip: type === 'image/png' ? null : gzipSync(raw), etag: `W/"${createHash('sha256').update(raw).digest('base64url').slice(0, 22)}"`,
        // Les fichiers de /assets/ ont une empreinte dans leur nom. Les autres sont revérifiés, sinon les mises à jour n'arrivent pas.
        cache: url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      });
    }
  return (req: IncomingMessage, res: ServerResponse, url: string) => {
    const file = files.get(url === '/' ? '/index.html' : url);
    if (!file) return void res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' }).end('Page introuvable');
    res.setHeader('Cache-Control', file.cache).setHeader('ETag', file.etag).setHeader('Vary', 'Accept-Encoding');
    if (req.headers['if-none-match'] === file.etag) return void res.writeHead(304).end();
    const gzip = file.gzip && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
    if (gzip) res.setHeader('Content-Encoding', 'gzip');
    const body = gzip ? file.gzip! : file.raw;
    res.writeHead(200, { 'Content-Type': file.type, 'Content-Length': body.length }).end(req.method === 'HEAD' ? undefined : body);
  };
}
