import { expect, type Page, test } from '@playwright/test';
import { addByHand, catalogues } from './outils';

test.use({ serviceWorkers: 'block' });
const SCENES = ['salon', 'format', 'fichier', 'jardin', 'librairie', 'bois', 'page', 'lavande'] as const;

/** Une bibliothèque de trois livres, puis l'accueil dans le thème voulu. */
async function start(page: Page, theme: string) {
  page.on('pageerror', (error) => {
    throw error;
  });
  await catalogues(page);
  await addByHand(page, 'Germinal', 'Émile Zola', 'À lire');
  await addByHand(page, 'Candide', 'Voltaire', 'À lire');
  await addByHand(page, 'Bel-Ami', 'Guy de Maupassant', 'En cours');
  await page.evaluate((id) => localStorage.setItem('bouquinora-theme', id), theme);
  await page.goto('./#/');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  // Retient les scènes jouées, trop brèves pour être attrapées à coup sûr.
  await page.evaluate(() => {
    const seen: string[] = ((window as unknown as { scenes: string[] }).scenes = []);
    new MutationObserver((records) => {
      for (const { addedNodes } of records) for (const node of addedNodes) if ((node as Element).classList?.contains('fx')) seen.push(location.hash.slice(1, 7));
    }).observe(document.body, { childList: true });
  });
}
const played = (page: Page) => page.evaluate(() => (window as unknown as { scenes: string[] }).scenes.length);
const settled = async (page: Page) => {
  await expect(page.locator('.fx')).toHaveCount(0, { timeout: 9000 });
  expect(await page.locator('#root [style*="visibility"]').count()).toBe(0);
};
const book = (page: Page, name: RegExp) => page.locator('#root').getByRole('link', { name });
const home = (page: Page) => page.locator('#root').getByRole('heading', { level: 1, name: 'Mes livres' });

for (const theme of SCENES)
  test(`${theme} : ouvrir, revenir avec le téléphone, finir`, async ({ page }) => {
    await start(page, theme);
    await settled(page);
    const before = await played(page);
    await book(page, /Bel-Ami/).click();
    await expect(page.locator('#root').getByRole('heading', { level: 1, name: 'Bel-Ami' })).toBeVisible();
    await settled(page);
    expect(await played(page)).toBeGreaterThan(before);
    const opened = await played(page);
    await page.goBack();
    await expect(home(page)).toBeAttached();
    await settled(page);
    expect(await played(page)).toBeGreaterThan(opened);

    await book(page, /Bel-Ami/).click();
    await settled(page);
    await page.locator('#root .switch label', { hasText: /^Lu$/ }).click();
    await page.getByRole('dialog').locator('.stars label').nth(3).click();
    await expect(page.getByRole('dialog').getByText('4 sur 5')).toBeVisible();
    const noted = await played(page);
    await page.getByRole('button', { name: 'C’est fait' }).click();
    await expect.poll(() => played(page)).toBeGreaterThan(noted);
    // Au salon, le livre va se ranger ; ailleurs, on reste sur la fiche.
    if (theme === 'salon') await expect(home(page)).toBeAttached();
    await settled(page);
    if (theme !== 'salon') {
      await expect(page.getByText('4 sur 5', { exact: true })).toBeVisible();
      await page.goBack();
    }
    await expect(page.locator('#root').getByRole('link', { name: /^Lus 1 livre/ })).toBeVisible();
    await settled(page);
  });

test('un appui passe la scène sans toucher la fiche cachée', async ({ page }) => {
  await start(page, 'jardin');
  await settled(page);
  const link = book(page, /Germinal/);
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect(page.locator('.fx.shield')).toHaveCount(1);
  // À l'endroit du choix de l'étagère, sur la fiche.
  for (const y of [420, 470, 520]) await page.touchscreen.tap(340, y);
  await settled(page);
  await expect(page.getByRole('radio', { name: 'À lire' })).toBeChecked();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('le bandeau du libraire suit la note', async ({ page }) => {
  await start(page, 'librairie');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await book(page, /Bel-Ami/).click();
  await expect(page.locator('.sign')).toHaveCount(0);
  await page.locator('#root .switch label', { hasText: /^Lu$/ }).click();
  await page.getByRole('button', { name: 'Plus tard' }).click();
  await expect(page.locator('.sign')).toHaveText('Lu');
  await page.locator('#root .stars label').nth(3).click();
  await expect(page.locator('.sign')).toHaveText('Lu et aimé');
});

test('le store de la librairie retient les appuis', async ({ page }) => {
  await start(page, 'librairie');
  await page.reload();
  await expect(page.locator('.fx.shield')).toHaveCount(1);
  await page.touchscreen.tap(80, 260);
  await settled(page);
  await expect(home(page)).toBeAttached();
});

test('décors coupés ou animations réduites : aucune scène, rien de caché', async ({ page }) => {
  await start(page, 'fichier');
  await settled(page);
  const before = await played(page);
  const finish = async (name: RegExp) => {
    await book(page, name).click();
    await page.locator('#root .switch label', { hasText: /^Lu$/ }).click();
    await page.getByRole('button', { name: 'Plus tard' }).click();
    await expect(page.locator('.stamp.big')).toBeVisible();
    await page.getByRole('button', { name: 'Retour' }).click();
    await expect(home(page)).toBeAttached();
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await finish(/Bel-Ami/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => document.documentElement.setAttribute('data-calme', ''));
  await finish(/Candide/);
  expect(await played(page)).toBe(before);
});

test('salon : la lampe et le chat répondent, la barre de recherche non', async ({ page }) => {
  await start(page, 'salon');
  await settled(page);
  await page.locator('.on-top svg').first().click();
  await expect(page.getByText('Miaou')).toBeVisible();
  await settled(page);
  const before = await played(page);
  await page.getByRole('searchbox').click();
  expect(await played(page)).toBe(before);
});

for (const theme of [...SCENES, 'noel'])
  test(`${theme} : le décor ne s'arrête jamais, sauf si on le coupe`, async ({ page }) => {
    await start(page, theme);
    await settled(page);
    /** Nombre de mouvements sans fin. */
    const living = () => page.evaluate(() => document.getAnimations().filter((one) => one.playState === 'running' && one.effect?.getTiming().iterations === Infinity).length);
    const everywhere = async (check: (count: number) => void) => {
      check(await living());
      await book(page, /Bel-Ami/).click();
      await expect(page.locator('#root').getByRole('heading', { level: 1, name: 'Bel-Ami' })).toBeVisible();
      await settled(page);
      check(await living());
      await page.goBack();
      await expect(home(page)).toBeAttached();
      await settled(page);
    };
    await everywhere((count) => expect(count).toBeGreaterThan(0));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await everywhere((count) => expect(count).toBe(0));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => document.documentElement.setAttribute('data-calme', ''));
    await everywhere((count) => expect(count).toBe(0));
  });
