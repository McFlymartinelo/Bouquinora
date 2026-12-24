import { expect, test } from 'vitest';
import { formatShort, today } from '../src/lib/book';
import { mainHue } from '../src/lib/hue';
import { christmasLine } from '../src/lib/noel';
import { shorten, tints } from '../src/ui/Shelves';

const fill = (count: number, ...rgb: number[]) => Array.from({ length: count }, () => [...rgb, 255]).flat();

test('la fiche prend la couleur dominante de la couverture', () => {
  expect(mainHue([...fill(80, 200, 20, 20), ...fill(20, 20, 20, 200)])).toBe(0);
  expect(mainHue([...fill(20, 200, 20, 20), ...fill(80, 20, 20, 200)])).toBe(240);
  expect(mainHue(fill(100, 128, 128, 130))).toBeNull();
});
test('un titre long est raccourci entre deux mots', () => {
  expect(shorten('Germinal', 26)).toBe('Germinal');
  expect(shorten('Vingt mille lieues sous les mers', 22)).toBe('Vingt mille lieues…');
  expect(shorten('Anticonstitutionnellement', 10)).toBe('Anticonsti…');
});
test('deux livres voisins n’ont jamais la même couleur', () => {
  expect(new Set(tints(['Nana', 'Nana'], 4)).size).toBe(2);
});
test('le tampon ne donne l’année que si elle est utile', () => {
  expect(formatShort(`${today().slice(0, 4)}-01-05`)).toBe('5 janv.');
  expect(formatShort('2019-01-05')).toBe('5 janv. 2019');
});
test('le ciel de Noël compte les jours', () => {
  expect(christmasLine('2026-12-20')).toBe('Noël dans 5\u00a0jours');
  expect(christmasLine('2026-12-23')).toBe('Noël dans 2\u00a0jours');
  expect(christmasLine('2026-12-24')).toBe('C’est le réveillon !');
  expect(christmasLine('2026-12-25')).toBe('Joyeux Noël !');
  expect(christmasLine('2026-12-31')).toBe('Bonnes fêtes !');
  expect(christmasLine('2027-01-02')).toBe('Noël dans 357\u00a0jours');
});
