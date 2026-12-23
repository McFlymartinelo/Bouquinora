import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { type Account, createAccounts, MIN_PASSWORD, SESSION_DAYS } from './accounts.ts';
import { createBooks, LIMITS } from './books.ts';
import { createLimiter, HttpError, readBody } from './http.ts';
import { createSite } from './site.ts';

export interface Options {
  db: DatabaseSync;
  /** Dossier du site compilé. */
  site: string;
  /** Adresse publique, écrite dans les e-mails. Jamais déduite de la requête, qui peut être falsifiée. */
  publicUrl: string;
  /** Absent : « mot de passe oublié » n'est pas proposé. */
  sendMail?: (to: string, subject: string, text: string) => Promise<void>;
  contact?: string;
  maxAccounts?: number;
  limits?: typeof LIMITS;
}

// Le préfixe __Host- interdit à un autre sous-domaine d'écrire ce cookie.
const COOKIE = '__Host-bouquinora';
const sessionCookie = (token: string, days: number) => `${COOKIE}=${token}; Path=/; Max-Age=${days * 86_400}; HttpOnly; Secure; SameSite=Strict`;
const readToken = (req: IncomingMessage) => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(req.headers.cookie ?? '')?.[1];

const CSP = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:", "media-src 'self' blob:",
  // Catalogues, et archive.org où sont rangées les couvertures d'Open Library.
  "connect-src 'self' https://catalogue.bnf.fr https://openapi.bnf.fr https://openlibrary.org https://covers.openlibrary.org https://archive.org https://*.archive.org",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');

export function createApp({ db, site, publicUrl, sendMail, contact, maxAccounts = 500, limits = LIMITS }: Options): RequestListener {
  const accounts = createAccounts(db);
  const books = createBooks(db, limits);
  const limiter = createLimiter();
  const serve = createSite(site);

  async function json(req: IncomingMessage, limit = 10_000): Promise<Record<string, unknown>> {
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'bad_request');
    try {
      const value: unknown = JSON.parse((await readBody(req, limit)).toString('utf8'));
      if (value && typeof value === 'object') return value as Record<string, unknown>;
    } catch (error) {
      if (error instanceof HttpError) throw error;
    }
    throw new HttpError(400, 'bad_request');
  }
  function readEmail(value: unknown) {
    const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@<>",;:]+@[^\s@<>",;:]+\.[^\s@<>",;:]+$/.test(email)) throw new HttpError(400, 'bad_email');
    return email;
  }
  /** `fresh` : mot de passe choisi à l'instant. */
  function readPassword(value: unknown, fresh = false) {
    if (typeof value !== 'string' || !value || value.length > 200) throw new HttpError(400, 'bad_password');
    if (fresh && value.length < MIN_PASSWORD) throw new HttpError(400, 'short_password');
    return value;
  }
  function reply(res: ServerResponse, body: unknown, status = 200) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
  }
  function signedIn(res: ServerResponse, account: Account) {
    res.setHeader('Set-Cookie', sessionCookie(accounts.openSession(account.id), SESSION_DAYS));
    reply(res, { account });
  }
  /** Vérifie un mot de passe en limitant les essais, par visiteur et par compte visé. */
  async function verify(ip: string, email: string, password: string) {
    limiter.hit(`login:${ip}`, 10, 15);
    limiter.hit(`login:${email}`, 30, 15);
    const account = await accounts.check(email, password);
    if (account) limiter.clear(`login:${ip}`);
    return account;
  }

  async function api(req: IncomingMessage, res: ServerResponse, url: string) {
    const write = req.method !== 'GET' && req.method !== 'HEAD';
    const origin = req.headers['sec-fetch-site'];
    if (write && origin && origin !== 'same-origin') throw new HttpError(403, 'cross_site');
    // Derrière le tunnel, seul cet en-tête donne l'adresse du visiteur.
    const ip = String(req.headers['cf-connecting-ip'] ?? req.socket.remoteAddress ?? '');
    const token = readToken(req);
    const account = token ? accounts.fromSession(token) : null;

    switch (`${req.method} ${url}`) {
      case 'GET /api/status':
        db.prepare('SELECT 1').get();
        return reply(res, { account, reset: Boolean(sendMail), contact: contact ?? null });
      case 'POST /api/signup': {
        const body = await json(req);
        const email = readEmail(body.email);
        const password = readPassword(body.password, true);
        limiter.hit(`signup:${ip}`, 10, 60);
        if (accounts.exists(email)) throw new HttpError(409, 'exists');
        if (accounts.count() >= maxAccounts) throw new HttpError(503, 'signup_closed');
        const created = await accounts.signUp(email, password);
        if (!created) throw new HttpError(409, 'exists');
        return signedIn(res, created);
      }
      case 'POST /api/login': {
        const body = await json(req);
        const found = await verify(ip, readEmail(body.email), readPassword(body.password));
        if (!found) throw new HttpError(401, 'bad_credentials');
        return signedIn(res, found);
      }
      case 'POST /api/logout':
        if (token) accounts.closeSession(token);
        res.setHeader('Set-Cookie', sessionCookie('', 0));
        return reply(res, {});
      case 'POST /api/forgot': {
        const email = readEmail((await json(req)).email);
        if (!sendMail) throw new HttpError(404, 'not_found');
        limiter.hit(`forgot:${ip}`, 10, 60);
        limiter.hit(`forgot:${email}`, 3, 60);
        const code = accounts.createReset(email);
        // Même réponse, tout de suite, que l'adresse soit connue ou non.
        reply(res, {});
        if (code)
          await sendMail(email, 'Choisir un nouveau mot de passe', [
            'Bonjour,', 'Pour choisir un nouveau mot de passe Bouquinora, ouvrez ce lien. Il marche une seule fois, pendant une heure :',
            `${publicUrl}/#/compte/nouveau?code=${code}`,
            'Vous n’avez rien demandé ? Ignorez ce message, rien ne change.', 'Bouquinora'].join('\n\n')).catch((error: unknown) => console.error('E-mail non envoyé :', error));
        return;
      }
      case 'POST /api/reset': {
        const body = await json(req);
        const password = readPassword(body.password, true);
        limiter.hit(`reset:${ip}`, 20, 60);
        const found = typeof body.code === 'string' ? accounts.useReset(body.code) : null;
        if (!found) throw new HttpError(400, 'bad_code');
        await accounts.setPassword(found.id, password);
        return signedIn(res, found);
      }
    }

    if (!account) throw new HttpError(401, 'login_required');
    switch (`${req.method} ${url}`) {
      case 'POST /api/password': {
        const body = await json(req);
        const next = readPassword(body.next, true);
        if (!(await verify(ip, account.email, readPassword(body.password)))) throw new HttpError(403, 'bad_credentials');
        await accounts.setPassword(account.id, next);
        return signedIn(res, account);
      }
      case 'POST /api/delete-account':
        if (!(await verify(ip, account.email, readPassword((await json(req)).password)))) throw new HttpError(403, 'bad_credentials');
        accounts.remove(account.id);
        res.setHeader('Set-Cookie', sessionCookie('', 0));
        return reply(res, {});
      case 'GET /api/books': {
        const since = Number(new URL(req.url!, 'http://x').searchParams.get('since'));
        if (!Number.isInteger(since) || since < 0) throw new HttpError(400, 'bad_request');
        return reply(res, { items: books.since(account.id, since), head: books.head(account.id) });
      }
      case 'POST /api/books':
        return reply(res, books.save(account.id, (await json(req, 12_000_000)).changes));
    }
    const hash = /^\/api\/covers\/([0-9a-f]{64})$/.exec(url)?.[1];
    if (hash && req.method === 'PUT') {
      books.saveCover(account.id, hash, req.headers['content-type'] ?? '', await readBody(req, limits.cover));
      return reply(res, {});
    }
    if (hash && req.method === 'GET') {
      const cover = books.cover(account.id, hash);
      if (!cover) throw new HttpError(404, 'not_found');
      return void res.writeHead(200, { 'Content-Type': cover.type, 'Cache-Control': 'private, no-store' }).end(cover.bytes);
    }
    throw new HttpError(404, 'not_found');
  }

  return (req, res) => {
    const url = (req.url ?? '/').split('?')[0]!;
    res.setHeader('X-Content-Type-Options', 'nosniff').setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
      .setHeader('Content-Security-Policy', CSP).setHeader('Strict-Transport-Security', 'max-age=31536000');
    if (!url.startsWith('/api/')) {
      if (req.method === 'GET' || req.method === 'HEAD') serve(req, res, url);
      else res.writeHead(405).end();
      return;
    }
    api(req, res, url).catch((error: unknown) => {
      const known = error instanceof HttpError ? error : new HttpError(500, 'server_error');
      if (known.status === 500) console.error(error);
      if (res.headersSent) return void res.end();
      if (known.retryAfter) res.setHeader('Retry-After', known.retryAfter);
      // Le reste d'un envoi refusé n'est pas lu.
      if (!req.complete) res.setHeader('Connection', 'close');
      reply(res, { error: known.code }, known.status);
    });
  };
}
