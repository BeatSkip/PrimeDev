import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';
import { existsSync } from 'node:fs';

// Set VITE_BASE to '/' for a user/organisation page or '/<repo>/' for a
// GitHub Pages project page. CI sets it automatically from the repo name.
const base = process.env.VITE_BASE || '/';

// The emulator dock runs WasmPrime from public/emulator once
// `npm run emulator:sync` has copied it there, unless VITE_EMULATOR_URL says
// otherwise. It has to share PrimeDev's origin to connect over USB.
const emulatorBundle = fileURLToPath(new URL('./public/emulator/web/index.html', import.meta.url));
if (!process.env.VITE_EMULATOR_URL && existsSync(emulatorBundle)) {
  process.env.VITE_EMULATOR_URL = 'emulator/web/index.html';
}

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'],
      manifest: {
        name: 'PrimeDev — HP Prime workspace',
        short_name: 'PrimeDev',
        description:
          'A browser-native connectivity kit and IDE for the HP Prime. Browse apps, edit Python and PPL, and transfer files over WebHID.',
        id: './',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#070b11',
        theme_color: '#070b11',
        categories: ['developer', 'productivity', 'utilities'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
        shortcuts: [
          { name: 'Apps', url: './#/apps', description: 'Browse HP Prime applications' },
          { name: 'IDE', url: './#/ide', description: 'Open the code workspace' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,ico,webmanifest}'],
        // The emulator (17 MB with its firmware) is cached when first used.
        globIgnores: ['emulator/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/emulator\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/emulator/'),
            handler: 'NetworkFirst',
            options: { cacheName: 'emulator', networkTimeoutSeconds: 10 },
          },
        ],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    allowedHosts: true,
  },
  preview: { host: '0.0.0.0', allowedHosts: true },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
});
