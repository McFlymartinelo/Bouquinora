import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const icon = (name: string, size: number, purpose: 'any' | 'maskable' | 'monochrome') => ({
  src: `icones/bouquinora-${name}-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose,
});

export default defineConfig({
  // Chemins relatifs : le site marche à la racine d'un domaine comme dans un sous-dossier.
  base: './',
  plugins: [
    react(),
    VitePWA({
      // La nouvelle version attend la fermeture de l'application : aucune saisie n'est interrompue.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      manifest: {
        id: './', name: 'Bouquinora', short_name: 'Bouquinora', description: 'Ma bibliothèque personnelle',
        lang: 'fr', start_url: './', scope: './', display: 'standalone',
        background_color: '#FBF4E6', theme_color: '#FBF4E6',
        icons: [icon('icon', 192, 'any'), icon('icon', 512, 'any'), icon('icon-maskable', 192, 'maskable'),
          icon('icon-maskable', 512, 'maskable'), icon('icon-monochrome', 512, 'monochrome')],
      },
      workbox: {
        navigateFallbackDenylist: [/\/api\//],
        globPatterns: ['**/*.{html,js,css,svg,ttf,woff2,wasm,mp3}', 'icones/*.png'],
        maximumFileSizeToCacheInBytes: 3_000_000,
      },
    }),
  ],
  // `npm run dev` et `npm start` dans deux fenêtres.
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
});
