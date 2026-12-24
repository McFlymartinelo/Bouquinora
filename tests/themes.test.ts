// @vitest-environment node
import fs from 'node:fs';
import { expect, test } from 'vitest';

const css = fs.readFileSync('src/themes.css', 'utf8').replace(/\/\*[^]*?\*\//g, '');
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
};
/** Couleurs d'un thème : règles communes puis propres, claires puis sombres. */
function colors(theme: string, dark: boolean) {
  const result: Record<string, string> = {};
  const night = ':where([data-nuit], [data-nuit] *)';
  for (const selector of ['[data-theme]', `[data-theme='${theme}']`])
    for (const wanted of dark ? [selector, night + selector] : [selector])
      for (const [, name, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
        if (name!.trim() === wanted) for (const [, key, value] of body!.matchAll(/--([\w-]+):\s*(#[0-9A-F]{6})\b/gi)) result[key!] = value!;
  return result;
}

test('chaque thème a sa version sombre', () => {
  expect(colors('noel', true).bg).not.toBe(colors('noel', false).bg);
  expect(css.match(/:where\(\[data-nuit\]/g)).toHaveLength(10);
});
for (const theme of ['librairie', 'bois', 'page', 'lavande', 'salon', 'format', 'fichier', 'jardin', 'noel'])
  for (const dark of [false, true])
    test(`${theme}, ${dark ? 'sombre' : 'clair'} : contrastes suffisants`, () => {
      const c = colors(theme, dark);
      const check = (min: number, pairs: [string, string][]) => {
        for (const [front, back] of pairs) expect(contrast(c[front]!, c[back]!), `${front} sur ${back}`).toBeGreaterThanOrEqual(min);
      };
      check(4.5, [['ink', 'bg'], ['ink', 'card'], ['ink', 'sep'], ['soft', 'bg'], ['soft', 'card'], ['act', 'bg'], ['act', 'card'], ['act', 'sep'], ['on', 'act'], ['on', 'act-press'],
        ['a-lire', 'a-lire-fond'], ['en-cours', 'en-cours-fond'], ['lus', 'lus-fond'], ['en-cours', 'bg'], ['en-cours', 'card'], ['lus', 'bg'], ['lus', 'card']]);
      check(3, [['star', 'bg'], ['star', 'card'], ['line', 'bg'], ['line', 'card'], ['a-lire', 'bg']]);
    });
