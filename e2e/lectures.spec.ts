import { expect, test } from '@playwright/test';
import { addByHand, catalogues } from './outils';

test.use({ serviceWorkers: 'block' });

test('terminer des livres remplit le bilan et donne des badges', async ({ page }) => {
  await catalogues(page);
  await page.goto('./');
  await expect(page.getByRole('link', { name: /Mes lectures/ })).toBeHidden();
  const sheet = page.getByRole('dialog', { name: 'Livre terminé !' });
  const read = page.locator('.switch label', { hasText: /^Lu$/ });

  await addByHand(page, 'Nana', 'Émile Zola', 'En cours');
  await read.click();
  await expect(sheet.getByText('Nouveau badge !')).toBeVisible();
  await expect(sheet.getByText('Premier livre lu')).toBeVisible();
  await sheet.getByRole('button', { name: 'C’est fait' }).click();
  await expect(sheet).toBeHidden();

  await addByHand(page, 'Germinal', 'Émile Zola', 'En cours');
  await read.click();
  await expect(sheet.getByText(/^2\slivres lus en /)).toBeVisible();
  await sheet.getByRole('button', { name: 'C’est fait' }).click();
  await expect(sheet).toBeHidden();

  // Une fausse manœuvre ne fête pas deux fois le même badge.
  await page.locator('.switch label', { hasText: 'En cours' }).click();
  await read.click();
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText(/badge/)).toBeHidden();
  await sheet.getByRole('button', { name: 'C’est fait' }).click();

  await page.goto('./#/');
  await page.getByRole('link', { name: /Mes lectures 2\slivres en \d{4}, 2\sbadges/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mes lectures' })).toBeVisible();
  await expect(page.locator('.read-total')).toHaveText('2 livres lus');
  await expect(page.getByText('Encore 1 livre ce mois-ci pour gagner le badge « 3 livres ».')).toBeVisible();
  await expect(page.getByText('Encore 3 livres pour gagner le badge « 5 livres ».')).toBeVisible();
  await page.getByLabel('Année').selectOption('Toutes');
  await expect(page.getByRole('heading', { name: 'Année par année' })).toBeVisible();
});

test('une relecture prend la date du jour, une fausse manœuvre garde l’ancienne', async ({ page }) => {
  await catalogues(page);
  await addByHand(page, 'Nana', 'Émile Zola', 'Lus');
  const shelf = (name: string) => page.locator('.switch label', { hasText: new RegExp(`^${name}$`) });
  const done = page.getByRole('button', { name: 'C’est fait' });
  const date = page.getByLabel(/^Terminé le/);
  await done.click();
  await date.fill('2025-03-10');

  await shelf('En cours').click();
  await shelf('Lu').click();
  await done.click();
  await expect(date).toHaveValue('2025-03-10');

  await shelf('En cours').click();
  await expect(date).toBeHidden();
  const url = page.url();
  await page.goto('./#/');
  await expect(page.getByRole('heading', { level: 1, name: 'Mes livres' })).toBeAttached();
  await page.goto(url);
  await shelf('Lu').click();
  await done.click();
  const now = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'));
  await expect(date).toHaveValue(now);
});
