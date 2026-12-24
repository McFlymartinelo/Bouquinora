import fs from 'node:fs';
import { expect, test } from '@playwright/test';

// Vrais catalogues, donc à la demande : RESEAU=1 npx playwright test reel
test.skip(!process.env.RESEAU, 'interroge la BnF et Open Library');
const BOOKS: [string, 'À lire' | 'En cours' | 'Lus'][] = [
  ['9782070360024', 'Lus'], ['9782070413119', 'Lus'], ['9782253006329', 'À lire'], ['9782226257017', 'En cours'], ['9782266320481', 'À lire'], ['9782290349229', 'Lus'],
  ['9782072895098', 'Lus'], ['9782330061258', 'À lire'], ['9782365692021', 'En cours'], ['9782413042679', 'À lire'],
];
test('ajoute de vrais livres par ISBN', async ({ page }, info) => {
  test.setTimeout(150_000);
  const lines: string[] = [];
  for (const [isbn, shelf] of BOOKS) {
    await page.goto(`./#/ajouter/isbn/${isbn}`);
    const choose = page.getByRole('button', { name: new RegExp(`^${shelf}`) });
    await choose.or(page.locator('.message')).first().waitFor({ timeout: 15_000 });
    if (!(await choose.isVisible())) {
      lines.push(`${isbn} : ${await page.locator('h1').innerText()}`);
      continue;
    }
    await page.locator('.found .ghost').waitFor({ state: 'detached', timeout: 20_000 });
    const start = await page.locator('.found').innerText();
    const cover = await page.locator('.found .cover img').count();
    await choose.click();
    await page.waitForURL(/#\/livre\//);
    const summary = await page.locator('.summary').count();
    lines.push(`${isbn} : ${start.replace(/\n+/g, ' | ')} | couverture ${cover ? 'oui' : 'non'} | résumé ${summary ? 'oui' : 'non'}`);
  }
  console.log(lines.join('\n'));
  await page.goto('./#/reglages/sauvegardes');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Sauvegarder mes/ }).click();
  await (await download).saveAs(process.env.COPIE ?? info.outputPath('copie.json'));
  expect(lines.filter((line) => line.includes('Internet ne répond pas'))).toEqual([]);
  expect(fs.existsSync(process.env.COPIE ?? info.outputPath('copie.json'))).toBe(true);
});

test('trouve de vrais livres par titre et auteur', async ({ page }) => {
  test.setTimeout(150_000);
  const lines: string[] = [];
  for (const query of ['camus étranger', 'sapiens', 'valérie perrin', "changer l'eau des fleurs", 'musso', 'le petit prince', 'astérix iris blanc', 'xqzwv introuvable']) {
    const time = Date.now();
    await page.goto(`./#/ajouter/chercher?${new URLSearchParams({ q: query })}`);
    await page.locator('p.soft[role=status], .message').first().waitFor({ timeout: 20_000 });
    lines.push(`« ${query} » (${Date.now() - time} ms) : ${(await page.locator('.list .row-text').allInnerTexts()).slice(0, 7).map((t) => t.replace(/\n+/g, ', ')).join(' ; ') || await page.locator('p.soft[role=status], .message').first().innerText()}`);
  }
  console.log(lines.join('\n'));
  expect(lines.filter((line) => line.includes('Internet ne répond pas'))).toEqual([]);
});
