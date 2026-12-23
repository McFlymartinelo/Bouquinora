// @vitest-environment node
import { createHash } from 'node:crypto';
import { afterEach, expect, test } from 'vitest';
import { LIMITS } from '../server/books.ts';
import { post, startServer } from './serveur';

let app: Awaited<ReturnType<typeof startServer>>;
afterEach(() => app.stop());
const me = { email: 'Lea@Exemple.fr ', password: 'trois mots faciles' };
const code = async (res: Response) => [res.status, ((await res.json()) as { error?: string }).error];

test('inscription, session, connexion et déconnexion', async () => {
  app = await startServer();
  const phone = app.device();
  expect(await code(await phone('api/signup', post({ ...me, email: 'lea' })))).toEqual([400, 'bad_email']);
  expect(await code(await phone('api/signup', post({ ...me, password: 'court' })))).toEqual([400, 'short_password']);
  const res = await phone('api/signup', post(me));
  expect(res.headers.get('set-cookie')).toMatch(/^__Host-bouquinora=.+HttpOnly; Secure; SameSite=Strict$/);
  expect(await (await phone('api/status')).json()).toMatchObject({ account: { email: 'lea@exemple.fr' }, reset: false });
  expect(await code(await phone('api/signup', post(me)))).toEqual([409, 'exists']);
  await phone('api/logout', post({}));
  expect((await phone('api/books?since=0')).status).toBe(401);
  expect(await code(await phone('api/login', post({ ...me, password: 'mauvais mot' })))).toEqual([401, 'bad_credentials']);
  expect((await phone('api/login', post(me))).status).toBe(200);
  // Ni mot de passe ni jeton lisible dans la base.
  expect(JSON.stringify([app.db.prepare('SELECT * FROM users').all(), app.db.prepare('SELECT * FROM sessions').all()])).not.toContain(me.password);
});

test('refuse les autres sites, limite les essais et le nombre de comptes', async () => {
  app = await startServer({ maxAccounts: 1 });
  const phone = app.device();
  expect(await code(await phone('api/signup', post(me, { 'sec-fetch-site': 'cross-site' })))).toEqual([403, 'cross_site']);
  expect((await phone('api/signup', { method: 'POST', body: JSON.stringify(me) })).status).toBe(415);
  await phone('api/signup', post(me));
  expect(await code(await phone('api/signup', post({ ...me, email: 'b@c.fr' })))).toEqual([503, 'signup_closed']);
  const thief = app.device('6.6.6.6');
  const tries = await Promise.all(Array.from({ length: 12 }, () => thief('api/login', post({ ...me, password: 'au hasard !' }))));
  expect(tries.filter((r) => r.status === 429)).toHaveLength(2);
  expect((await app.device('2.2.2.2')('api/login', post(me))).status).toBe(200);
});

test('mot de passe oublié : lien unique, anciennes sessions fermées', async () => {
  const mails: string[] = [];
  app = await startServer({ sendMail: async (_to, _subject, text) => void mails.push(text) });
  const phone = app.device();
  await phone('api/signup', post(me));
  const other = app.device();
  const unknown = await other('api/forgot', post({ email: 'inconnu@exemple.fr' }));
  const known = await other('api/forgot', post(me));
  expect([unknown.status, await unknown.text()]).toEqual([known.status, await known.text()]);
  expect(mails).toHaveLength(1);
  const link = /https:\/\/exemple\.fr\/#\/compte\/nouveau\?code=([\w-]+)/.exec(mails[0]!)![1];
  expect((await other('api/reset', post({ code: link, password: 'un nouveau secret' }))).status).toBe(200);
  expect(await code(await other('api/reset', post({ code: link, password: 'encore un autre' })))).toEqual([400, 'bad_code']);
  expect((await phone('api/books?since=0')).status).toBe(401);
  expect((await phone('api/login', post({ ...me, password: 'un nouveau secret' }))).status).toBe(200);
});

test('livres : versions, conflits, et aucun accès au compte d’un autre', async () => {
  app = await startServer();
  const [lea, tom] = [app.device(), app.device()];
  await lea('api/signup', post(me));
  await tom('api/signup', post({ ...me, email: 'tom@exemple.fr' }));
  const save = async (device: typeof lea, ...changes: unknown[]) => (await device('api/books', post({ changes }))).json();
  const image = Buffer.from('une image');
  const cover = createHash('sha256').update(image).digest('hex');
  const put = { method: 'PUT', headers: { 'content-type': 'image/png' }, body: image };
  expect(await save(lea, { id: 'a', rev: 0, book: { title: 'Un', cover } })).toMatchObject({ missing: ['a'], saved: [] });
  expect((await lea(`api/covers/${'0'.repeat(64)}`, put)).status).toBe(400);
  expect((await lea(`api/covers/${cover}`, { ...put, headers: { 'content-type': 'text/html' } })).status).toBe(400);
  expect((await lea(`api/covers/${cover}`, put)).status).toBe(200);
  expect(await save(lea, { id: 'a', rev: 0, book: { title: 'Un', cover } })).toMatchObject({ saved: [{ id: 'a', rev: 1 }] });
  expect(await save(lea, { id: 'a', rev: 0, book: { title: 'Écrase' } })).toMatchObject({ conflicts: ['a'], saved: [] });
  expect((await tom(`api/covers/${cover}`)).status).toBe(404);
  expect(await (await tom('api/books?since=0')).json()).toEqual({ items: [], head: 0 });
  expect(await save(tom, { id: 'a', rev: 0, book: { title: 'À Tom' } })).toMatchObject({ saved: [{ id: 'a' }] });
  await save(lea, { id: 'a', rev: 1, book: null });
  expect(await (await lea('api/books?since=1')).json()).toEqual({ items: [{ id: 'a', rev: 2, book: null }], head: 2 });
  for (const bad of [{ id: '', rev: 0, book: null }, { id: 'b', rev: 0, book: 'x' }, { id: 'b', rev: 0 }, null])
    expect((await lea('api/books', post({ changes: [bad] }))).status).toBe(400);
});

test('compte plein, puis suppression complète du compte', async () => {
  app = await startServer({ limits: { ...LIMITS, rows: 1 } });
  const phone = app.device();
  await phone('api/signup', post(me));
  const book = (id: string) => ({ id, rev: 0, book: { title: id } });
  expect(await code(await phone('api/books', post({ changes: [book('a'), book('b')] })))).toEqual([507, 'full']);
  expect(await (await phone('api/books?since=0')).json()).toEqual({ items: [], head: 0 });
  await phone('api/books', post({ changes: [book('a')] }));
  expect(await code(await phone('api/delete-account', post({ password: 'mauvais mot' })))).toEqual([403, 'bad_credentials']);
  expect((await phone('api/delete-account', post(me))).status).toBe(200);
  for (const table of ['users', 'sessions', 'books', 'covers', 'resets']) expect(app.db.prepare(`SELECT * FROM ${table}`).all()).toEqual([]);
});
