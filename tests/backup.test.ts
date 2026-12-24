// @vitest-environment node
import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { applyImport, BackupError, createBackup, planImport, readBackup } from '../src/lib/backup';
import { type Library, openLibrary, UPGRADES } from '../src/lib/db';
import { needsBackup } from '../src/lib/store';
import { make } from './livres';

let count = 0;
const fresh = () => openLibrary(`test-${++count}`);
let db: Library;
beforeEach(async () => {
  db = await fresh();
});
// Octets de 0 à 255 : une photo n'est pas du texte.
const photo = (seed = 0) => new Blob([Uint8Array.from({ length: 70_000 }, (_, i) => (i + seed) % 256)], { type: 'image/jpeg' });
const bytes = async (blob?: Blob) => blob && [...new Uint8Array(await blob.arrayBuffer())];
const complete = make('L’Été « brûlant »\nœuvre 📚', 'Élise Tourvenel', {
  isbn: '9782070360024', shelf: 'lus', format: 'liseuse', rating: 4, comment: 'Très beau.\nÀ prêter à Françoise', finishedOn: '2026-08-12',
  genres: ['Roman'], pages: 286, summary: 'Un phare.', coverAt: 5, addedAt: 1000, updatedAt: 2000, fromCatalogue: true,
});
const read = async (source: Library) => readBackup(await (await createBackup(source)).text());

test('export puis import : tout revient à l’identique, photo comprise', async () => {
  await db.put('books', complete);
  await db.put('covers', photo(), complete.id);
  await db.put('books', make('Sans couverture'));
  const backup = await read(db);
  expect(backup).toMatchObject({ skipped: 0, books: { length: 2 } });

  const other = await fresh();
  const plan = await planImport(other, backup);
  expect([plan.added.length, plan.same, plan.different.length]).toEqual([2, 0, 0]);
  expect(await other.count('books')).toBe(0);
  expect(await applyImport(other, plan, false)).toBe(2);
  expect({ ...(await other.get('books', complete.id)), coverAt: 5 }).toEqual(complete);
  expect(await bytes(await other.get('covers', complete.id))).toEqual(await bytes(photo()));
  expect(await planImport(other, await read(db))).toMatchObject({ added: [], different: [], same: 2 });
});

test('un livre différent n’est remplacé qu’avec accord, et rien n’est supprimé', async () => {
  await db.put('books', complete);
  const backup = await read(db);
  await db.put('books', { ...complete, comment: 'Nouveau commentaire', rating: 5 });
  await db.put('books', make('Ajouté depuis'));
  const plan = await planImport(db, backup);
  expect([plan.added.length, plan.same, plan.different.length]).toEqual([0, 0, 1]);

  expect(await applyImport(db, plan, false)).toBe(0);
  expect(await db.get('books', complete.id)).toMatchObject({ comment: 'Nouveau commentaire', rating: 5 });
  expect(await applyImport(db, plan, true)).toBe(1);
  expect(await db.get('books', complete.id)).toMatchObject({ comment: complete.comment, rating: 4 });
  expect(await db.count('books')).toBe(2);
});

test('une photo changée compte comme une différence', async () => {
  await db.put('books', complete);
  await db.put('covers', photo(), complete.id);
  const backup = await read(db);
  await db.put('covers', photo(1), complete.id);
  expect((await planImport(db, backup)).different).toHaveLength(1);
});

test('le même ISBN saisi sur deux téléphones ne crée pas de doublon', async () => {
  const mine = make('L’Été', '', { isbn: complete.isbn });
  await db.put('books', mine);
  const other = await fresh();
  await other.put('books', complete);
  await other.put('books', { ...complete, id: 'copie' });
  const plan = await planImport(db, await read(other));
  expect([plan.added.length, plan.different.length, plan.same]).toEqual([0, 1, 1]);
  await applyImport(db, plan, true);
  expect((await db.getAll('books')).map((book) => [book.id, book.title])).toEqual([[mine.id, complete.title]]);
});

test('refuse un fichier étranger, abîmé ou trop récent', () => {
  for (const text of ['', 'bonjour', '{}', 'null', '[]', '{"app":"autre","format":1,"books":[]}', '{"app":"bouquinora","format":99,"books":[]}'])
    expect(() => readBackup(text), text).toThrow(BackupError);
});
test('met de côté les fiches illisibles et corrige les valeurs absurdes', () => {
  const books = [{ id: 'a', title: 'Valable', rating: 9, shelf: 'cave', pages: -2, isbn: '123', cover: 'javascript:alert(1)', authors: 'x', finishedOn: 'hier' }, { id: 'b' }, null, 4];
  const backup = readBackup(JSON.stringify({ app: 'bouquinora', format: 1, books }));
  expect(backup.skipped).toBe(3);
  expect(backup.books[0]).toMatchObject({ title: 'Valable', rating: null, shelf: 'a-lire', pages: null, isbn: null, cover: null, authors: [], finishedOn: null });
});

test('une mise à jour de la base garde les livres, et un échec ne change rien', async () => {
  const name = 'migration';
  const first = await openLibrary(name);
  await first.put('books', complete);
  first.close();

  await expect(openLibrary(name, [...UPGRADES, async (_db, tx) => {
    await tx.objectStore('books').clear();
    throw new Error('panne');
  }])).rejects.toThrow();
  const intact = await openLibrary(name);
  expect(await intact.get('books', complete.id)).toEqual(complete);
  intact.close();

  const next = await openLibrary(name, [...UPGRADES, async (_db, tx) => {
    for (const book of await tx.objectStore('books').getAll()) await tx.objectStore('books').put({ ...book, genres: [...book.genres, 'Nouveau'] });
  }]);
  expect(await next.get('books', complete.id)).toEqual({ ...complete, genres: ['Roman', 'Nouveau'] });
});

test('rappel : plus de 30 jours, seulement si quelque chose a changé', () => {
  const day = 86_400_000;
  const books = [make('Un', '', { addedAt: 0 })];
  const state = { books, changedAt: 5 * day, backupAt: 2 * day, reminderAt: 0, reminderOff: 0 };
  expect(needsBackup(state, 31 * day)).toBe(false);
  expect(needsBackup(state, 33 * day)).toBe(true);
  expect(needsBackup({ ...state, changedAt: day }, 90 * day)).toBe(false);
  expect(needsBackup({ ...state, backupAt: 0 }, 31 * day)).toBe(true);
  expect(needsBackup({ ...state, reminderAt: 40 * day }, 33 * day)).toBe(false);
  expect(needsBackup({ ...state, books: [] }, 90 * day)).toBe(false);
  expect(needsBackup({ ...state, reminderOff: 1 }, 90 * day)).toBe(false);
});

test('un prêt est sauvegardé, et une fiche d’avant les prêts n’est pas vue comme différente', async () => {
  const lent = { to: 'Françoise', since: '2026-12-24' };
  await db.put('books', { ...complete, coverAt: null, lent });
  const backup = await read(db);
  expect(backup.books[0]).toMatchObject({ lent });
  expect(await planImport(db, backup)).toMatchObject({ same: 1, different: [] });
  await db.put('books', { ...complete, coverAt: null, lent: null });
  const returned = await read(db);
  await db.put('books', { ...complete, coverAt: null });
  expect(await planImport(db, returned)).toMatchObject({ same: 1, different: [] });
  const raw = (value: unknown) => readBackup(JSON.stringify({ app: 'bouquinora', format: 1, books: [{ id: 'a', title: 'A', lent: value }] })).books[0]!.lent;
  for (const wrong of ['Paul', { to: ' ', since: '2026-12-24' }, { to: 'Paul', since: 'hier' }]) expect(raw(wrong)).toBeNull();
});
