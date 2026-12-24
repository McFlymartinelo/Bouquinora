import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { addByHand, audit, catalogues, signUp, visitor } from './outils';

const DIR = process.env.CAPTURES;
const COPY = process.env.COPIE;
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'no-preference' } });

/** Chaque écran, dans chaque thème, en clair et en sombre, puis avec un texte doublé sur un écran étroit. */
for (const theme of ['librairie', 'bois', 'page', 'lavande', 'salon', 'format', 'fichier', 'jardin', 'noel'])
  for (const [mode, scheme, size, width] of [['clair', 'light', '100%', 412], ['sombre', 'dark', '100%', 412], ['200', 'light', '200%', 360]] as const)
    test(`${theme} ${mode}`, async ({ page }) => {
      test.setTimeout(90_000);
      await catalogues(page);
      await page.setViewportSize({ width, height: 860 });
      await page.emulateMedia({ colorScheme: scheme });
      await page.addInitScript(([id, percent]) => {
        localStorage.setItem('bouquinora-theme', id!);
        document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('font-size', percent!));
      }, [theme, size]);
      const see = async (name: string) => {
        await page.waitForTimeout(250);
        await expect(page.locator('.fx')).toHaveCount(0);
        if (DIR) await page.screenshot({ path: `${DIR}/${theme}-${mode}-${name}.png`, fullPage: ['fiche', 'accueil', 'lectures', 'reglages', 'restaurer', 'manuel', 'creer', 'connexion', 'reglages-compte', 'affichage', 'sauvegardes', 'a-propos', 'mode-emploi', 'compte', 'confidentialite'].includes(name) });
        await audit(page, name);
      };
      await page.goto('./');
      await see('vide');
      await page.goto('./#/lectures');
      await see('lectures-vide');
      if (COPY && fs.existsSync(COPY)) {
        await page.goto('./#/reglages/sauvegardes');
        await page.getByLabel('Choisir un fichier').setInputFiles(COPY);
        await see('restaurer');
        await page.getByRole('button', { name: /^Ajouter \d/ }).click();
        await expect(page.getByText('C’est fait')).toBeVisible();
      }
      await addByHand(page, 'Anticonstitutionnellement, ou les tribulations administratives', 'Marie-Bénédicte de La Rochefoucauld-Montbazon', 'Lus');
      await see('termine');
      await page.getByRole('dialog').locator('.stars label').nth(3).click();
      await page.getByRole('button', { name: 'C’est fait' }).click();
      await page.getByRole('button', { name: 'Je l’ai prêté' }).click();
      await page.getByLabel('Nom de la personne').fill('Marie-Bénédicte de La Rochefoucauld');
      await see('preter');
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await see('fiche');
      await page.getByRole('button', { name: 'Supprimer ce livre' }).click();
      await see('supprimer');
      await page.goto('./#/');
      await see('accueil');
      await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
      await see('ajouter');
      await page.goto('./#/?q=admin');
      await see('recherche');
      await page.goto('./#/lectures');
      await see('lectures');
      await page.goto('./#/prets');
      await see('prets');
      await page.goto('./#/etagere/lus');
      await see('etagere');
      await page.goto('./#/etagere/en-cours');
      await page.goto('./#/reglages');
      await see('reglages');
      await page.getByRole('button', { name: /^Installer Bouquinora/ }).click();
      await see('installer');
      for (const [name, url] of [['affichage', 'affichage'], ['sauvegardes', 'sauvegardes'], ['a-propos', 'a-propos'], ['mode-emploi', 'mode-emploi']]) {
        await page.goto(`./#/reglages/${url}`);
        if (name === 'mode-emploi') await page.locator('details').evaluateAll((all) => all.forEach((node) => node.toggleAttribute('open', true)));
        await see(name!);
      }
      for (const [name, url] of [['creer', 'compte/creer'], ['connexion', 'compte/connexion'], ['oublie', 'compte/oublie'], ['nouveau', 'compte/nouveau?code=x'], ['confidentialite', 'confidentialite']]) {
        await page.goto(`./#/${url}`);
        await see(name!);
      }
      await visitor(page);
      await page.goto('./#/compte/creer');
      await page.getByRole('button', { name: 'Créer mon compte' }).click();
      await expect(page.getByRole('alert')).toBeVisible();
      await see('erreur');
      await signUp(page);
      await see('reglages-compte');
      await page.getByRole('link', { name: /^Mon compte/ }).click();
      await see('compte');
      await page.getByRole('button', { name: 'Se déconnecter' }).click();
      await see('deconnexion');
      await page.goBack();
      await page.getByRole('button', { name: 'Supprimer mon compte' }).click();
      await see('supprimer-compte');
      await page.goto('./#/ajouter/chercher?q=sapiens');
      await expect(page.locator('.list')).toBeVisible();
      await see('chercher');
      await page.goto('./#/ajouter/isbn/9782072895098');
      await expect(page.getByRole('button', { name: /^Lus/ }).or(page.getByText('Vous avez déjà ce livre'))).toBeVisible();
      await see('trouve');
      await page.goto('./#/ajouter/isbn/9782749954820');
      await expect(page.getByText('dans les catalogues')).toBeVisible();
      await see('introuvable');
      await page.goto('./#/ajouter/manuel');
      await page.getByRole('button', { name: 'Choisir l’étagère' }).click();
      await see('manuel');
      await page.goto('./#/ajouter/scanner');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await see('scanner');
      await page.route(/^https:/, (route) => route.abort());
      await page.goto('./#/ajouter/isbn/9782070408504');
      await expect(page.getByRole('heading', { name: 'Internet ne répond pas' })).toBeVisible();
      await see('reseau');
    });
