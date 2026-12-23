import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp, type Options } from '../server/app.ts';
import { openDatabase } from '../server/db.ts';

/** Vrai serveur, base en mémoire. */
export async function startServer(options: Partial<Options> = {}) {
  const db = openDatabase(':memory:');
  const server = createServer(createApp({ db, site: 'nulle-part', publicUrl: 'https://exemple.fr', ...options }));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  /** Un appareil : garde son cookie, comme un navigateur. */
  function device(ip = '1.1.1.1') {
    let cookie = '';
    return async (path: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      headers.set('cf-connecting-ip', ip);
      if (cookie) headers.set('cookie', cookie);
      const res = await fetch(base + path, { ...init, headers });
      const set = res.headers.get('set-cookie');
      if (set) cookie = /^[^=]+=[\w-]+/.exec(set)?.[0] ?? '';
      return res;
    };
  }
  return { db, device, stop: () => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }) };
}
export const post = (body: unknown, headers = {}) => ({ method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
