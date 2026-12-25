import { expect, test } from '@playwright/test';
import { addByHand } from './outils';

test('installable, et entièrement utilisable sans réseau', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await addByHand(page, 'L’Heure empruntée', 'Hugo Lestrade', 'En cours');
  const client = await context.newCDPSession(page);
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
  // Seul reproche admis : la fenêtre d'essai est en navigation privée.
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);

  await context.setOffline(true);
  await page.goto('./');
  await page.reload();
  await page.getByRole('searchbox').fill('heure');
  await page.getByRole('link', { name: /L’Heure empruntée/ }).click();
  await page.getByLabel('Mon commentaire').fill('Écrit sans réseau');
  await page.locator('.stars label').nth(4).click();
  await expect(page.getByText('Commentaire enregistré')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Mon commentaire')).toHaveValue('Écrit sans réseau');
  await expect(page.getByText('5 sur 5', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.fonts.check('16px "Young Serif"'))).toBe(true);

  await page.goto('./#/ajouter/isbn/9782072895098');
  await expect(page.getByRole('heading', { name: 'Internet ne répond pas' })).toBeVisible();
  await addByHand(page, 'Ajouté sans réseau', '', 'À lire');
  // Le lecteur de code-barres de secours et la voix du père Noël sont eux aussi gardés sur le téléphone.
  const kept = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (key) => (await (await caches.open(key)).keys()).map((r) => r.url)))).flat());
  for (const type of ['.wasm', '.mp3']) expect(kept.filter((url) => url.includes(type))).toHaveLength(1);
});
