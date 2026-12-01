import type { ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

// Built pages arrive pre-rendered (see prerender.mjs); the dev server sends an empty root.
export function render(app: ReactNode) {
  const root = document.getElementById('root')!;
  if (root.hasChildNodes()) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
