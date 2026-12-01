import { Sticker } from '@patrick91/stickers/react';

type Project = readonly [name: string, icon: string, border?: number];

const FRONTEND = [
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

const BACKEND = [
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

const TILTS = [-5, 3, -2, 4, 0] as const;

export function ProjectSheets() {
  return (
    <>
      <ProjectSheet title="Frontend & tooling" projects={FRONTEND}>
        UI libraries, build tools, and test runners. Peel off your favorite and make it part of the page.
      </ProjectSheet>
      <ProjectSheet title="Backend & APIs" projects={BACKEND}>
        Frameworks, runtimes, and databases for everything on the other side of the request.
      </ProjectSheet>
    </>
  );
}

function ProjectSheet({ title, children, projects }: {
  title: string;
  children: string;
  projects: readonly Project[];
}) {
  return (
    <section>
      <h2>{title}</h2>
      <p className="aside">{children}</p>
      <ul className="project-sheet" role="list">
        {projects.map(([name, icon, border = 6], index) => (
          <li key={icon}>
            <Sticker
              id={`project-${icon}`}
              src={`/stickers/projects/${icon}.svg`}
              width={108}
              height={108}
              rotate={TILTS[index % TILTS.length]}
              border={border}
              fillHoles
            />
            <span>{name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
