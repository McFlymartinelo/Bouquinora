import { defineConfig } from '@playwright/test';

/** `ADRESSE` vise un serveur déjà lancé, par exemple le conteneur. */
const address = process.env.ADRESSE;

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
  },
  webServer: address ? undefined : { command: 'npx vite preview --port 4188 --strictPort', url: 'http://localhost:4188', reuseExistingServer: false },
});
