import { expect, test } from '@playwright/test';
import { addByHand, catalogues } from './outils';

test.use({ serviceWorkers: 'block' });

test('prêter un livre, le retrouver, corriger le nom, puis le récupérer', async ({ page }) => {
  await catalogues(page);
  await addByHand(page, 'Nana', 'Émile Zola', 'À lire');
  const sheet = page.getByRole('dialog', { name: 'À qui l’avez-vous prêté ?' });
  await page.getByRole('button', { name: 'Je l’ai prêté' }).click();
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(sheet.getByText('Écrivez le nom de la personne.')).toBeVisible();
  await sheet.getByLabel('Nom de la personne').fill('Francoise');
  await page.keyboard.press('Enter');
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: 'Corriger le nom' }).click();
  await sheet.getByLabel('Nom de la personne').fill('Françoise');
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { name: 'Prêté à Françoise' })).toBeVisible();

  await page.goto('./#/?q=francoise');
  await expect(page.locator('.list').getByText('Prêté à Françoise')).toBeVisible();
  await page.goto('./#/');
  await page.reload();
  await page.getByRole('link', { name: /^Mes prêts 1\slivre prêté/ }).click();
  await expect(page.getByText(/^Depuis le \d/)).toBeVisible();
  await page.getByRole('link', { name: /Nana/ }).click();
  await page.getByRole('button', { name: 'On me l’a rendu' }).click();
  await expect(page.getByText('Livre rendu')).toBeVisible();
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByText('Aucun livre prêté.')).toBeVisible();
  await page.goto('./#/');
  await expect(page.getByRole('link', { name: 'À lire' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Mes prêts/ })).toBeHidden();
});

test('un livre sur liseuse ne se prête pas', async ({ page }) => {
  await catalogues(page);
  await addByHand(page, 'Nana', 'Émile Zola', 'À lire');
  await expect(page.getByRole('button', { name: 'Je l’ai prêté' })).toBeVisible();
  await page.locator('.switch label', { hasText: 'Liseuse' }).click();
  await expect(page.getByRole('button', { name: 'Je l’ai prêté' })).toBeHidden();
});
