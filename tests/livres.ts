import { type Book, newBook } from '../src/lib/book';

export const make = (title: string, author = '', extra: Partial<Book> = {}): Book => ({
  ...newBook({ title, authors: author ? [author] : [], isbn: null, summary: '', pages: null, genres: [] }, 'a-lire'), ...extra,
});
