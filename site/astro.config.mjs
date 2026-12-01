import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://stickers.patrick.wtf',
  integrations: [react()],
});
