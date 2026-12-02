import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isDesktopSingleFile = process.env.DESKTOP_SINGLEFILE === '1';

const desktopPwaStub = {
  name: 'desktop-pwa-stub',
  resolveId(id: string) {
    if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
    return null;
  },
  load(id: string) {
    if (id === '\0virtual:pwa-register') {
      return 'export function registerSW() { return () => Promise.resolve(); }';
    }
    return null;
  },
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(isDesktopSingleFile
      ? [desktopPwaStub, viteSingleFile()]
      : [
          VitePWA({
            registerType: 'autoUpdate',
            devOptions: {
              enabled: true,
              type: 'module',
            },
            includeAssets: [
              'labtools_icon.ico',
              'apple-touch-icon.png',
              'gil-portrait.jpg',
            ],
            manifest: {
              id: '/',
              start_url: '/',
              scope: '/',
              name: 'LabTools v4.92',
              short_name: 'LabTools',
              description:
                'Portable Laboratory Workflow Automation System for cruise ship photo labs.',
              theme_color: '#1C1E22',
              background_color: '#26282C',
              display: 'standalone',
              icons: [
                {
                  src: '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                  purpose: 'any',
                },
                {
                  src: '/pwa-512x512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'any',
                },
                {
                  src: '/pwa-maskable-512x512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff,woff2}'],
              globIgnores: ['**/assets/aistudio/**'],
            },
          }),
        ]),
  ],
  build: isDesktopSingleFile
    ? {
        assetsInlineLimit: 100000000,
        cssCodeSplit: false,
      }
    : undefined,
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: false,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
});
