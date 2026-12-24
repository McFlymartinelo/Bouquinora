import { type Book, plural } from './book';
import { fold } from './search';

/** Bilan de lecture et badges : tout est calculé à partir des livres, rien d'autre n'est enregistré. */

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const monthName = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

export const readBooks = (books: Book[]) => books.filter((book) => book.shelf === 'lus');
/** Du plus ancien au plus récent ; les livres sans date viennent d'abord. */
const inOrder = (books: Book[]) =>
  readBooks(books).sort((a, b) => (a.finishedOn ?? '').localeCompare(b.finishedOn ?? '') || a.addedAt - b.addedAt);

export interface Pile { name: string; label: string; books: Book[] }
export interface Summary { books: Book[]; pages: number; noPages: number; piles: Pile[]; loved: Book[]; authors: { name: string; count: number }[] }

/** Années où un livre a été terminé, la plus récente en premier. */
export const readingYears = (books: Book[]) =>
  [...new Set(readBooks(books).flatMap((book) => book.finishedOn?.slice(0, 4) ?? []))].sort().reverse();

/** `year` vide : depuis le début, livres sans date compris. */
export function summarize(all: Book[], year: string): Summary {
  const books = inOrder(all).filter((book) => !year || book.finishedOn?.startsWith(year));
  const within = (start: string) => books.filter((book) => book.finishedOn?.startsWith(start));
  const piles = year
    ? MONTHS.map((name, i) => ({ name, label: name.charAt(0).toUpperCase(), books: within(`${year}-${String(i + 1).padStart(2, '0')}`) }))
    : readingYears(all).reverse().map((name) => ({ name, label: name, books: within(name) }));
  const authors = new Map<string, { name: string; count: number }>();
  for (const book of books)
    for (const name of new Set(book.authors)) {
      const known = authors.get(fold(name));
      if (known) known.count++;
      else authors.set(fold(name), { name, count: 1 });
    }
  return {
    books, piles,
    pages: books.reduce((sum, book) => sum + (book.pages ?? 0), 0),
    noPages: books.filter((book) => !book.pages).length,
    loved: books.filter((book) => book.rating === 5).reverse(),
    authors: [...authors.values()].filter(({ count }) => count > 1).sort((a, b) => b.count - a.count).slice(0, 5),
  };
}

export type Series = 'mois' | 'total';
export const LEVELS: Record<Series, readonly number[]> = {
  mois: [2, 3, 5, 8, 12],
  total: [1, 5, 10, 25, 50, 75, 100, 150, 200, 300, 500, 1000],
};
export interface Badge {
  series: Series;
  level: number;
  /** Mois où le badge a été gagné (AAAA-MM), le plus récent en premier. Toujours vide pour le total. */
  months: string[];
}

/** Livres terminés dans chaque mois. Sans date, un livre ne compte que dans le total. */
function perMonth(books: Book[]) {
  const counts = new Map<string, number>();
  for (const { finishedOn } of readBooks(books)) if (finishedOn) counts.set(finishedOn.slice(0, 7), (counts.get(finishedOn.slice(0, 7)) ?? 0) + 1);
  return counts;
}

export function earnedBadges(books: Book[]): Badge[] {
  const months = [...perMonth(books)].sort(([a], [b]) => b.localeCompare(a));
  const total = readBooks(books).length;
  return [
    ...LEVELS.mois.map((level): Badge => ({ series: 'mois', level, months: months.filter(([, n]) => n >= level).map(([month]) => month) })).filter((badge) => badge.months.length),
    ...LEVELS.total.filter((level) => total >= level).map((level): Badge => ({ series: 'total', level, months: [] })),
  ];
}

/** Prochain badge de chaque série, avec le nombre de livres qu'il reste à lire. `day` : AAAA-MM-JJ. */
export function nextBadge(books: Book[], series: Series, day: string) {
  const month = perMonth(books).get(day.slice(0, 7)) ?? 0;
  const count = series === 'total' ? readBooks(books).length : month;
  const level = LEVELS[series].find((n) => n > count);
  return level ? { level, missing: level - count } : null;
}

/** Un badge du mois peut être regagné chaque mois : son nom contient le mois. */
const names = (books: Book[]) =>
  earnedBadges(books).flatMap(({ series, level, months }) => (series === 'total' ? [`total-${level}`] : months.map((month) => `mois-${level}-${month}`)));

export interface Won { id: string; series: Series; level: number; text: string }
/** Badges gagnés grâce à ce livre. */
export function wonWith(books: Book[], id: string): Won[] {
  const before = new Set(names(books.filter((book) => book.id !== id)));
  return names(books).filter((name) => !before.has(name)).map((name) => {
    const [series, level, ...month] = name.split('-') as [Series, string, ...string[]];
    const read = `${plural(Number(level), 'livre')} lu${Number(level) > 1 ? 's' : ''}`;
    return { id: name, series, level: Number(level), text: series === 'mois' ? `${read} en ${monthName(month.join('-'))}` : level === '1' ? 'Premier livre lu' : `${read} en tout` };
  });
}
