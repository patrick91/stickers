// Runs in <head> on every page, before it paints.
(() => {
  const root = document.documentElement;
  // Pick the laptop on the home page: a MacBook on macOS and iOS, a Framework on Linux and
  // Android, a Surface on Windows. ?laptop= overrides it.
  const forced = new URLSearchParams(location.search).get('laptop');
  const os = `${navigator.userAgentData?.platform ?? navigator.platform} ${navigator.userAgent}`;
  root.dataset.laptop = ['mac', 'framework', 'surface'].includes(forced) ? forced
    : /Windows|Win32|Win64/.test(os) ? 'surface'
    : /Linux|X11|CrOS|Android/i.test(os) ? 'framework'
    : 'mac';

  // The home page's intro has a hand put the lid's stickers on (see home.ts). Hide their artwork before
  // the first paint so it doesn't show at home first; lab.css shows it anyway after a few seconds.
  if (location.pathname === '/' && 'WebGL2RenderingContext' in window
    && !matchMedia('(prefers-reduced-motion: reduce)').matches) root.dataset.intro = '';

  // A theme picked with the switch; otherwise the system's.
  const theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.theme-switch');
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const isDark = () => (root.dataset.theme ?? (system.matches ? 'dark' : 'light')) === 'dark';
    const sync = () => button.setAttribute('aria-pressed', String(isDark()));
    button.addEventListener('click', () => {
      const next = isDark() ? 'light' : 'dark';
      root.dataset.theme = next;
      localStorage.setItem('theme', next);
      sync();
    });
    system.addEventListener('change', sync);
    sync();
  });
})();
