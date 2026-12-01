import type { StickerFinishName } from '@patrick91/stickers';

export type Project = readonly [name: string, icon: string, border?: number];

export const FRONTEND = [
  ['React', 'react-original'],
  ['Vue.js', 'vuejs-original'],
  ['Svelte', 'svelte-original'],
  ['Angular', 'angular-original', 8], // Join the four pieces on one backing.
  ['SolidJS', 'solidjs-original'],
  ['Astro', 'astro-original'],
  ['Next.js', 'nextjs-original'],
  ['Nuxt', 'nuxtjs-original'],
  ['Vite', 'vite-original'],
  ['Tailwind CSS', 'tailwindcss-original'],
  ['Storybook', 'storybook-original'],
  ['Playwright', 'playwright-original'],
  ['Vitest', 'vitest-original'],
  ['TypeScript', 'typescript-original'],
  ['Alpine.js', 'alpinejs-original'],
] as const satisfies readonly Project[];

export const BACKEND = [
  ['Django', 'django-plain'],
  ['Laravel', 'laravel-original'],
  ['FastAPI', 'fastapi-original'],
  ['Flask', 'flask-original-wordmark'],
  ['Ruby on Rails', 'rails-plain'],
  ['Phoenix', 'phoenix-original'],
  ['Express', 'express-original'],
  ['NestJS', 'nestjs-original'],
  ['Node.js', 'nodejs-original'],
  ['Deno', 'denojs-original'],
  ['Bun', 'bun-original'],
  ['GraphQL', 'graphql-plain'],
  ['htmx', 'htmx-original'],
  ['PostgreSQL', 'postgresql-original'],
  ['Redis', 'redis-original'],
] as const satisfies readonly Project[];

export const MATERIALS: { finish: StickerFinishName; name: string; note: string }[] = [
  { finish: 'gloss', name: 'Vinyl', note: 'white, gloss laminate' },
  { finish: 'holo', name: 'Holographic', note: 'colour that drifts as you move' },
  { finish: 'transparent', name: 'Transparent', note: 'clear film, the page shows through' },
  { finish: 'glitter', name: 'Glitter', note: 'coloured specks that wink' },
  { finish: 'mirror', name: 'Mirror', note: 'chrome that bends the room' },
  { finish: 'pixie', name: 'Pixie dust', note: 'fine shimmer over pastel bands' },
  { finish: 'brushed', name: 'Brushed aluminium', note: 'long grain, soft highlight' },
  { finish: 'prismatic', name: 'Prismatic', note: 'tiles of little facets' },
  { finish: 'reflective', name: 'Reflective', note: 'lights up under your cursor' },
  { finish: 'kraft', name: 'Kraft paper', note: 'brown, uncoated, flecked' },
  { finish: 'glow', name: 'Glow in the dark', note: 'glows green on a dark page' },
  { finish: 'matte', name: 'Matte', note: 'uncoated white paper' },
  { finish: 'low-tack', name: 'Low-tack vinyl', note: 'lifts easily, leaves no mark' },
  { finish: 'hi-tack', name: 'Hi-tack vinyl', note: 'clings, leaves more behind' },
];
