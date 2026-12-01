import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://mostafaabodee6-dev.github.io',
  base: '/code-to-motion',
  trailingSlash: 'ignore',
  output: 'static',
  build: { format: 'directory' },
  integrations: [react()],
  vite: {
    build: { assetsInlineLimit: 0 },
    plugins: [
      tailwindcss(),
      {
        name: 'cloudflare-react-dom-server',
        config(_config, { command }) {
          if (command === 'build') {
            return {
              resolve: {
                alias: [
                  { find: /^react-dom\/server$/, replacement: 'react-dom/server.node' },
                ],
              },
              ssr: { noExternal: ['react-dom'] },
            };
          }
        },
      },
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
    },
    ssr: {
      external: ['node:fs', 'node:path', 'node:url', 'node:stream'],
    },
  },
});
