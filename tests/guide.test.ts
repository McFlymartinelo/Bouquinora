// @vitest-environment node
import fs from 'node:fs';
import { expect, test } from 'vitest';
import { boldParts, readGuide } from '../src/lib/guide';

test('le mode d’emploi : titres, étapes, listes et gras', () => {
  const [chapter] = readGuide('# Titre\r\n\r\n## Scanner\r\n\r\n1. Touchez **Ajouter**.\r\n2. Visez.\r\n\r\nC’est\r\nrangé.\r\n\r\n- un\r\n- deux\r\n');
  expect(chapter).toEqual({ title: 'Scanner', parts: [
    { kind: 'steps', items: ['Touchez **Ajouter**.', 'Visez.'] }, { kind: 'text', text: 'C’est rangé.' }, { kind: 'list', items: ['un', 'deux'] }] });
  expect(boldParts('Touchez **Ajouter**.')).toEqual(['Touchez ', 'Ajouter', '.']);
});
test('GUIDE.md ne contient que ce que l’application sait afficher', () => {
  const chapters = readGuide(fs.readFileSync('GUIDE.md', 'utf8'));
  expect(chapters[0]!.title).toMatch(/^Installer/);
  for (const text of chapters.flatMap(({ parts }) => parts.flatMap((part) => (part.kind === 'text' ? [part.text] : part.items)))) {
    expect(boldParts(text).length % 2, text).toBe(1);
    expect(text).not.toMatch(/[`[\]#|]|^\d+\. |^- /);
  }
});
