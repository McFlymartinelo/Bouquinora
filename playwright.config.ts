import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

/** `ADRESSE` vise un serveur déjà lancé, par exemple le conteneur. */
const address = process.env.ADRESSE;
// Base jetable, partagée avec les essais qui lancent une commande du serveur.
process.env.E2E_DATA ??= fs.mkdtempSync(path.join(os.tmpdir(), 'bouquinora-e2e-'));

/** Essaie la version compilée dans le Chrome de l'ordinateur : lancer `npm run build` avant. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  expect: { timeout: 6_000 },
  workers: 10, fullyParallel: true,
  reporter: 'list',
  use: {
    channel: 'chrome', baseURL: address ?? 'http://localhost:4188', locale: 'fr-FR', timezoneId: 'Europe/Paris',
    // Largeur et hauteur du OnePlus Nord 4 dans Chrome, à peu près.
    viewport: { width: 412, height: 860 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, trace: 'retain-on-failure',
    // Les parcours n'attendent pas les scènes ; scenes.spec.ts et ecrans.spec.ts les jouent.
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: address ? undefined : { command: 'node server/index.ts', url: 'http://localhost:4188/api/status', env: { PORT: '4188', DATA_DIR: process.env.E2E_DATA, PUBLIC_URL: 'http://localhost:4188' }, reuseExistingServer: false },
});
