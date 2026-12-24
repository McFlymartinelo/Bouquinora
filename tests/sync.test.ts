// @vitest-environment node
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ApiError, OfflineError, type Send } from '../src/lib/api';
import type { Book } from '../src/lib/book';
import { type Library, openLibrary } from '../src/lib/db';
import { mergeFields } from '../src/lib/merge';
import { hasUnsent, syncBooks } from '../src/lib/sync';
import { make } from './livres';
import { post, startServer } from './serveur';

let app: Awaited<ReturnType<typeof startServer>>;
beforeEach(async () => {
  app = await startServer();
});
afterEach(() => app.stop());
const me = { email: 'lea@exemple.fr', password: 'trois mots faciles' };
let n = 0;
/** Un téléphone relié au compte. */
async function phone(first = false) {
  const db = await openLibrary(`sync-${++n}`);
  const raw = app.device();
  const { account } = await (await raw(first ? 'api/signup' : 'api/login', post(me))).json() as { account: { id: string } };
  await db.put('account', { id: account.id, email: me.email, cursor: 0, syncedAt: 0 }, 'me');
  const link = { cut: (_path: string, _init?: RequestInit) => false };
  const send: Send = async (path, init) => {
    if (link.cut(path, init)) throw new OfflineError();
    const res = await raw(path, init);
    if (!res.ok) throw new ApiError(res.status, ((await res.json()) as { error: string }).error);
    return res;
  };
  return { db, send, link, sync: () => syncBooks(db, send) };
}
const edit = async (db: Library, id: string, patch: Partial<Book>) => db.put('books', { ...(await db.get('books', id))!, updatedAt: Date.now(), ...patch });
const image = (text: string) => new Blob([text], { type: 'image/jpeg' });
const read = async (db: Library, id: string) => (await db.get('covers', id))?.text();
const a = make('Rue des Glycines', 'Odile Marchenoir', { id: 'a', coverAt: 5, isbn: '9782070360024' });

test('livre, photo, modification et suppression passent d’un téléphone à l’autre', async () => {
  const [one, two] = [await phone(true), await phone()];
  await one.db.put('books', a);
  await one.db.put('covers', image('photo'), 'a');
  expect(await hasUnsent(one.db)).toBe(true);
  await one.sync();
  expect(await hasUnsent(one.db)).toBe(false);
  expect(await two.sync()).toBe(true);
  const { coverAt, ...copy } = (await two.db.get('books', 'a'))!;
  expect({ ...copy, coverAt: 5 }).toEqual(a);
  expect(coverAt).toBeGreaterThan(5);
  expect(await read(two.db, 'a')).toBe('photo');
  // Rien de neuf : rien n'est renvoyé.
  expect(await two.sync()).toBe(false);
  expect(await hasUnsent(two.db)).toBe(false);

  await edit(two.db, 'a', { rating: 4, coverAt: null });
  await two.db.delete('covers', 'a');
  await two.sync();
  await one.sync();
  expect(await one.db.get('books', 'a')).toMatchObject({ rating: 4, coverAt: null });
  expect(await read(one.db, 'a')).toBeUndefined();

  await one.db.delete('books', 'a');
  await one.sync();
  await two.sync();
  expect(await two.db.getAll('books')).toEqual([]);
  expect(await two.db.getAll('sync')).toEqual([]);
});

test('deux téléphones hors connexion : les changements sont réunis', async () => {
  const [one, two] = [await phone(true), await phone()];
  await one.db.put('books', { ...a, coverAt: null, comment: 'Beau' });
  await one.sync();
  await two.sync();
  await edit(one.db, 'a', { shelf: 'lus', comment: 'Beau, un peu long' });
  await edit(two.db, 'a', { rating: 5, comment: 'À prêter', coverAt: 9 });
  await two.db.put('covers', image('nouvelle'), 'a');
  await one.sync();
  await two.sync();
  await one.sync();
  for (const { db } of [one, two]) {
    expect(await db.get('books', 'a')).toMatchObject({ shelf: 'lus', rating: 5, comment: 'Beau, un peu long\n\nÀ prêter' });
    expect(await read(db, 'a')).toBe('nouvelle');
    expect(await hasUnsent(db)).toBe(false);
  }
});

test('une fiche modifiée d’un côté et supprimée de l’autre est gardée', async () => {
  const [one, two] = [await phone(true), await phone()];
  await one.db.put('books', { ...a, coverAt: null });
  await one.db.put('books', make('Autre', '', { id: 'b' }));
  await one.sync();
  await two.sync();
  await one.db.delete('books', 'a');
  await edit(two.db, 'a', { rating: 3 });
  await edit(one.db, 'b', { rating: 2 });
  await two.db.delete('books', 'b');
  await one.sync();
  await two.sync();
  await one.sync();
  for (const { db } of [one, two]) expect((await db.getAll('books')).map((b) => [b.id, b.rating])).toEqual([['a', 3], ['b', 2]]);
});

test('première connexion : les livres des deux téléphones s’ajoutent, sans doublon d’ISBN', async () => {
  const [one, two] = [await phone(true), await phone()];
  await one.db.put('books', { ...a, coverAt: null, comment: 'Du premier' });
  await two.db.put('books', { ...a, id: 'z', rating: 4 });
  await two.db.put('covers', image('du second'), 'z');
  await two.db.put('books', make('Seulement ici', '', { id: 'c' }));
  await one.sync();
  await two.sync();
  await one.sync();
  for (const { db } of [one, two]) {
    expect((await db.getAll('books')).map((b) => b.id)).toEqual(['a', 'c']);
    expect(await db.get('books', 'a')).toMatchObject({ comment: 'Du premier', rating: 4 });
    expect(await read(db, 'a')).toBe('du second');
  }
});

test('coupures : ni perte, ni doublon, ni couverture effacée', async () => {
  const [one, two] = [await phone(true), await phone()];
  await one.db.put('books', a);
  await one.db.put('covers', image('photo'), 'a');
  // La réponse du serveur se perd après l'enregistrement.
  const send: Send = async (path, init) => {
    const res = await one.send(path, init);
    if (path === 'api/books') throw new OfflineError();
    return res;
  };
  await expect(syncBooks(one.db, send)).rejects.toThrow(OfflineError);
  await edit(one.db, 'a', { rating: 5 });
  await one.sync();
  two.link.cut = (path) => path.startsWith('api/covers');
  await expect(two.sync()).rejects.toThrow(OfflineError);
  expect(await two.db.getAll('books')).toEqual([]);
  two.link.cut = () => false;
  await two.sync();
  await one.sync();
  for (const { db } of [one, two]) {
    expect(await db.getAll('books')).toMatchObject([{ id: 'a', rating: 5 }]);
    expect(await read(db, 'a')).toBe('photo');
  }
});

test('serveur revenu à une ancienne copie : le téléphone lui rend ses livres', async () => {
  const one = await phone(true);
  for (let i = 0; i < 120; i++) await one.db.put('books', make(`Livre ${i}`, '', { id: `l${i}` }));
  await one.sync();
  await one.sync();
  app.db.exec('DELETE FROM books; UPDATE users SET rev = 0');
  await one.sync();
  expect(await one.db.count('books')).toBe(120);
  expect(app.db.prepare('SELECT count(*) AS n FROM books WHERE data IS NOT NULL').get()).toEqual({ n: 120 });
  const two = await phone();
  await two.sync();
  expect(await two.db.count('books')).toBe(120);
});

test('un changement fait pendant l’envoi repart au passage suivant', async () => {
  const one = await phone(true);
  await one.db.put('books', { ...a, coverAt: null });
  one.link.cut = (path, init) => {
    if (path === 'api/books' && init) void edit(one.db, 'a', { comment: 'frappe tardive' });
    return false;
  };
  await one.sync();
  await one.db.get('books', 'a');
  one.link.cut = () => false;
  expect(await hasUnsent(one.db)).toBe(true);
  await one.sync();
  const row = app.db.prepare('SELECT data FROM books').get() as { data: string };
  expect(JSON.parse(row.data)).toMatchObject({ comment: 'frappe tardive' });
});

test('une note effacée d’un côté reste effacée', () => {
  const base = make('A', '', { rating: 4, updatedAt: 1 });
  expect(mergeFields(base, { ...base, rating: null, updatedAt: 2 }, { ...base, title: 'B', updatedAt: 3 })).toMatchObject({ rating: null, title: 'B' });
});

test('un prêt passe d’un téléphone à l’autre, puis le livre est rendu', async () => {
  const [one, two] = [await phone(true), await phone()];
  await one.db.put('books', { ...a, coverAt: null });
  await one.sync();
  await two.sync();
  const lent = { to: 'Françoise', since: '2026-12-24' };
  await edit(one.db, 'a', { lent });
  await one.sync();
  await two.sync();
  expect(await two.db.get('books', 'a')).toMatchObject({ lent });
  await edit(two.db, 'a', { lent: null });
  await two.sync();
  await one.sync();
  expect(await one.db.get('books', 'a')).toMatchObject({ lent: null });
  for (const { db } of [one, two]) expect(await hasUnsent(db)).toBe(false);
});

test('une application pas encore à jour n’efface pas un prêt', async () => {
  const one = await phone(true);
  const lent = { to: 'Françoise', since: '2026-12-24' };
  await one.db.put('books', { ...a, coverAt: null, lent });
  await one.sync();
  // L'ancienne version renvoie la fiche sans le champ qu'elle ne connaît pas.
  const { rev, data } = app.db.prepare('SELECT rev, data FROM books').get() as { rev: number; data: string };
  const { lent: _, ...old } = JSON.parse(data) as Book;
  await one.send('api/books', post({ changes: [{ id: 'a', rev, book: { ...old, rating: 2 } }] }));
  await one.sync();
  expect(await one.db.get('books', 'a')).toMatchObject({ rating: 2, lent });
  expect(JSON.parse((app.db.prepare('SELECT data FROM books').get() as { data: string }).data)).toMatchObject({ rating: 2, lent });
  expect(await hasUnsent(one.db)).toBe(false);
});
