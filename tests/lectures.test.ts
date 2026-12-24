import { expect, test } from 'vitest';
import { earnedBadges, nextBadge, readingYears, summarize, wonWith } from '../src/lib/reading';
import { make } from './livres';

const read = (title: string, finishedOn: string | null, extra = {}) => make(title, 'Émile Zola', { shelf: 'lus', finishedOn, pages: 100, ...extra });
const books = [
  read('Nana', '2026-03-02', { rating: 5 }), read('Germinal', '2026-03-20', { pages: null }), read('La Terre', '2026-04-01'),
  read('L’Argent', '2025-12-31', { authors: ['Emile Zola'] }), read('Le Rêve', null), make('Pas encore lu', 'Émile Zola', { finishedOn: '2026-03-05' }),
];
const badges = (list: typeof books) => earnedBadges(list).map(({ series, level, months }) => [series, level, ...months]);

test('le bilan d’une année ne compte que les livres lus et datés', () => {
  const year = summarize(books, '2026');
  expect(year).toMatchObject({ pages: 200, noPages: 1, authors: [{ name: 'Émile Zola', count: 3 }] });
  expect(year.books.map((book) => book.title)).toEqual(['Nana', 'Germinal', 'La Terre']);
  expect(year.piles.map((pile) => pile.books.length)).toEqual([0, 0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  expect(year.loved.map((book) => book.title)).toEqual(['Nana']);
  expect(readingYears(books)).toEqual(['2026', '2025']);
});
test('depuis le début, les livres sans date comptent dans le total', () => {
  const all = summarize(books, '');
  expect(all.books).toHaveLength(5);
  expect(all.piles.map(({ name, books }) => [name, books.length])).toEqual([['2025', 1], ['2026', 3]]);
  // Le même auteur, écrit avec ou sans accent.
  expect(all.authors).toEqual([expect.objectContaining({ count: 5 })]);
});
test('badges du mois et badges du total', () => {
  expect(badges([])).toEqual([]);
  expect(badges(books)).toEqual([['mois', 2, '2026-03'], ['total', 1], ['total', 5]]);
  expect(badges([...books, read('A', '2026-04-30')])[0]).toEqual(['mois', 2, '2026-04', '2026-03']);
});
test('le prochain badge repart de zéro chaque mois', () => {
  expect(nextBadge(books, 'mois', '2026-03-31')).toEqual({ level: 3, missing: 1 });
  expect(nextBadge(books, 'mois', '2026-05-01')).toEqual({ level: 2, missing: 2 });
  expect(nextBadge(books, 'total', '2026-05-01')).toEqual({ level: 10, missing: 5 });
  expect(nextBadge(Array.from({ length: 1000 }, (_, i) => read(`${i}`, null)), 'total', '2026-05-01')).toBeNull();
});
test('seuls les badges dus au livre terminé sont fêtés', () => {
  const texts = (title: string, list = books) => wonWith(list, list.find((book) => book.title === title)!.id).map(({ text }) => text.replaceAll('\u00a0', ' '));
  expect(texts('Germinal')).toEqual(['2 livres lus en mars 2026', '5 livres lus en tout']);
  expect(texts('Le Rêve')).toEqual(['5 livres lus en tout']);
  expect(texts('Pas encore lu')).toEqual([]);
  expect(texts('Nana', [books[0]!])).toEqual(['Premier livre lu']);
  // Un sixième livre, seul dans son mois, ne redonne rien.
  expect(texts('Seul', [...books, read('Seul', '2026-06-01')])).toEqual([]);
});
