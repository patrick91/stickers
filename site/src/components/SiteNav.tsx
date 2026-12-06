import type { ReactNode } from 'react';

const HOME = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3.5 21 11M5.5 9v11h13V9" /><path d="M10 20v-6h4v6" /></svg>;
const PAGES: [href: string, label: ReactNode, name?: string][] = [['/', HOME, 'Home'], ['/docs/', 'Docs'], ['/lab/', 'Lab']];

// The header on every page: the same links beside the theme switch, with the page you're on marked.
export function SiteNav({ current }: { current: '/' | '/docs/' | '/lab/' | null }) {
  return (
    <nav className="site-nav" aria-label="Site">
      {PAGES.map(([href, label, name]) => (
        <a key={href} href={href} aria-label={name} aria-current={href === current ? 'page' : undefined}>{label}</a>
      ))}
    </nav>
  );
}
