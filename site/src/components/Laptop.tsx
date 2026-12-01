import { Sticker } from '@patrick91/stickers/react';
import type { StickerFinishName } from '@patrick91/stickers';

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
  { id: 'lid-swiss-red', src: `${S}/patrick-wtf-swiss-red.png`, width: 900, height: 1200, alt: 'patrick.wtf, red Swiss poster', at: [4, 5, 13], rotate: -7 },
  { id: 'lid-terminal', src: `${S}/patrick-wtf-terminal.png`, width: 1212, height: 450, alt: 'patrick.wtf in a terminal', at: [20, 6, 28], rotate: 3 },
  { id: 'lid-arcs', src: `${S}/patrick-wtf-swiss-arcs.png`, width: 960, height: 960, alt: 'patrick.wtf, Swiss arcs', at: [51, 4, 15], rotate: 0 },
  { id: 'lid-burst', src: `${S}/patrick-wtf-burst.png`, width: 1200, height: 930, alt: 'Patrick WTF comic burst', at: [71, 3, 22], rotate: 9 },
  { id: 'lid-strawberry', src: `${S}/strawberry.svg`, width: 268, height: 320, alt: 'Strawberry GraphQL logo', at: [4, 40, 9], rotate: -12, finish: 'holo' },
  { id: 'lid-fastapi', src: `${P}/fastapi-original.svg`, width: 108, height: 108, alt: 'FastAPI logo', at: [19, 28, 8], rotate: -5, fillHoles: true },
  { id: 'lid-dots', src: `${S}/patrick-wtf-swiss-dots.png`, width: 900, height: 1032, alt: 'patrick.wtf, Swiss dots', at: [86, 31, 10], rotate: 5 },
  { id: 'lid-svelte', src: `${P}/svelte-original.svg`, width: 108, height: 108, alt: 'Svelte logo', at: [68, 30, 8], rotate: 8, fillHoles: true },
  { id: 'patrick', src: `${S}/patrick-wtf.png`, width: 1598, height: 364, alt: 'patrick.wtf', at: [8, 64, 46], rotate: -4 },
  { id: 'lid-planet', src: `${S}/planet.png`, width: 840, height: 600, alt: 'Ringed planet', at: [17, 42, 17], rotate: 12 },
  { id: 'lid-stacked', src: `${S}/patrick-wtf-stacked.png`, width: 1000, height: 530, alt: 'patrick.wtf, stacked', at: [25, 81, 19], rotate: -9 },
  { id: 'lid-django', src: `${P}/django-plain.svg`, width: 108, height: 108, alt: 'Django logo', at: [33, 29, 8], rotate: 4, fillHoles: true },
  { id: 'lid-foil', src: `${S}/patrick-wtf-foil.png`, width: 1493, height: 384, alt: 'patrick.wtf on holographic foil', at: [52, 84, 27], rotate: 2, finish: 'holo' },
  { id: 'lid-nametag', src: `${S}/patrick-wtf-nametag.png`, width: 840, height: 558, alt: 'Hello, my name is patrick.wtf', at: [62, 44, 19], rotate: -6, finish: 'matte', border: 5 },
  { id: 'lid-sign', src: `${S}/patrick-wtf-swiss-sign.png`, width: 1272, height: 396, alt: 'patrick.wtf, Swiss sign', at: [58, 67, 20], rotate: -3 },
  { id: 'lid-p', src: `${S}/patrick-wtf-swiss-p.png`, width: 900, height: 900, alt: 'patrick.wtf, Swiss p', at: [85, 63, 11], rotate: 6 },
  { id: 'lid-graphql', src: `${P}/graphql-plain.svg`, width: 108, height: 108, alt: 'GraphQL logo', at: [9, 84, 7], rotate: -10, fillHoles: true },
];

export function Laptop() {
  return (
    <div className="laptop">
      {/* Which laptop it is (MacBook, Framework, Surface) follows the visitor's OS:
          see data-laptop in Site.astro. The middle is left clear for its logo. */}
      <div className="lid" role="group" aria-label="A laptop lid covered in stickers">
        <span className="lid-logo" aria-hidden="true" />
        {STICKERS.map(({ at: [left, top, size], width, height, rotate, ...s }) => (
          <Sticker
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
