import type { StickerFinishName } from '@patrick91/stickers';
import { PeelSticker } from './PeelSticker';

// A closed laptop seen from above, covered the way laptops are. Positions and widths are
// percentages of the lid, so the whole arrangement scales with it.
type LidSticker = {
  id: string;
  src: string;
  width: number;
  height: number;
  alt: string;
  at: [left: number, top: number, size: number];
  rotate: number;
  finish?: StickerFinishName;
  border?: number;
  fillHoles?: boolean;
};

const LID_WIDTH = 1285; // matches the .hero max width (340mm) in lab.css
// The lid is tilted by .hero .laptop in lab.css. The canvas draws stickers upright, so they
// take the tilt as part of their own rotation.
const LID_TILT = -2.2;
const S = '/stickers';
const P = '/stickers/projects';

const STICKERS: LidSticker[] = [
  { id: 'lid-strawberry', src: `${S}/strawberry.svg`, width: 268, height: 320, alt: 'Strawberry GraphQL logo', at: [5, 7, 10], rotate: -12, finish: 'holo', border: 0 },
  { id: 'lid-fastapi', src: `${P}/fastapi-original.svg`, width: 108, height: 108, alt: 'FastAPI logo', at: [20, 13, 9], rotate: -5, border: 0 },
  { id: 'lid-svelte', src: `${P}/svelte-original.svg`, width: 108, height: 108, alt: 'Svelte logo', at: [53, 11, 8], rotate: 8, fillHoles: true },
  { id: 'patrick', src: `${S}/patrick-wtf.webp`, width: 1598, height: 364, alt: 'patrick.wtf', at: [8, 64, 46], rotate: -4 },
  { id: 'lid-planet', src: `${S}/planet.webp`, width: 840, height: 600, alt: 'Ringed planet', at: [8, 37, 18], rotate: 12 },
  { id: 'lid-django', src: `${P}/django-plain.svg`, width: 108, height: 108, alt: 'Django logo', at: [35, 6, 8], rotate: 4, fillHoles: true },
  { id: 'lid-foil', src: `${S}/patrick-wtf-foil.webp`, width: 1493, height: 384, alt: 'patrick.wtf on holographic foil', at: [52, 84, 27], rotate: 2, finish: 'holo' },
  { id: 'lid-nametag', src: `${S}/patrick-wtf-nametag.webp`, width: 840, height: 558, alt: 'Hello, my name is patrick.wtf', at: [62, 44, 19], rotate: -6, finish: 'matte', border: 5 },
  { id: 'lid-typescript', src: `${P}/typescript-original.svg`, width: 108, height: 108, alt: 'TypeScript logo', at: [43, 21, 7], rotate: -6 },
  { id: 'lid-vue', src: `${P}/vuejs-original.svg`, width: 108, height: 108, alt: 'Vue.js logo', at: [64, 27, 7], rotate: 10, fillHoles: true },
  { id: 'lid-seal', src: `${S}/seal.webp`, width: 660, height: 660, alt: 'Works on my machine, certified', at: [84, 42, 11], rotate: 8, border: 5 },
  { id: 'lid-floppy', src: `${S}/floppy.webp`, width: 600, height: 630, alt: 'Floppy disk labelled ctrl + S', at: [33, 49, 8], rotate: -8 },
  { id: 'lid-bolt', src: `${S}/bolt.webp`, width: 486, height: 810, alt: 'Lightning bolt', at: [88, 69, 5], rotate: 14 },
  { id: 'lid-react', src: `${P}/react-original.svg`, width: 108, height: 108, alt: 'React logo', at: [80, 81, 8], rotate: -7, fillHoles: true },
  { id: 'lid-postgresql', src: `${P}/postgresql-original.svg`, width: 108, height: 108, alt: 'PostgreSQL logo', at: [21, 84, 7], rotate: 6 },
  { id: 'lid-tailwind', src: `${P}/tailwindcss-original.svg`, width: 108, height: 108, alt: 'Tailwind CSS logo', at: [37, 85, 8], rotate: -4 },
  { id: 'lid-rust', src: `${P}/rust-original.svg`, width: 108, height: 108, alt: 'Rust logo', at: [72, 5, 10], rotate: 7, fillHoles: true },
  { id: 'lid-threejs', src: `${P}/threejs-original.svg`, width: 108, height: 108, alt: 'three.js logo', at: [86, 13, 9], rotate: -8, fillHoles: true },
  { id: 'lid-graphql', src: `${P}/graphql-plain.svg`, width: 108, height: 108, alt: 'GraphQL logo', at: [31, 36, 7], rotate: -10, fillHoles: true },
];

export function Laptop() {
  return (
    <div className="laptop">
      {/* Which laptop it is (MacBook, Framework, Surface) follows the visitor's OS:
          see data-laptop in public/page.js. The middle is left clear for its logo. */}
      <div className="lid" role="group" aria-label="A laptop lid covered in stickers">
        <span className="lid-logo" aria-hidden="true" />
        {STICKERS.map(({ at: [left, top, size], width, height, rotate, ...s }) => (
          <PeelSticker
            key={s.id}
            {...s}
            rotate={rotate + LID_TILT}
            // Texture size in CSS pixels at the lid's widest; the box itself scales with the lid.
            width={Math.round(size * LID_WIDTH / 100)}
            height={Math.round(size * LID_WIDTH / 100 * height / width)}
            style={{ position: 'absolute', left: `${left}%`, top: `${top}%`, width: `${size}%` }}
          />
        ))}
      </div>
    </div>
  );
}
