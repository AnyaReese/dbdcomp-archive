import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

import {previewAsk} from './scripts/preview-ask.mjs';

const base = '/dbdcomp-archive';
const proxy = {
  [`^${base}/__preview/chat$`]: {
    bypass: async (req,res) => {
      await previewAsk(req,res);
      return req.url;
    },
  },
  [`^${base}/__preview/ask$`]: {
    target: 'https://dbdcomp-archive-api.anyalin.workers.dev',
    changeOrigin: true,
    rewrite: () => '/api/ask',
    configure: (server) => server.on('proxyReq', (outgoing, incoming) => {
      const origin = incoming.headers.origin;
      if (origin === `http://${incoming.headers.host}` && /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin)) {
        outgoing.removeHeader('Origin');
      }
    }),
  },
};

export default defineConfig({
  site: 'https://anyareese.me',
  base,
  integrations: [sitemap({ filter: url => !url.endsWith('/ask/') })],
  vite: { server: { proxy }, preview: { proxy } },
});
