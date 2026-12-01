import { Sticker } from '@patrick91/stickers/react';

import { BACKEND, FRONTEND } from '../lib/catalog';
import type { Project } from '../lib/catalog';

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
