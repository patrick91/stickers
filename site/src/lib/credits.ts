// The stickers on the home page and the docs whose artwork comes from elsewhere, and where from.
export type Credit = { name: string; src: string; source: string; href: string; fillHoles?: boolean };

// Devicon v2.18.0 keeps each logo in a folder named after its first word.
const devicon = (name: string, icon: string): Credit => ({
  name, src: `/stickers/projects/${icon}.svg`, source: 'Devicon v2.18.0, MIT',
  href: `https://github.com/devicons/devicon/blob/v2.18.0/icons/${icon.split('-')[0]}/${icon}.svg`,
});

export const CREDITS: Credit[] = [
  { name: 'Strawberry GraphQL', src: '/stickers/strawberry.svg', source: "Strawberry GraphQL's logo", href: 'https://strawberry.rocks' },
  { ...devicon('Django', 'django-plain'), fillHoles: true },
  { name: 'FastAPI', src: '/stickers/projects/fastapi-original.svg', source: "The FastAPI project's teal vector logo", href: 'https://github.com/fastapi/fastapi/blob/f0a982fba97c78dc5390dacb63cdb8961f759144/docs/en/docs/img/logo-teal-vector.svg' },
  devicon('Astro', 'astro-original'),
  { ...devicon('GraphQL', 'graphql-plain'), fillHoles: true },
  devicon('JavaScript', 'javascript-original'),
  devicon('PostgreSQL', 'postgresql-original'),
  { ...devicon('React', 'react-original'), fillHoles: true },
  devicon('Next.js', 'nextjs-original'),
  { ...devicon('Rust', 'rust-original'), fillHoles: true },
  { ...devicon('Svelte', 'svelte-original'), fillHoles: true },
  devicon('Tailwind CSS', 'tailwindcss-original'),
  { ...devicon('three.js', 'threejs-original'), fillHoles: true },
  devicon('TypeScript', 'typescript-original'),
  devicon('Vite', 'vite-original'),
  { ...devicon('Vue.js', 'vuejs-original'), fillHoles: true },
  { name: 'Ghost', src: '/stickers/ghost.svg', source: "Microsoft's Fluent Emoji, flat style, MIT", href: 'https://github.com/microsoft/fluentui-emoji/tree/main/assets/Ghost' },
];
