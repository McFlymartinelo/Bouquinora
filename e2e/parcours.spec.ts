import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { addByHand, catalogues } from './outils';

test.use({ serviceWorkers: 'block' });
test.beforeEach(({ page }) => catalogues(page));

test('recherche, choix de l’étagère, note, commentaire, rechargement', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Vos étagères vous attendent' })).toBeVisible();
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await page.getByRole('link', { name: /Chercher un livre/ }).click();
  await page.getByRole('searchbox').fill('anomalie');
  await page.getByRole('button', { name: 'Chercher', exact: true }).click();
  await page.getByRole('button', { name: /L'anomalie/ }).click();
  await expect(page.getByRole('heading', { name: 'C’est bien ce livre ?' })).toBeVisible();
  await expect(page.getByText('Roman, 332 pages')).toBeVisible();
  await page.getByRole('button', { name: /^En cours/ }).click();
  await expect(page.getByText('Livre ajouté à votre bibliothèque')).toBeVisible();
  await expect(page.locator('.hero .cover img')).toBeVisible();
  await expect(page.getByText('En juin 2021')).toBeVisible();

  // Le passage dans « Lus » propose, sans imposer.
  await page.locator('.switch label', { hasText: 'Lu' }).click();
  const sheet = page.getByRole('dialog', { name: 'Livre terminé !' });
  await expect(sheet).toBeVisible();
  await sheet.locator('.stars label').nth(3).click();
  await sheet.getByLabel('Mon commentaire').fill('Troublant, à prêter à Françoise');
  await sheet.getByRole('button', { name: 'C’est fait' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByLabel('Mon commentaire')).toHaveValue('Troublant, à prêter à Françoise');
  // Aucune attente : la dernière frappe ne doit pas être perdue.
  await page.getByLabel('Mon commentaire').pressSequentially(' !');
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('link', { name: /Lus 1 livre/ })).toBeVisible();

  await page.reload();
  await page.getByRole('link', { name: /L'anomalie/ }).click();
  await expect(page.getByLabel('Mon commentaire')).toHaveValue('Troublant, à prêter à Françoise !');
  await expect(page.getByText('4 sur 5', { exact: true })).toBeVisible();
  await expect(page.locator('.hero .cover img')).toBeVisible();
  await expect(page.getByLabel(/Terminé le/)).not.toHaveValue('');
  await page.getByRole('button', { name: 'Effacer la note' }).click();
  await expect(page.getByText('Pas de note')).toBeVisible();
  await page.locator('.switch label', { hasText: 'Liseuse' }).click();
  await page.reload();
  await expect(page.getByText('Pas de note')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Liseuse' })).toBeChecked();
});

test('ISBN tapé, doublons et livre introuvable', async ({ page }) => {
  await page.goto('./#/ajouter/chercher');
  const search = async (text: string) => {
    await page.getByRole('searchbox').fill(text);
    await page.getByRole('button', { name: 'Chercher', exact: true }).click();
  };
  await search('978-2-226-25701-8');
  await expect(page.getByRole('alert')).toContainText('Ce numéro contient une erreur');
  await search('978-2-226-25701-7');
  await page.getByRole('button', { name: /^À lire/ }).click();
  await expect(page.getByText('Livre ajouté à votre bibliothèque')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sapiens' })).toBeVisible();

  // Même ISBN : la fiche s'ouvre, rien n'est créé.
  await page.goto('./#/ajouter/isbn/9782226257017');
  await expect(page.getByRole('heading', { name: 'Vous avez déjà ce livre' })).toBeVisible();
  await expect(page.getByRole('button', { name: /l’ajouter/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Voir ma fiche' }).click();
  await expect(page.getByRole('heading', { name: 'Sapiens' })).toBeVisible();

  // Même titre, sans ISBN : prévenu, mais libre d'ajouter un autre livre.
  await page.goto('./#/ajouter/manuel');
  await page.getByLabel('Titre').fill('SAPIENS');
  await page.getByRole('button', { name: 'Choisir l’étagère' }).click();
  await expect(page.getByText('peut-être dans une autre édition')).toBeVisible();
  await page.getByRole('button', { name: 'Voir ma fiche' }).click();
  await page.goto('./#/');
  await expect(page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();

  await page.goto('./#/ajouter/isbn/9782070360024');
  await expect(page.getByRole('heading', { name: 'Ce livre n’est pas dans les catalogues' })).toBeVisible();
  await page.getByRole('link', { name: 'Remplir la fiche moi-même' }).click();
  await expect(page.getByLabel(/Numéro ISBN/)).toHaveValue('9782070360024');
});

test('saisie manuelle avec photo, retour sans rien perdre, modification', async ({ page }) => {
  await page.goto('./#/ajouter/manuel');
  await page.getByRole('button', { name: 'Choisir l’étagère' }).click();
  await expect(page.getByText('Écrivez le titre du livre.')).toBeVisible();
  await page.getByLabel('Titre').fill('Le Jardin de Suzel');
  await page.getByLabel(/^Auteur/).fill('Agathe Morvan, Paul Hesnard');
  await page.getByLabel('Prendre une photo').setInputFiles('public/icones/bouquinora-icon-512.png');
  await expect(page.locator('.photo .cover img')).toBeVisible();
  await page.getByRole('button', { name: 'Choisir l’étagère' }).click();
  await expect(page.getByRole('heading', { name: 'Où le ranger ?' })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Titre')).toHaveValue('Le Jardin de Suzel');
  await page.getByRole('button', { name: 'Choisir l’étagère' }).click();
  await page.getByRole('button', { name: /^Lus/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Plus tard' }).click();
  await expect(page.locator('.hero .cover img')).toBeVisible();
  await expect(page.getByLabel(/Terminé le/)).toHaveValue('');

  await page.getByRole('link', { name: 'Modifier les informations' }).click();
  await page.getByLabel('Titre').fill('Le Jardin de Suzanne');
  await page.getByLabel(/Nombre de pages/).fill('286');
  await page.getByLabel(/Résumé/).fill('Un jardin en Alsace.');
  await page.getByRole('button', { name: 'Retirer l’image' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { name: 'Le Jardin de Suzanne' })).toBeVisible();
  await expect(page.getByText('286 pages')).toBeVisible();
  await expect(page.locator('.hero .binding')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Un jardin en Alsace.')).toBeVisible();
});

test('bouton retour : panneaux, recherche et ajout', async ({ page }) => {
  await addByHand(page, 'Rue des Glycines', 'Odile Marchenoir', 'À lire');
  await page.goto('./');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('searchbox').fill('GLYC');
  await page.getByRole('link', { name: /Rue des Glycines/ }).click();
  await expect(page.getByRole('heading', { name: 'Étagère' }).or(page.getByText('Ma note'))).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('searchbox')).toHaveValue('GLYC');
  await page.goBack();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();

  // Après un ajout, le retour ne repasse pas par les étapes de l'ajout.
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await page.getByRole('link', { name: /Chercher un livre/ }).click();
  await page.getByRole('searchbox').fill('sapiens');
  await page.getByRole('button', { name: 'Chercher', exact: true }).click();
  await page.getByRole('button', { name: /Sapiens/ }).click();
  await page.goBack();
  await expect(page.getByText('1 livre proposé')).toBeVisible();
  await page.getByRole('button', { name: /Sapiens/ }).click();
  await page.getByRole('button', { name: /^Lus/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Plus tard' }).click();
  await expect(page.getByRole('heading', { name: 'Sapiens' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('link', { name: /Lus 1 livre/ })).toBeVisible();
});

test('étagère : tri mémorisé ; suppression confirmée', async ({ page }) => {
  await addByHand(page, 'Zoé au phare', 'Anne Abel', 'À lire');
  await addByHand(page, 'Le Bal', 'Yves Zola', 'À lire');
  await page.goto('./');
  await page.getByRole('link', { name: /À lire 2 livres/ }).click();
  const titles = page.locator('.grid b');
  await expect(titles).toHaveText(['Le Bal', 'Zoé au phare']);
  await page.getByLabel('Trier par').selectOption('Auteur');
  await expect(titles).toHaveText(['Zoé au phare', 'Le Bal']);
  await page.reload();
  await expect(titles).toHaveText(['Zoé au phare', 'Le Bal']);

  await page.getByRole('link', { name: /Le Bal/ }).click();
  await page.getByRole('button', { name: 'Supprimer ce livre' }).click();
  await page.getByRole('button', { name: 'Garder le livre' }).click();
  await expect(page.getByRole('heading', { name: 'Le Bal' })).toBeVisible();
  await page.getByRole('button', { name: 'Supprimer ce livre' }).click();
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(titles).toHaveText(['Zoé au phare']);
  await page.reload();
  await expect(titles).toHaveText(['Zoé au phare']);
});

test('sauvegarde, puis restauration sur un téléphone vide et sur une fiche changée', async ({ page, browser }, info) => {
  await page.goto('./#/ajouter/isbn/9782072895098');
  await page.getByRole('button', { name: /^À lire/ }).click();
  await expect(page.locator('.hero .cover img')).toBeVisible();
  await page.getByLabel('Mon commentaire').fill('Version de la copie');
  await expect(page.getByText('Commentaire enregistré')).toBeVisible();
  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('link', { name: /^Mes sauvegardes/ }).click();
  await expect(page.getByText('Aucune copie pour le moment')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Sauvegarder mes livres' }).click();
  const file = info.outputPath('copie.json');
  const saved = await download;
  expect(saved.suggestedFilename()).toMatch(/^bouquinora-\d{4}-\d\d-\d\d\.json$/);
  await saved.saveAs(file);
  expect(fs.readFileSync(file, 'utf8')).toContain('data:image/');
  await expect(page.getByText(/Dernière copie/)).toBeVisible();

  const context = await browser.newContext({ serviceWorkers: 'block' });
  const other = await context.newPage();
  await other.goto('./');
  await other.getByRole('link', { name: 'J’ai déjà une sauvegarde' }).click();
  await other.getByLabel('Choisir un fichier').setInputFiles({ name: 'photo.json', mimeType: 'application/json', buffer: Buffer.from('n’importe quoi') });
  await expect(other.getByRole('alert')).toContainText('n’est pas une sauvegarde Bouquinora');
  await other.getByLabel('Choisir un fichier').setInputFiles(file);
  await expect(other.getByText('1 livre à ajouter')).toBeVisible();
  await other.getByRole('button', { name: 'Ajouter 1 livre' }).click();
  await expect(other.getByText('C’est fait : 1 livre retrouvé.')).toBeVisible();
  await other.getByRole('link', { name: 'Mes livres' }).click();
  await other.getByRole('link', { name: /L'anomalie/ }).click();
  await expect(other.locator('.hero .cover img')).toBeVisible();
  await expect(other.getByLabel('Mon commentaire')).toHaveValue('Version de la copie');
  await context.close();

  // Sur le premier téléphone, le commentaire a changé depuis.
  await page.getByRole('link', { name: 'Mes livres' }).click();
  await page.getByRole('link', { name: /L'anomalie/ }).click();
  await page.getByLabel('Mon commentaire').fill('Version récente');
  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('link', { name: /^Mes sauvegardes/ }).click();
  await page.getByLabel('Choisir un fichier').setInputFiles(file);
  await expect(page.getByText('1 fiche différente')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Garder ce qui est sur le téléphone' })).toBeChecked();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await page.getByLabel('Choisir un fichier').setInputFiles(file);
  await page.getByRole('radio', { name: 'Remplacer par la copie' }).check();
  await page.getByRole('button', { name: 'Remplacer 1 fiche' }).click();
  await expect(page.getByText('C’est fait')).toBeVisible();
  await page.getByRole('link', { name: 'Mes livres' }).click();
  await page.getByRole('link', { name: /L'anomalie/ }).click();
  await expect(page.getByLabel('Mon commentaire')).toHaveValue('Version de la copie');
});

test('rappel de sauvegarde après 30 jours, reportable', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-01T10:00:00'));
  await addByHand(page, 'Rue des Glycines', 'Odile Marchenoir', 'À lire');
  await page.goto('./#/');
  await expect(page.getByText('Pensez à sauvegarder')).toBeHidden();
  await page.clock.setFixedTime(new Date('2026-11-05T10:00:00'));
  await page.reload();
  await expect(page.getByText('Pensez à sauvegarder')).toBeVisible();
  await page.getByRole('button', { name: 'Me le rappeler plus tard' }).click();
  await page.reload();
  await expect(page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();
  await expect(page.getByText('Pensez à sauvegarder')).toBeHidden();
});

test('thème : aperçu avec mes livres, choix gardé après rechargement', async ({ page }) => {
  await page.goto('./#/reglages/affichage');
  await expect(page.locator('.home-preview')).toContainText('Germinal');
  await addByHand(page, 'Bel-Ami', 'Guy de Maupassant', 'Lus');
  await page.goto('./#/reglages/affichage');
  await expect(page.locator('.home-preview')).toContainText('Bel-Ami');
  await expect(page.locator('.home-preview')).not.toContainText('Germinal');
  await page.locator('.theme-grid label', { hasText: 'Le jardin' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'jardin');
  await expect(page.locator('.theme-now')).toContainText('Une fleur par livre lu');
  await expect(page.locator('.home-preview .meadow')).toBeVisible();
  await expect(page.locator('.theme-check:visible')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Le jardin' })).toBeChecked();
  await page.getByRole('link', { name: 'Voir l’accueil' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mes livres' })).toBeAttached();
});

test('clair ou sombre et décors : le choix est gardé et passe avant le téléphone', async ({ page }) => {
  const html = page.locator('html');
  const back = () => html.evaluate((node) => getComputedStyle(node).getPropertyValue('--bg').trim());
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./#/reglages');
  await page.getByRole('link', { name: /^Clair ou sombre Comme le téléphone/ }).click();
  await expect(page.getByRole('group', { name: 'Clair ou sombre' })).toBeInViewport();
  const day = await back();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-nuit');
  expect(await back()).not.toBe(day);
  await page.locator('.modes label', { hasText: 'Toujours clair' }).click();
  await expect(html).not.toHaveAttribute('data-nuit');
  await page.reload();
  await expect(html).not.toHaveAttribute('data-nuit');
  expect(await back()).toBe(day);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.locator('.modes label', { hasText: 'Toujours sombre' }).click();
  await expect(html).toHaveAttribute('data-nuit');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const decor = page.getByRole('switch', { name: /^Décors animés/ });
  await page.locator('.theme-grid label', { hasText: 'Noël' }).click();
  const moving = () => page.locator('.home-preview .sleigh').evaluate((node) => getComputedStyle(node).animationName);
  expect(await moving()).toBe('traineau');
  await decor.click();
  await expect(decor).toHaveAttribute('aria-checked', 'false');
  expect(await moving()).toBe('none');
  await page.reload();
  await expect(decor).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('link', { name: /^Clair ou sombre Toujours sombre/ })).toBeVisible();
});

test('rappel coupé ; installation expliquée ou proposée par Chrome', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-01T10:00:00'));
  await addByHand(page, 'Rue des Glycines', 'Odile Marchenoir', 'À lire');
  await page.clock.setFixedTime(new Date('2026-11-05T10:00:00'));
  await page.goto('./#/');
  await page.reload();
  await page.getByRole('link', { name: 'Sauvegarder', exact: true }).click();
  const reminder = page.getByRole('switch', { name: /^Me le rappeler/ });
  await reminder.click();
  await expect(reminder).toHaveAttribute('aria-checked', 'false');
  await page.goto('./#/');
  await page.reload();
  await expect(page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();
  await expect(page.getByText('Pensez à sauvegarder')).toBeHidden();

  await page.goto('./#/reglages');
  const install = page.getByRole('button', { name: /^Installer Bouquinora/ });
  await install.click();
  await expect(page.getByRole('dialog')).toContainText('Ajouter à l\'écran d\'accueil');
  await page.getByRole('button', { name: 'J’ai compris' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => { document.title = 'proposée'; } });
    window.dispatchEvent(offer);
  });
  await install.click();
  await expect(page).toHaveTitle('proposée');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(install).toBeHidden();
});
