import { expect, test } from 'vitest';
import { findDuplicate, lentBooks, sameWork, searchBooks, sortBooks } from '../src/lib/search';
import { make } from './livres';

const books = [
  make('L’Étranger', 'Albert Camus', { isbn: '9782070360024' }), make('Sœurs de façade', 'Léa Brissac'),
  make('L’été où tout a fondu', 'Tiffany McDaniel'), make('Ça raconte Sarah', 'Pauline Delabroy-Allard'), make('À l’est d’Éden', 'John Steinbeck'),
];
const titles = (query: string) => searchBooks(books, query).map((book) => book.title);

test('ignore accents, majuscules, ligatures et apostrophes', () => {
  for (const query of ['étranger', 'ETRANGER', 'letranger', "l'etranger", 'L’Étranger', 'camus etr'])
    expect(titles(query), query).toEqual(['L’Étranger']);
  expect(titles('soeurs')).toEqual(['Sœurs de façade']);
  expect(titles('SŒURS FACADE')).toEqual(['Sœurs de façade']);
  expect(titles('ca raconte')).toEqual(['Ça raconte Sarah']);
  expect(titles('delabroy allard')).toEqual(['Ça raconte Sarah']);
  expect(titles('EDEN')).toEqual(['À l’est d’Éden']);
  // Accents décomposés, comme les envoient certains claviers.
  expect(titles('e\u0301tranger')).toEqual(['L’Étranger']);
});
test('trouve par ISBN, à 13 ou 10 chiffres, et ne renvoie rien au hasard', () => {
  expect(titles('978-2-07-036002-4')).toEqual(['L’Étranger']);
  expect(titles('2070360024')).toEqual(['L’Étranger']);
  expect(titles('camus eden')).toEqual([]);
  expect(titles('  ')).toEqual([]);
});

test('doublon : même ISBN', () => {
  expect(findDuplicate(books, { isbn: '9782070360024', title: 'Autre', authors: [] })).toMatchObject({ exact: true, book: { title: 'L’Étranger' } });
});
test('doublon : même livre dans une autre édition ou écrit autrement', () => {
  expect(findDuplicate(books, { isbn: '9782072895098', title: "L'ETRANGER", authors: ['Camus, Albert'] })).toMatchObject({ exact: false });
  expect(findDuplicate(books, { isbn: null, title: 'soeurs de facade', authors: [] })).toMatchObject({ exact: false });
  expect(sameWork(make('Sapiens', 'Yuval Noah Harari'), make('Sapiens : une brève histoire de l’humanité', 'Yuval Noah Harari'))).toBe(true);
});
test('pas de faux doublon', () => {
  expect(findDuplicate(books, { isbn: null, title: 'L’Étranger', authors: ['Diana Gabaldon'] })).toBeNull();
  expect(sameWork(make('Dune, Tome 1', 'Frank Herbert'), make('Dune, Tome 2', 'Frank Herbert'))).toBe(false);
  expect(sameWork(make('Harry Potter : la coupe de feu', 'J. K. Rowling'), make('Harry Potter : l’ordre du Phénix', 'J. K. Rowling'))).toBe(false);
  expect(findDuplicate([], { isbn: null, title: '', authors: [] })).toBeNull();
});

test('trie par date, titre, auteur et note', () => {
  const list = [
    make('Le Zèbre', 'Alexandre Jardin', { addedAt: 1, rating: 2 }), make('Élan', 'Zoé Abel', { addedAt: 3 }),
    make('L’Arbre', '', { addedAt: 2, rating: 5 }),
  ];
  const order = (sort: Parameters<typeof sortBooks>[1]) => sortBooks(list, sort).map((book) => book.title);
  expect(order('ajout')).toEqual(['Élan', 'L’Arbre', 'Le Zèbre']);
  expect(order('titre')).toEqual(['L’Arbre', 'Élan', 'Le Zèbre']);
  expect(order('auteur')).toEqual(['Élan', 'Le Zèbre', 'L’Arbre']);
  expect(order('note')).toEqual(['L’Arbre', 'Le Zèbre', 'Élan']);
});

test('prêts : retrouvés par le nom, du plus ancien au plus récent', () => {
  const list = [
    make('Nana', 'Émile Zola', { lent: { to: 'Françoise', since: '2026-12-02' } }), make('Germinal', 'Émile Zola', { lent: { to: 'Paul', since: '2026-03-01' } }),
    make('La Curée', 'Émile Zola', { lent: null }), make('Le Rêve', 'Émile Zola'),
  ];
  expect(lentBooks(list).map((book) => book.title)).toEqual(['Germinal', 'Nana']);
  expect(searchBooks(list, 'francoise').map((book) => book.title)).toEqual(['Nana']);
});
