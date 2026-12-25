import { expect, type Page, test } from '@playwright/test';
import { addByHand, audit, catalogues } from './outils';

test.use({ serviceWorkers: 'block' });
type Spied = { sons: number; voix: number };
/** Nombre de bruits lancés depuis le dernier appel. */
const heard = (page: Page) => page.evaluate(() => {
  const spied = window as unknown as Spied;
  const count = spied.sons;
  spied.sons = 0;
  return count;
});

test('les sons de Noël : coupés au départ, puis de temps en temps', async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  await page.addInitScript(() => {
    // Le hasard est toujours favorable, sauf quand l'essai demande le contraire.
    const { random } = Math;
    Math.random = () => random() * 0.1 + ((window as unknown as { malchance?: boolean }).malchance ? 0.9 : 0);
    const spied = window as unknown as Spied;
    spied.sons = spied.voix = 0;
    const { start } = AudioScheduledSourceNode.prototype;
    for (const node of [AudioBufferSourceNode, OscillatorNode]) {
      const own = Object.hasOwn(node.prototype, 'start') ? node.prototype.start : start;
      node.prototype.start = function (this: AudioScheduledSourceNode, ...args: []) {
        spied.sons++;
        // Les bruits fabriqués tournent en boucle, la voix non.
        if (this instanceof AudioBufferSourceNode && !this.loop) spied.voix++;
        return own.apply(this as never, args);
      };
    }
  });
  await catalogues(page);
  await addByHand(page, 'Germinal', 'Émile Zola', 'À lire');
  await page.evaluate(() => localStorage.setItem('bouquinora-theme', 'noel'));
  await page.goto('./#/');
  await page.reload();
  const snow = page.getByRole('button', { name: 'Faire neiger' });
  await snow.click();
  await page.waitForTimeout(300);
  expect(await heard(page)).toBe(0);

  await page.goto('./#/reglages/affichage');
  const toggle = page.getByRole('switch', { name: /^Sons/ });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => heard(page)).toBeGreaterThan(0);
  await audit(page, 'réglage des sons');

  // Le choix est retenu, et l'ouverture de l'application reste silencieuse.
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(await heard(page)).toBe(0);
  await page.getByRole('link', { name: 'Mes livres' }).click();
  await expect.poll(() => heard(page)).toBeGreaterThan(0);
  await snow.click();
  await expect.poll(() => heard(page)).toBeGreaterThan(0);
  // Le père Noël rit dès le premier passage du traîneau.
  await expect.poll(() => page.evaluate(() => (window as unknown as Spied).voix)).toBe(1);
  await page.locator('#root').getByRole('link', { name: /Germinal/ }).click();
  await expect.poll(() => heard(page)).toBeGreaterThan(0);

  // Sans chance, aucun bruit : ni en changeant d'écran, ni au deuxième passage du traîneau.
  await page.evaluate(() => Object.assign(window, { malchance: true }));
  await page.goBack();
  await snow.click();
  await page.waitForTimeout(300);
  expect(await heard(page)).toBe(0);

  // Les autres thèmes restent silencieux.
  await page.evaluate(() => localStorage.setItem('bouquinora-theme', 'bois'));
  await page.reload();
  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.waitForTimeout(300);
  expect(await heard(page)).toBe(0);
});
