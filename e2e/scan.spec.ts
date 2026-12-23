import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { writeBarcodeVideo } from './barcode-video';
import { catalogues } from './outils';

// Chrome lit cette vidéo à la place d'une caméra : tout est réel, sauf l'optique.
const video = path.join(os.tmpdir(), `bouquinora-${process.pid}.y4m`);
writeBarcodeVideo(video, '9782072895098');
process.on('exit', () => fs.rmSync(video, { force: true }));

test.use({ serviceWorkers: 'block', permissions: ['camera'], launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`] } });
test('lit le code, propose l’étagère, puis reconnaît le livre', async ({ page }) => {
    await catalogues(page);
    await page.goto('./');
    await page.getByRole('link', { name: 'Ajouter mon premier livre' }).click();
    await expect(page.getByRole('heading', { name: 'C’est bien ce livre ?' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: /^À lire/ }).click();
    await expect(page.getByRole('heading', { name: "L'anomalie" })).toBeVisible();
    await page.goBack();
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await page.getByRole('link', { name: /Scanner/ }).click();
    await expect(page.getByRole('heading', { name: 'Vous avez déjà ce livre' })).toBeVisible({ timeout: 15_000 });
    await page.goBack();
    await expect(page.getByRole('link', { name: /À lire 1 livre/ })).toBeVisible();
});

test('caméra refusée : explique et propose une autre voie', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('non', 'NotAllowedError'));
  });
  await page.goto('./#/ajouter/scanner');
  await expect(page.getByRole('heading', { name: 'La caméra est bloquée' })).toBeVisible();
  await page.getByRole('link', { name: 'Chercher par titre' }).click();
  await expect(page.getByRole('searchbox')).toBeVisible();
});
