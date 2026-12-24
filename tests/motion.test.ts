import { expect, test } from 'vitest';
import { moveBetween } from '../src/ui/motion';

test('seuls les passages entre une étagère et une fiche ont une scène', () => {
  expect(moveBetween('/', '/livre/a1')).toEqual({ kind: 'open', id: 'a1' });
  expect(moveBetween('/etagere/lus', '/livre/a1')).toEqual({ kind: 'open', id: 'a1' });
  expect(moveBetween('/livre/a1', '/')).toEqual({ kind: 'close', id: 'a1' });
  expect(moveBetween('/livre/a1', '/livre/a1/modifier')).toBeNull();
  expect(moveBetween('/livre/a1/modifier', '/livre/a1')).toBeNull();
  expect(moveBetween('/reglages', '/')).toBeNull();
});
