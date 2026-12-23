import { execFileSync } from 'node:child_process';
import { type Browser, expect, test } from '@playwright/test';
import { addByHand, catalogues, logIn, PASSWORD, signUp, visitor } from './outils';

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await catalogues(page);
  await visitor(page);
});
async function otherPhone(browser: Browser) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await catalogues(page);
  await visitor(page);
  return { page, context };
}

test('les livres passent d’un téléphone à l’autre, même après une coupure', async ({ page, context, browser }) => {
  await page.goto('./#/ajouter/isbn/9782072895098');
  await page.getByRole('button', { name: /^À lire/ }).click();
  await expect(page.locator('.hero .cover img')).toBeVisible();
  const email = await signUp(page);

  const second = await otherPhone(browser);
  await second.page.goto('./');
  await second.page.getByRole('link', { name: 'J’ai déjà un compte' }).click();
  await logIn(second.page, email, 'mauvais mot de passe');
  await expect(second.page.getByRole('alert')).toContainText('n’est pas le bon');
  await second.page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await second.page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(second.page.getByText('Vous êtes connecté.')).toBeVisible();
  await second.page.getByRole('link', { name: 'Mes livres' }).click();
  await second.page.getByRole('link', { name: /L'anomalie/ }).click();
  await expect(second.page.locator('.hero .cover img')).toBeVisible();
  await second.page.locator('.stars label').nth(4).click();
  await expect(second.page.getByText('5 sur 5', { exact: true })).toBeVisible();

  // Coupure sur le premier téléphone : il continue, puis tout part tout seul.
  await context.setOffline(true);
  await page.goto('./#/');
  await page.getByRole('link', { name: /L'anomalie/ }).click();
  await page.getByLabel('Mon commentaire').fill('Écrit sans réseau');
  await expect(page.getByText('Commentaire enregistré')).toBeVisible();
  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByText(/Internet ne répond pas\. Vos changements sont gardés/)).toBeVisible();
  await second.page.getByRole('link', { name: 'Réglages' }).click();
  await second.page.waitForTimeout(2500);
  await context.setOffline(false);
  await expect(page.getByText(/Vos livres sont dans votre compte/)).toBeVisible();
  await page.getByRole('link', { name: 'Mes livres' }).click();
  await page.getByRole('link', { name: /L'anomalie/ }).click();
  await expect(page.getByText('5 sur 5', { exact: true })).toBeVisible();
  await second.page.reload();
  await second.page.getByRole('link', { name: 'Mes livres' }).click();
  await second.page.getByRole('link', { name: /L'anomalie/ }).click();
  await expect(second.page.getByLabel('Mon commentaire')).toHaveValue('Écrit sans réseau');
  await second.context.close();
});

test('déconnexion : les livres quittent le téléphone, puis reviennent', async ({ page, context }) => {
  await addByHand(page, 'Rue des Glycines', 'Odile Marchenoir', 'À lire');
  const email = await signUp(page);
  await page.getByRole('link', { name: 'Gérer mon compte' }).click();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await context.setOffline(true);
  await page.getByRole('dialog').getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('ne sont pas encore dans votre compte');
  await context.setOffline(false);
  await page.getByRole('dialog').getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByText('Vous êtes déconnecté. Vos livres sont dans votre compte.')).toBeVisible();
  await page.goto('./#/');
  await expect(page.getByRole('heading', { name: 'Vos étagères vous attendent' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Vos étagères vous attendent' })).toBeVisible();
  await logIn(page, email);
  await expect(page.getByText('Vous êtes connecté.')).toBeVisible();
  await page.goto('./#/');
  await expect(page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();
});

test('mot de passe changé, session fermée ailleurs, autre compte refusé, compte supprimé', async ({ page, browser }) => {
  await addByHand(page, 'Rue des Glycines', 'Odile Marchenoir', 'À lire');
  const email = await signUp(page);
  const second = await otherPhone(browser);
  await logIn(second.page, email);
  await expect(second.page.getByText('Vous êtes connecté.')).toBeVisible();
  await second.page.getByRole('link', { name: 'Gérer mon compte' }).click();
  await second.page.getByLabel('Mot de passe actuel').fill(PASSWORD);
  await second.page.getByLabel('Nouveau mot de passe').fill('un nouveau secret');
  await second.page.getByRole('button', { name: 'Changer' }).click();
  await expect(second.page.getByText('Votre mot de passe est changé.')).toBeVisible();

  await page.goto('./#/');
  await page.reload();
  await expect(page.getByText('Votre compte est déconnecté.')).toBeVisible();
  await expect(page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();
  await page.getByRole('link', { name: 'Se reconnecter' }).click();
  await expect(page.getByLabel('Adresse e-mail')).toHaveValue(email);

  // Les livres de ce compte ne partent pas dans celui d'un autre.
  const third = await otherPhone(browser);
  const stranger = await signUp(third.page);
  await logIn(page, stranger);
  await expect(page.getByRole('alert')).toContainText(email);
  await third.page.reload();
  await third.page.goto('./#/');
  await expect(third.page.getByRole('heading', { name: 'Vos étagères vous attendent' })).toBeVisible();
  await logIn(page, email, 'un nouveau secret');
  await expect(page.getByText('Vous êtes connecté.')).toBeVisible();

  await page.getByRole('link', { name: 'Gérer mon compte' }).click();
  await page.getByRole('button', { name: 'Supprimer mon compte' }).click();
  await page.getByRole('dialog').getByLabel('Mot de passe', { exact: true }).fill('un nouveau secret');
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer mon compte' }).click();
  await expect(page.getByText('Votre compte est supprimé.')).toBeVisible();
  await page.goto('./#/');
  await expect(page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();
  // Compte supprimé ailleurs : ce téléphone garde ses livres et n'est pas bloqué.
  await second.page.goto('./#/');
  await second.page.reload();
  await second.page.getByRole('link', { name: 'Se reconnecter' }).click();
  await second.page.getByRole('button', { name: 'Continuer sans compte' }).click();
  await expect(second.page.getByText('Vous utilisez Bouquinora sans compte.')).toBeVisible();
  await second.page.goto('./#/');
  await expect(second.page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();
  await second.context.close();
  await third.context.close();
});

test('mot de passe oublié, avec le lien créé par la commande du serveur', async ({ page, browser }) => {
  test.skip(Boolean(process.env.ADRESSE), 'demande un accès direct à la base');
  const email = await signUp(page);
  const out = execFileSync(process.execPath, ['server/admin.ts', 'mot-de-passe', email], { env: { ...process.env, DATA_DIR: process.env.E2E_DATA, PUBLIC_URL: 'http://localhost:4188' }, encoding: 'utf8' });
  const second = await otherPhone(browser);
  await second.page.goto(/http\S+/.exec(out)![0]);
  await second.page.getByLabel('Nouveau mot de passe').fill('un nouveau secret');
  await second.page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(second.page.getByText('Votre mot de passe est changé.')).toBeVisible();
  await expect(second.page.getByText(email)).toBeVisible();
  await second.context.close();
});
