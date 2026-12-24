import type { Book, BookInfo } from './book';
import { parseIsbn } from './isbn';

/** Minuscules, sans accents ni ponctuation : « L'Été » devient « l ete ». */
export const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function searchBooks(books: Book[], query: string): Book[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const isbn = parseIsbn(query);
  return books
    .map((book) => {
      if (isbn && book.isbn === isbn) return { book, score: 0 };
      const title = fold(book.title);
      const all = `${title} ${fold(book.authors.join(' '))} ${fold(book.genres.join(' '))} ${book.isbn ?? ''} ${fold(book.lent?.to ?? '')}`;
      // La version sans espaces retrouve « lété » ou « letranger ».
      const tight = all.replaceAll(' ', '');
      if (!words.every((word) => all.includes(word) || (word.length > 2 && tight.includes(word)))) return null;
      return { book, score: title.startsWith(words.join(' ')) ? 1 : title.includes(words[0]!) ? 2 : 3 };
    })
    .filter((hit) => hit !== null)
    .sort((a, b) => a.score - b.score || byTitle(a.book, b.book))
    .map((hit) => hit.book);
}

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true, ignorePunctuation: true });
/** Classement de libraire : « Le Jardin » se range à J. */
const sortable = (title: string) => title.replace(/^(?:les?|la|une?|des)\s+|^l['’]\s*/i, '');
const surname = (book: Book) => book.authors[0]?.split(' ').slice(1).join(' ') || book.authors[0] || '';
const byTitle = (a: Book, b: Book) => collator.compare(sortable(a.title), sortable(b.title));

export const SORTS = { ajout: 'Date d’ajout', titre: 'Titre', auteur: 'Auteur', note: 'Note' } as const;
export type Sort = keyof typeof SORTS;

export function sortBooks(books: Book[], sort: Sort): Book[] {
  const last = Number.NEGATIVE_INFINITY;
  const compare: Record<Sort, (a: Book, b: Book) => number> = {
    ajout: (a, b) => b.addedAt - a.addedAt,
    titre: byTitle,
    // Les livres sans auteur vont à la fin.
    auteur: (a, b) => Number(!a.authors.length) - Number(!b.authors.length) || collator.compare(surname(a), surname(b)) || byTitle(a, b),
    note: (a, b) => (a.rating === b.rating ? 0 : (b.rating ?? last) - (a.rating ?? last)) || byTitle(a, b),
  };
  return [...books].sort(compare[sort]);
}

type Work = Pick<BookInfo, 'isbn' | 'title' | 'authors'>;

/** Même œuvre, même si l'édition ou la façon d'écrire le nom diffère. */
export function sameWork(a: Work, b: Work): boolean {
  const [mainA, subA] = titleParts(a.title);
  const [mainB, subB] = titleParts(b.title);
  const sameTitle = fold(a.title) === fold(b.title) || (mainA === mainB && (!subA || !subB));
  if (!sameTitle || !mainA) return false;
  const names = (work: Work) => new Set(work.authors.flatMap((name) => fold(name).split(' ')).filter((w) => w.length > 2));
  const [namesA, namesB] = [names(a), names(b)];
  return !namesA.size || !namesB.size || [...namesA].some((name) => namesB.has(name));
}
function titleParts(title: string): [string, string] {
  const [main = '', ...rest] = title.split(/\s*:\s+/);
  return [fold(main), fold(rest.join(' '))];
}

/** Livres prêtés, du plus ancien prêt au plus récent. */
export const lentBooks = (books: Book[]) =>
  books.filter((book) => book.lent).sort((a, b) => a.lent!.since.localeCompare(b.lent!.since) || byTitle(a, b));

export type Duplicate = { book: Book; exact: boolean };

/** `exact` : même ISBN. Sinon, même titre et même auteur, peut-être dans une autre édition. */
export function findDuplicate(books: Book[], info: Work): Duplicate | null {
  const exact = info.isbn && books.find((book) => book.isbn === info.isbn);
  if (exact) return { book: exact, exact: true };
  const similar = books.find((book) => sameWork(book, info));
  return similar ? { book: similar, exact: false } : null;
}
