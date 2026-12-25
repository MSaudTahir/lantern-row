import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // src/net/updates.js decides when: never during a game
      includeAssets: ['favicon.ico', 'favicon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        scope: '/',
        lang: 'en',
        categories: ['games', 'entertainment'],
        name: 'Third Set',
        short_name: 'Third Set',
        description: 'A quick card game for 2-5 players: finish three sets before anyone else',
        theme_color: '#22315a',
        background_color: '#16203a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // App shell only — this is a realtime multiplayer game, not offline-playable.
      // We just want it installable and to load its own shell instantly.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        // The drawings of each deck are kept the first time it is used, not all sixteen at install.
        globIgnores: ['assets/deck-*'],
        runtimeCaching: [{ urlPattern: /\/assets\/deck-/, handler: 'CacheFirst', options: { cacheName: 'decks', expiration: { maxEntries: 40 } } }],
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/^\/ws/, /^\/device/],
      },
    }),
  ],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared'),
    },
  },
  server: {
    fs: { allow: [path.resolve(__dirname, '..')] },
    proxy: {
      '/ws': { target: 'ws://localhost:3000', ws: true },
      '/device': 'http://localhost:3000',
    },
  },
  build: {
    outDir: process.env.CLIENT_DIST || 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: { chunkFileNames: ({ name, moduleIds }) => (moduleIds.some((id) => id.includes('/src/packs/')) ? `assets/deck-${name}-[hash].js` : 'assets/[name]-[hash].js') },
    },
  },
});
