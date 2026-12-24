import { useEffect, useState, useSyncExternalStore } from 'react';
import { applyImport, type ImportPlan } from './backup';
import type { Book } from './book';
import { type Library, openLibrary } from './db';

interface State {
  status: 'loading' | 'ready' | 'error';
  books: Book[];
  changedAt: number;
  backupAt: number;
  reminderAt: number;
  /** 1 : le rappel de sauvegarde est coupé. */
  reminderOff: number;
  /** Une écriture a échoué : à signaler, rien ne doit se perdre en silence. */
  saveFailed: boolean;
}
let state: State = { status: 'loading', books: [], changedAt: 0, backupAt: 0, reminderAt: 0, reminderOff: 0, saveFailed: false };
let database: Promise<Library> | undefined;
export const library = () => (database ??= openLibrary());

const listeners = new Set<() => void>();
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
function publish(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((notify) => notify());
}
export const useLibrary = () => useSyncExternalStore(subscribe, () => state);
export const useBook = (id: string | undefined) => useLibrary().books.find((book) => book.id === id);

export async function reload() {
  try {
    const db = await library();
    const [books, changedAt = 0, backupAt = 0, reminderAt = 0, reminderOff = 0] = await Promise.all([
      db.getAll('books'), db.get('meta', 'changedAt'), db.get('meta', 'backupAt'), db.get('meta', 'reminderAt'), db.get('meta', 'reminderOff'),
    ]);
    publish({ status: 'ready', books, changedAt, backupAt, reminderAt, reminderOff });
  } catch (error) {
    console.error(error);
    publish({ status: 'error' });
  }
}

const replace = (book: Book) =>
  publish({ books: [...state.books.filter((b) => b.id !== book.id), book], changedAt: book.updatedAt });

const watchers = new Set<() => void>();
/** Appelé après chaque changement fait sur ce téléphone. */
export const onChange = (watch: () => void) => void watchers.add(watch);

async function guard<T>(work: () => Promise<T>): Promise<T> {
  try {
    const result = await work();
    if (state.saveFailed) publish({ saveFailed: false });
    watchers.forEach((watch) => watch());
    return result;
  } catch (error) {
    publish({ saveFailed: true });
    throw error;
  }
}

export const addBook = (book: Book) => guard(async () => {
  const tx = (await library()).transaction(['books', 'meta'], 'readwrite');
  await Promise.all([tx.objectStore('books').add(book), tx.objectStore('meta').put(book.updatedAt, 'changedAt'), tx.done]);
  replace(book);
  // Demande au téléphone de ne jamais effacer les livres pour gagner de la place.
  void navigator.storage?.persist?.().catch(() => false);
});

/** Relit la fiche avant d'écrire : deux fenêtres ouvertes ne s'effacent pas l'une l'autre. */
export const updateBook = (id: string, patch: Partial<Book>, cover?: Blob | null) => guard(async () => {
  const tx = (await library()).transaction(['books', 'covers', 'meta'], 'readwrite');
  const book = await tx.objectStore('books').get(id);
  if (!book) return;
  const now = Date.now();
  const next: Book = { ...book, ...patch, id, updatedAt: now };
  if (cover !== undefined) next.coverAt = cover ? now : null;
  await Promise.all([
    tx.objectStore('books').put(next),
    cover ? tx.objectStore('covers').put(cover, id) : cover === null ? tx.objectStore('covers').delete(id) : undefined,
    tx.objectStore('meta').put(now, 'changedAt'),
    tx.done,
  ]);
  replace(next);
});

export const deleteBook = (id: string) => guard(async () => {
  const now = Date.now();
  const tx = (await library()).transaction(['books', 'covers', 'meta'], 'readwrite');
  await Promise.all([tx.objectStore('books').delete(id), tx.objectStore('covers').delete(id),
    tx.objectStore('meta').put(now, 'changedAt'), tx.done]);
  publish({ books: state.books.filter((book) => book.id !== id), changedAt: now });
});

export const restore = (plan: ImportPlan, replaceDifferent: boolean) => guard(async () => {
  const count = await applyImport(await library(), plan, replaceDifferent);
  await reload();
  void navigator.storage?.persist?.().catch(() => false);
  return count;
});

async function setMeta(key: 'backupAt' | 'reminderAt' | 'reminderOff', value: number) {
  await (await library()).put('meta', value, key);
  publish({ [key]: value });
}
export const markBackup = (time: number) => setMeta('backupAt', time);
export const snoozeReminder = () => setMeta('reminderAt', Date.now() + 7 * DAY);
export const setReminder = (on: boolean) => setMeta('reminderOff', on ? 0 : 1);

const DAY = 86_400_000;
/** Vrai après 30 jours sans copie, si quelque chose a changé depuis. */
export function needsBackup(s: Pick<State, 'books' | 'changedAt' | 'backupAt' | 'reminderAt' | 'reminderOff'>, now = Date.now()) {
  if (s.reminderOff || !s.books.length || s.changedAt <= s.backupAt || now < s.reminderAt) return false;
  const since = s.backupAt || Math.min(...s.books.map((book) => book.addedAt));
  return now - since > 30 * DAY;
}

const urls = new Map<string, { at: number; url: Promise<string | null> }>();
/** Adresse locale de la couverture, gardée tant que l'image ne change pas. */
export function useCover(book: Pick<Book, 'id' | 'coverAt'>) {
  const { id, coverAt } = book;
  const [cover, setCover] = useState<{ key: string; url: string | null }>();
  const key = `${id}-${coverAt}`;
  useEffect(() => {
    if (!coverAt) return;
    let live = true;
    let entry = urls.get(id);
    if (entry?.at !== coverAt) {
      void entry?.url.then((old) => old && URL.revokeObjectURL(old));
      entry = { at: coverAt, url: library().then((db) => db.get('covers', id)).then((blob) => (blob ? URL.createObjectURL(blob) : null)).catch(() => null) };
      urls.set(id, entry);
    }
    void entry.url.then((url) => live && setCover({ key, url }));
    return () => {
      live = false;
    };
  }, [id, coverAt, key]);
  return coverAt && cover?.key === key ? cover.url : null;
}
