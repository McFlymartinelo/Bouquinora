import { expect, test } from 'vitest';
import { isSoundOn } from '../src/theme';
import { arrivalSound } from '../src/ui/sounds';

test('chaque écran a son bruit à Noël', () => {
  const books = [{ id: 'a', shelf: 'a-lire' }, { id: 'b', shelf: 'en-cours' }, { id: 'c', shelf: 'lus' }] as const;
  const sound = (path: string) => arrivalSound(path, [...books]);
  expect(['/livre/a', '/livre/b', '/livre/c', '/livre/inconnu', '/livre/a/modifier', '/'].map(sound)).toEqual(['papier', 'feu', 'pas', 'pas', 'pas', 'pas']);
});
test('les sons sont coupés au départ', () => {
  expect(isSoundOn()).toBe(false);
});
