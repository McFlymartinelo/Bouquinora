import { type Book, type Loan, SHELVES, type Shelf } from './book';
import type { Library } from './db';
import { parseIsbn } from './isbn';
import { same as sameValue } from './merge';

/** Version du fichier. Si elle augmente, `readBackup` doit continuer à lire les anciennes. */
const FORMAT = 1;
type SavedBook = Book & { cover: string | null };
export class BackupError extends Error {}

export async function createBackup(db: Library, now = Date.now()): Promise<Blob> {
  const tx = db.transaction(['books', 'covers']);
  const [books, keys, blobs] = await Promise.all([
    tx.objectStore('books').getAll(), tx.objectStore('covers').getAllKeys(), tx.objectStore('covers').getAll(),
  ]);
  const covers = new Map(keys.map((key, i) => [key, blobs[i]!]));
  // Un livre par morceau : une grande bibliothèque ne forme jamais un seul texte géant.
  const parts: string[] = [`{"app":"bouquinora","format":${FORMAT},"exportedAt":${now},"books":[`];
  for (const [i, book] of books.entries()) {
    const blob = covers.get(book.id);
    parts.push(`${i ? ',' : ''}\n${JSON.stringify({ ...book, cover: blob ? await toDataUrl(blob) : null })}`);
  }
  parts.push('\n]}\n');
  return new Blob(parts, { type: 'application/json' });
}

export interface Backup {
  exportedAt: number | null;
  books: SavedBook[];
  /** Fiches abîmées, laissées de côté. */
  skipped: number;
}

export function readBackup(text: string): Backup {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('Ce fichier n’est pas une sauvegarde Bouquinora, ou il est abîmé. Choisissez un fichier dont le nom commence par « bouquinora ».');
  }
  if (data?.app !== 'bouquinora' || !Array.isArray(data.books) || typeof data.format !== 'number')
    throw new BackupError('Ce fichier n’est pas une sauvegarde Bouquinora. Choisissez un fichier dont le nom commence par « bouquinora ».');
  if (data.format > FORMAT)
    throw new BackupError('Cette sauvegarde vient d’une version plus récente. Fermez puis rouvrez Bouquinora avec internet, et réessayez.');
  const books = new Map<string, SavedBook>();
  let skipped = 0;
  for (const raw of data.books) {
    const book = cleanBook(raw);
    if (book) books.set(book.id, book);
    else skipped++;
  }
  return { exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : null, books: [...books.values()], skipped };
}

/** Ne garde que des valeurs attendues : le fichier a pu être modifié à la main. */
export function cleanBook(raw: unknown): SavedBook | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const list = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v !== '') : []);
  const time = (value: unknown) => (typeof value === 'number' && value > 0 && value < 8.64e15 ? value : null);
  const whole = (value: unknown, max: number) => (Number.isInteger(value) && (value as number) > 0 && (value as number) <= max ? (value as number) : null);
  if (!text(b.id) || !text(b.title).trim()) return null;
  const cover = /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(text(b.cover)) ? text(b.cover) : null;
  const addedAt = time(b.addedAt) ?? Date.now();
  const updatedAt = time(b.updatedAt) ?? addedAt;
  const day = (value: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(text(value)) && !Number.isNaN(Date.parse(text(value))) ? text(value) : null);
  const loan = (value: unknown): Loan | null => {
    const { to, since } = (value ?? {}) as Partial<Record<keyof Loan, unknown>>;
    const [name, start] = [text(to).trim(), day(since)];
    return name && start ? { to: name, since: start } : null;
  };
  return {
    id: text(b.id), isbn: parseIsbn(text(b.isbn)), title: text(b.title), authors: list(b.authors), summary: text(b.summary),
    pages: whole(b.pages, 100_000), genres: list(b.genres),
    shelf: SHELVES.includes(b.shelf as Shelf) ? (b.shelf as Shelf) : 'a-lire',
    format: b.format === 'liseuse' ? 'liseuse' : 'papier',
    finishedOn: day(b.finishedOn),
    rating: whole(b.rating, 5), comment: text(b.comment), ...(b.lent !== undefined && { lent: loan(b.lent) }),
    coverAt: cover ? (time(b.coverAt) ?? updatedAt) : null, fromCatalogue: b.fromCatalogue === true, addedAt, updatedAt, cover,
  };
}

export interface ImportPlan {
  added: SavedBook[];
  /** `localId` : la fiche du téléphone qui serait remplacée. */
  different: { localId: string; saved: SavedBook }[];
  same: number;
}

const COMPARED = ['isbn', 'title', 'authors', 'summary', 'pages', 'genres', 'shelf', 'format', 'finishedOn', 'rating', 'comment', 'lent'] as const;

/** Compare sans rien écrire. Les livres absents du fichier ne sont jamais concernés. */
export async function planImport(db: Library, backup: Backup): Promise<ImportPlan> {
  const tx = db.transaction(['books', 'covers']);
  const [local, keys, blobs] = await Promise.all([
    tx.objectStore('books').getAll(), tx.objectStore('covers').getAllKeys(), tx.objectStore('covers').getAll(),
  ]);
  const covers = new Map(keys.map((key, i) => [key, blobs[i]!]));
  const byId = new Map(local.map((book) => [book.id, book]));
  const byIsbn = new Map(local.filter((book) => book.isbn).map((book) => [book.isbn, book]));
  const matched = new Set<string>();
  const plan: ImportPlan = { added: [], different: [], same: 0 };
  // Les fiches de même origine d'abord, puis les rapprochements par ISBN.
  for (const saved of [...backup.books].sort((a, b) => Number(byId.has(b.id)) - Number(byId.has(a.id)))) {
    const mine = byId.get(saved.id) ?? (saved.isbn ? byIsbn.get(saved.isbn) : undefined);
    if (!mine) {
      plan.added.push(saved);
      if (saved.isbn) byIsbn.set(saved.isbn, saved);
      continue;
    }
    // Deux fiches du fichier pour un même livre : la première suffit.
    if (matched.has(mine.id) || !byId.has(mine.id)) {
      plan.same++;
      continue;
    }
    matched.add(mine.id);
    const blob = covers.get(mine.id);
    const same = COMPARED.every((key) => sameValue(mine[key], saved[key]))
      && (blob ? await toDataUrl(blob) : null) === saved.cover;
    if (same) plan.same++;
    else plan.different.push({ localId: mine.id, saved });
  }
  return plan;
}

/** Tout ou rien : si l'écriture échoue, la bibliothèque reste comme avant. */
export async function applyImport(db: Library, plan: ImportPlan, replaceDifferent: boolean): Promise<number> {
  const entries = [...plan.added.map((saved) => ({ localId: saved.id, saved })), ...(replaceDifferent ? plan.different : [])]
    .map(({ localId, saved: { cover, ...book } }) => ({ book: { ...book, id: localId }, blob: cover ? fromDataUrl(cover) : null }));
  if (!entries.length) return 0;
  const now = Date.now();
  const tx = db.transaction(['books', 'covers', 'meta'], 'readwrite');
  const covers = tx.objectStore('covers');
  await Promise.all([
    ...entries.flatMap(({ book, blob }) => [
      // Nouvelle date de couverture : l'image affichée est rafraîchie.
      tx.objectStore('books').put({ ...book, coverAt: blob ? now : null }),
      blob ? covers.put(blob, book.id) : covers.delete(book.id),
    ]),
    tx.objectStore('meta').put(now, 'changedAt'),
    tx.done,
  ]);
  return entries.length;
}

async function toDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(binary)}`;
}
function fromDataUrl(url: string): Blob {
  const [head = '', body = ''] = url.split(',');
  return new Blob([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) });
}
