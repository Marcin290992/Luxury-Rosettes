import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

// the photos of the galleries: every one of the cats, the kittens and the show photos
const found = import.meta.glob<{ default: ImageMetadata }>('../assets/img/{cats,kittens,story}/*.webp', { eager: true });

// The two "Luxury Bengal" galleries (intro chooser + gallery pages). One place for both pages, so the chooser and the gallery agree on
// names, colours and links.

export type LuxuryBengalPhoto = { id: string; title: string; time: string; credit: string; src: string; full: string; width: number; height: number; alt: string };

export interface LuxuryBengalGallery {
  id: 'one' | 'two';
  href: string;
  name: string; // the big wordmark of the gallery's hero (also its name in the chooser)
  title: string;
  background: string; // the page and chooser colour while this gallery is the one in view
  accent: string; // the hero wordmark's and the chooser text's colour on that background
  italic: boolean; // the wordmark is set in italics (the second gallery)
  coverSrc: string; // the chooser cover (3:4)
  coverWidth: number;
  coverHeight: number;
  photos: LuxuryBengalPhoto[];
}

// [file, title, year], in the order of the grid; the first two are shown large, side by side
const LIST: [string, string, string][] = [
  ['cats/arya', 'Arya', '2026'], ['cats/draco', 'Draco', '2024'], ['kittens/sisters', 'Elsa & Emma', '2026'], ['cats/kita', 'Kita', '2026'],
  ['kittens/basket', 'Litter of Draco & Kita', '2026'], ['story/award6', 'Show day', '2024'], ['kittens/elsa', 'Elsa', '2026'], ['cats/arya-tall', 'Arya', '2026'],
  ['cats/kita-tree', 'Kita', '2026'], ['cats/draco-show', 'Draco', '2024'], ['kittens/emma', 'Emma', '2026'],
  ['cats/kita-awards', 'Kita', '2026'], ['kittens/eliksir', 'Eliksir', '2026'], ['cats/arya-look', 'Arya', '2026'], ['story/show-2023', 'Kita at the show', '2023'],
  ['cats/draco-tall', 'Draco', '2024'], ['kittens/emma-hands', 'Emma', '2026'], ['story/award1', 'Draco', '2024'],
  ['cats/kita-play', 'Kita', '2026'], ['kittens/blanket', 'Kitten', '2026'], ['story/show-2024', 'Kita', '2024'], ['kittens/elsa-frame', 'Elsa', '2026'],
  ['cats/draco-ribbons', 'Draco', '2024'], ['kittens/sofa', 'Litter of Draco & Kita', '2026'], ['cats/arya-full', 'Arya', '2026'], ['story/award5', 'Rosettes', '2023'],
  ['kittens/resting', 'Kitten', '2026'], ['cats/kita-bed', 'Kita', '2026'], ['kittens/playing', 'Kitten', '2026'], ['story/about', 'With the breeder', '2024'],
  ['kittens/eliksir-play', 'Eliksir', '2026'], ['story/show-2023-row', 'The show hall', '2023'], ['story/awards', 'The trophy', '2024'], ['story/award4', 'Show day', '2024'],
];
const SOURCES = LIST.map(([file]) => {
  const m = found[`../assets/img/${file}.webp`];
  if (!m) throw new Error(`Gallery photo missing: ${file}`);
  return m.default;
});

// each distinct source is optimised once (a grid size and a large one for the viewer)
async function optimise() {
  return Promise.all(
    SOURCES.map(async (src) => {
      const small = await getImage({ src, width: 1000 });
      const full = await getImage({ src, width: 2000 });
      // the first two pictures of a gallery are shown large and side by side (and turned over onto the page): they are cut to the same 4:3, so they are
      // exactly the same size and what is turned over is exactly the picture that stays
      const crop = await getImage({ src, width: 1000, height: 750, fit: 'cover' });
      const cropFull = await getImage({ src, width: 2000, height: 1500, fit: 'cover' });
      return {
        src: small.src,
        full: full.src,
        cropFull: cropFull.src,
        width: small.attributes.width as number,
        height: small.attributes.height as number,
        crop: { src: crop.src, width: 1000, height: 750 },
      };
    }),
  );
}

function makePhotos(count: number, offset: number, prefix: string, optimised: Awaited<ReturnType<typeof optimise>>): LuxuryBengalPhoto[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const o = optimised[(i + offset) % optimised.length];
    return {
      id: String(n),
      title: LIST[(i + offset) % LIST.length][1],
      time: LIST[(i + offset) % LIST.length][2],
      credit: 'LUXURY ROSETTES',
      src: i < 2 ? o.crop.src : o.src,
      full: i < 2 ? o.cropFull : o.full,
      width: i < 2 ? o.crop.width : o.width,
      height: i < 2 ? o.crop.height : o.height,
      alt: `${LIST[(i + offset) % LIST.length][1]}, Luxury Rosettes, photo ${prefix.toLowerCase()} ${n}`,
    };
  });
}

export async function getLuxuryBengalGalleries() {
  const optimised = await optimise();
  const coverOne = await getImage({ src: SOURCES[3], width: 720, height: 960, fit: 'cover' });
  const coverTwo = await getImage({ src: SOURCES[1], width: 720, height: 960, fit: 'cover' });
  const galleries: LuxuryBengalGallery[] = [
    {
      id: 'one',
      href: '/gallery/one/',
      name: 'LUXURY BENGAL',
      title: 'Gallery One',
      background: '#252525',
      accent: '#7D7676',
      italic: false,
      coverSrc: coverOne.src,
      coverWidth: 720,
      coverHeight: 960,
      photos: makePhotos(SOURCES.length, 0, 'One', optimised),
    },
    {
      id: 'two',
      href: '/gallery/two/',
      name: 'NOCTURNE',
      title: 'Gallery Two',
      background: '#E3E3E3',
      accent: '#707070',
      italic: true,
      coverSrc: coverTwo.src,
      coverWidth: 720,
      coverHeight: 960,
      photos: makePhotos(30, 4, 'Two', optimised),
    },
  ];
  // the 21 papers of the intro's spiral: the first gallery's photos
  const spiral = galleries[0].photos.slice(0, 7).map((p) => p.src);
  return { galleries, spiral };
}
