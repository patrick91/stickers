import type { EngineOptions, StickerCut, StickerFinishName, StickerImageProps } from '@patrick91/stickers';
import { BACKEND, FRONTEND } from './catalog.ts';

export type Artwork = { id: string; name: string; src: string; aspect: number };

const demos: Artwork[] = [
  { id: 'strawberry', name: 'Strawberry', src: '/stickers/strawberry.svg', aspect: 67 / 80 },
  { id: 'planet', name: 'Ringed planet', src: '/stickers/planet.webp', aspect: 840 / 600 },
  { id: 'hello', name: 'Hello, my name is Patrick', src: '/stickers/hello.webp', aspect: 840 / 558 },
  { id: 'seal', name: 'Works on my machine', src: '/stickers/seal.webp', aspect: 1 },
  { id: 'floppy', name: 'Floppy disk', src: '/stickers/floppy.webp', aspect: 600 / 630 },
  { id: 'mirror-rim', name: 'Mirror rim', src: '/stickers/mirror-rim.svg', aspect: 1 },
];

function projectArtwork(projects: typeof FRONTEND | typeof BACKEND): Artwork[] {
  return projects.map(([name, id]) => ({ id, name, src: `/stickers/projects/${id}.svg`, aspect: 1 }));
}

export const ARTWORK_GROUPS = [
  { name: 'Demo artwork', options: demos },
  { name: 'Frontend & tooling', options: projectArtwork(FRONTEND) },
  { name: 'Backend & APIs', options: projectArtwork(BACKEND) },
];
const ARTWORK = new Map(ARTWORK_GROUPS.flatMap(({ options }) => options.map(art => [art.id, art] as const)));

export const CUTS = {
  contour: 'Contour',
  circle: 'Circle',
  rect: 'Rectangle',
  rounded: 'Rounded rectangle',
} satisfies Record<StickerCut, string>;

export type PeelOptions = Required<Pick<EngineOptions, 'shadow' | 'residue' | 'hoverPeel' | 'detachAt' | 'touchHold' | 'gyroscope'>>;

export type Settings = PeelOptions & {
  artwork: string;
  finish: StickerFinishName;
  cut: StickerCut;
  width: number;
  rotate: number;
  border: number;
  fillHoles: boolean;
};

export const DEFAULT_PEEL: PeelOptions = {
  shadow: 0.55,
  residue: 1,
  hoverPeel: true,
  detachAt: 0.74,
  touchHold: 170,
  gyroscope: false,
};

export const DEFAULT_SETTINGS: Settings = {
  ...DEFAULT_PEEL,
  artwork: 'graphql-plain',
  finish: 'gloss',
  cut: 'contour',
  width: 192,
  rotate: 0,
  border: 6,
  fillHoles: true,
};

export type PreviewProps = Required<Pick<StickerImageProps, 'id' | 'src' | 'alt' | 'width' | 'height' | 'rotate' | 'cut' | 'border' | 'fillHoles'>> & {
  finish: StickerFinishName;
};

// `own` is artwork the person dropped in, which takes the place of the picked one.
export function stickerProps({ artwork, width, rotate, cut, finish, border, fillHoles }: Settings, own?: Artwork): PreviewProps {
  const art = own ?? ARTWORK.get(artwork) ?? demos[0];
  return {
    id: art.id,
    src: art.src,
    alt: art.name,
    width,
    height: Math.round(width / art.aspect),
    rotate,
    cut,
    finish,
    border,
    fillHoles: cut === 'contour' && fillHoles,
  };
}

export function peelOptions({ shadow, residue, hoverPeel, detachAt, touchHold, gyroscope }: PeelOptions): PeelOptions {
  return { shadow, residue, hoverPeel, detachAt, touchHold, gyroscope };
}
