import { ApiError, getJson, post, type Send } from './api';
import { cleanBook } from './backup';
import type { Book } from './book';
import type { Library, SyncRecord } from './db';
import { mergeFields, type RemoteBook, sameFields } from './merge';
import { shrinkImage } from './sources';

interface Item { id: string; rev: number; book: unknown }
const BATCH = 50;
/** Couverture à envoyer, quelle que soit sa date. */
const TO_SEND = -1;

/**
 * Met le téléphone et le compte au même niveau. Rien n'est noté pendant les modifications :
 * chaque fiche est comparée à sa dernière version commune, gardée dans `sync`.
 * Une interruption n'importe où est sans danger, l'essai suivant reprend.
 * Répond vrai si des livres ont changé sur le téléphone.
 */
export async function syncBooks(db: Library, send: Send): Promise<boolean> {
  let changed = false;
  for (let turn = 0; turn < 6; turn++) {
    changed = await pull(db, send) || changed;
    if (await push(db, send)) return changed;
  }
  // Un autre appareil écrit sans cesse : la suite au prochain passage.
  return changed;
}

export async function hasUnsent(db: Library): Promise<boolean> {
  const [books, records] = await Promise.all([db.getAll('books'), db.getAll('sync')]);
  const byId = new Map(records.map((record) => [record.id, record]));
  const ids = new Set(books.map((book) => book.id));
  return books.some((book) => isChanged(book, byId.get(book.id))) || records.some((record) => record.base && !ids.has(record.id));
}

const isChanged = (book: Book, record: SyncRecord | undefined) =>
  !record?.base || book.coverAt !== record.coverAt || !sameFields(book, record.base);

async function pull(db: Library, send: Send): Promise<boolean> {
  let changed = false;
  for (;;) {
    const account = await db.get('account', 'me');
    if (!account) return changed;
    const { items, head } = await getJson<{ items: Item[]; head: number }>(send(`api/books?since=${account.cursor}`));
    if (head < account.cursor) {
      // Le serveur a été remis à une copie plus ancienne : on recompare tout, sans rien effacer.
      const tx = db.transaction(['sync', 'account'], 'readwrite');
      await Promise.all([tx.objectStore('sync').clear(), tx.objectStore('account').put({ ...account, cursor: 0 }, 'me'), tx.done]);
      continue;
    }
    if (!items.length) return changed;
    for (const item of items) changed = await receive(db, send, item) || changed;
    await db.put('account', { ...account, cursor: items.at(-1)!.rev }, 'me');
  }
}

async function receive(db: Library, send: Send, { id, rev, book: raw }: Item): Promise<boolean> {
  const known = await db.get('sync', id);
  if (known && known.rev >= rev) return false;
  const remote = readRemote(id, raw);
  // Une fiche que cette version ne sait pas lire est laissée tranquille.
  if (raw && !remote) return false;
  // L'image d'abord : une écriture dans la base ne peut pas attendre internet.
  const blob = remote?.cover && remote.cover !== known?.base?.cover ? await download(send, remote.cover) : null;

  const tx = db.transaction(['books', 'covers', 'sync'], 'readwrite');
  const [books, covers, sync] = [tx.objectStore('books'), tx.objectStore('covers'), tx.objectStore('sync')];
  const done = tx.done;
  // Relue ici : la fiche a pu changer pendant le téléchargement.
  const [record, mine] = await Promise.all([sync.get(id), books.get(id)]);
  const finish = async (result: boolean) => {
    await done;
    return result;
  };

  if (!remote) {
    if (mine && isChanged(mine, record)) {
      // Supprimée ailleurs, mais modifiée ici : on la garde, elle repartira vers le compte.
      void sync.put({ id, rev, base: null, coverAt: null });
      return finish(false);
    }
    void books.delete(id);
    void covers.delete(id);
    void sync.delete(id);
    return finish(Boolean(mine));
  }
  if (!mine && record?.base && sameFields(remote, record.base) && remote.cover === record.base.cover) {
    // Supprimée ici, et rien de neuf ailleurs : la suppression reste à envoyer.
    void sync.put({ ...record, rev });
    return finish(false);
  }

  let local = mine;
  if (!local && !record && remote.isbn) {
    // Première connexion : le même livre a pu être ajouté des deux côtés.
    for (const other of await books.getAll())
      if (other.isbn === remote.isbn && !(await sync.get(other.id))) {
        local = other;
        const image = await covers.get(other.id);
        void books.delete(other.id);
        void covers.delete(other.id);
        if (image) void covers.put(image, id);
        break;
      }
  }

  const { cover, ...fields } = remote;
  const next: Book = local ? { ...mergeFields(record?.base ?? null, local, remote), id } : { ...fields, id, coverAt: null };
  const before = record?.coverAt ?? null;
  let coverAt = before;
  const touched = Boolean(local) && local!.coverAt !== before;
  const renewed = cover !== (record?.base?.cover ?? null);
  if (touched && (local!.coverAt || !renewed)) coverAt = renewed ? TO_SEND : before;
  else if (renewed || !local) {
    // Une image introuvable sur le serveur n'est pas une image retirée : `coverAt` reste égal des deux côtés.
    coverAt = blob ? Date.now() : null;
    next.coverAt = coverAt;
    if (blob) void covers.put(blob, id);
    else void covers.delete(id);
  }
  void books.put(next);
  void sync.put({ id, rev, base: remote, coverAt });
  return finish(true);
}

/** Répond faux si un autre appareil a écrit entre-temps : il faut relire avant de recommencer. */
async function push(db: Library, send: Send): Promise<boolean> {
  const [books, records] = await Promise.all([db.getAll('books'), db.getAll('sync')]);
  const byId = new Map(records.map((record) => [record.id, record]));
  const ids = new Set(books.map((book) => book.id));
  type Change = { id: string; rev: number; book: RemoteBook | null; coverAt: number | null };
  const changes: Change[] = records.filter((record) => record.base && !ids.has(record.id)).map(({ id, rev }) => ({ id, rev, book: null, coverAt: null }));
  for (const book of books) {
    const record = byId.get(book.id);
    if (!isChanged(book, record)) continue;
    const { coverAt, ...fields } = book;
    const keep = record?.base && coverAt === record.coverAt;
    const cover = keep ? record.base!.cover : coverAt ? await upload(db, send, book.id) : null;
    changes.push({ id: book.id, rev: record?.rev ?? 0, book: { ...fields, cover }, coverAt });
  }
  let complete = true;
  for (let i = 0; i < changes.length; i += BATCH) {
    const part = changes.slice(i, i + BATCH);
    const { saved, conflicts, missing } = await getJson<{ saved: { id: string; rev: number }[]; conflicts: string[]; missing: string[] }>(
      send('api/books', post({ changes: part.map(({ id, rev, book }) => ({ id, rev, book })) })));
    if (conflicts.length || missing.length) complete = false;
    const tx = db.transaction('sync', 'readwrite');
    for (const { id, rev } of saved) {
      const { book, coverAt } = part.find((change) => change.id === id)!;
      // La version envoyée, et non l'actuelle : une frappe arrivée depuis repartira au prochain passage.
      if (book) void tx.store.put({ id, rev, base: book, coverAt });
      else void tx.store.delete(id);
    }
    if (missing.length)
      // Image absente du serveur alors qu'on l'y croyait : elle sera renvoyée.
      for (const id of missing) {
        const record = byId.get(id);
        if (record) void tx.store.put({ ...record, coverAt: TO_SEND });
      }
    await tx.done;
  }
  return complete;
}

async function upload(db: Library, send: Send, id: string): Promise<string | null> {
  let blob = await db.get('covers', id);
  if (!blob) return null;
  if (blob.size > 1_000_000) blob = await shrinkImage(blob);
  const bytes = await blob.arrayBuffer();
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await send(`api/covers/${hash}`, { method: 'PUT', headers: { 'content-type': blob.type || 'image/jpeg' }, body: bytes });
  return hash;
}
async function download(send: Send, hash: string): Promise<Blob | null> {
  try {
    const res = await send(`api/covers/${hash}`);
    return new Blob([await res.arrayBuffer()], { type: res.headers.get('content-type') ?? 'image/jpeg' });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
function readRemote(id: string, raw: unknown): RemoteBook | null {
  const clean = raw && typeof raw === 'object' ? cleanBook({ ...raw, id, cover: null }) : null;
  if (!clean) return null;
  const { coverAt: _, ...book } = clean;
  const { cover } = raw as { cover?: unknown };
  return { ...book, cover: typeof cover === 'string' ? cover : null };
}
