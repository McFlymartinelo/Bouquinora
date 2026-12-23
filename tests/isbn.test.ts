import { expect, test } from 'vitest';
import { looksLikeIsbn, parseIsbn, toIsbn10 } from '../src/lib/isbn';

test('accepte les ISBN à 13 chiffres, avec ou sans tirets', () => {
  expect(parseIsbn('9782072895098')).toBe('9782072895098');
  expect(parseIsbn('978-2-07-289509-8')).toBe('9782072895098');
  expect(parseIsbn(' ISBN : 978 2 07 289509 8 ')).toBe('9782072895098');
  expect(parseIsbn('ISBN-13 : 978-2-07-289509-8')).toBe('9782072895098');
  expect(parseIsbn('9791032305690')).toBe('9791032305690');
});
test('convertit les ISBN à 10 caractères, X compris', () => {
  expect(parseIsbn('2-07-036002-4')).toBe('9782070360024');
  expect(parseIsbn('207289509x')).toBe('9782072895098');
  expect(toIsbn10('9782070360024')).toBe('2070360024');
  expect(toIsbn10('9782072895098')).toBe('207289509X');
  expect(toIsbn10('9791032305690')).toBeNull();
});
test('refuse une clé fausse, un chiffre inversé et les autres codes-barres', () => {
  for (const code of ['9782072895099', '9782072895089', '2070360025', '3333297313544', '9790000000001', '9771234567898', '978207289509', '', 'bonjour'])
    expect(parseIsbn(code), code).toBeNull();
});
test('distingue un ISBN tapé d’un titre', () => {
  expect(looksLikeIsbn('978-2-07-289509-9')).toBe(true);
  expect(looksLikeIsbn('207289509X')).toBe(true);
  expect(looksLikeIsbn('1984')).toBe(false);
  expect(looksLikeIsbn('Vingt mille lieues sous les mers')).toBe(false);
});
