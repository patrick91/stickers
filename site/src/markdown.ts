import { MATERIALS } from './lib/catalog';
import { CREDITS } from './lib/credits';

// The Markdown versions of the pages, for AI agents, and the /llms.txt that lists them. prerender.mjs
// writes each next to its page's index.html, and worker.ts serves it to requests that ask for
// text/markdown. The docs page is the package README: it has every option and the full API reference,
// in every integration, where the page shows one framework at a time.

const SITE = 'https://stickers.patrick.wtf';

const home = `# Stickers you can peel

Peelable, draggable stickers for the web, from the \`@patrick91/stickers\` npm package. One WebGL2 engine draws them, with adapters for plain JavaScript, Web Components, React and Svelte.

\`\`\`sh
npm install @patrick91/stickers
\`\`\`

Each sticker is an ordinary element in the layout. It scrolls with the text, wraps with it and scales with its box. One shared canvas draws every sticker on the page, so adding more costs almost nothing. Any image with a transparent background works: the white die-cut border, the bevel, the shadow and the hit area are all worked out from its alpha channel. Without JavaScript or WebGL2, the artwork stays an ordinary image.

## Finishes

Each is a value of the \`finish\` option.

${MATERIALS.map(m => `- \`${m.finish}\`: ${m.name} (${m.note})`).join('\n')}

## More

- [Docs](${SITE}/docs/index.md): install, set up and the full API reference.
- [Sticker lab](${SITE}/lab/index.md): try settings on a sticker and copy its code.
- [Sticker credits](${SITE}/credits/index.md): where the artwork on this site comes from.

A project by [Patrick Arminio](https://patrick.wtf). The source is at https://github.com/patrick91/stickers.
`;

const lab = `# Sticker lab

An interactive page at ${SITE}/lab/ for people to try a sticker in their browser. They pick artwork or drop in their own SVG or PNG, tune its finish, cut, width, border, rotation and peel settings, then copy matching code for React, Svelte, Web Components or plain JavaScript. It needs a browser with WebGL2.

Every setting it offers is an option documented in the [docs](${SITE}/docs/index.md).
`;

const credits = `# Sticker credits

The stickers on the home page and in the docs that aren't drawn for this site, and where their artwork came from. The logos are trademarks of their owners and are shown to identify their projects.

${CREDITS.map(c => `- ${c.name}: [${c.source}](${c.href})`).join('\n')}
`;

const llms = `# Stickers you can peel

> Peelable, draggable stickers for the web: the \`@patrick91/stickers\` npm package, for plain JavaScript, Web Components, React and Svelte.

Every page on this site is also available as Markdown: add \`index.md\` to its URL, or request the page with an \`Accept: text/markdown\` header.

## Docs

- [Docs](${SITE}/docs/index.md): install, set up, every option and the full API reference.

## Optional

- [Home](${SITE}/index.md): what the stickers do and the finishes they come in.
- [Sticker lab](${SITE}/lab/index.md): an interactive page for trying settings in a browser.
- [Sticker credits](${SITE}/credits/index.md): where the artwork on this site comes from.
`;

// Paths relative to dist/. readme is packages/stickers/README.md.
export function agentFiles(readme: string): Record<string, string> {
  return {
    'index.md': home,
    'docs/index.md': readme,
    'lab/index.md': lab,
    'credits/index.md': credits,
    'llms.txt': llms,
  };
}
