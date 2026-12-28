import type { ImageMetadata } from 'astro';
import elsa from '../assets/img/kittens/elsa.webp';
import emma from '../assets/img/kittens/emma.webp';
import eliksir from '../assets/img/kittens/eliksir.webp';
import { fetchSanity } from '../lib/sanity';

/** A kitten's photo: a local image (samples) or a Sanity one (url with its size). */
export type KittenPhoto = { src: ImageMetadata | string; width?: number; height?: number; alt: string };

/** A kitten looking for a home. */
export type Kitten = {
  name: string;
  line: string; // e.g. "Female, brown rosetted"
  text: string;
  reserved: boolean;
  photo?: KittenPhoto; // the main one
  more: KittenPhoto[]; // up to two more, seen in the viewer
};

const SAMPLE_KITTENS: Kitten[] = [
  { name: 'Elsa', line: 'Born 11 September 2026', reserved: true, more: [], photo: { src: elsa, alt: 'Elsa, a Bengal kitten' }, text: 'Elsa is curious and confident, always the first to see what is going on. She loves chasing feather toys and climbing, then settles down for a cuddle. Vaccinated and microchipped.' },
  { name: 'Emma', line: 'Born 11 September 2026', reserved: true, more: [], photo: { src: emma, alt: 'Emma, a Bengal kitten' }, text: 'Emma is gentle and affectionate and likes to stay close to her people. She enjoys games with balls and toy mice, and a warm lap for a nap afterwards. Vaccinated and microchipped.' },
  { name: 'Eliksir', line: 'Born 11 September 2026', reserved: true, more: [], photo: { src: eliksir, alt: 'Eliksir, a Bengal kitten' }, text: 'Eliksir is a lively, playful kitten who loves to run, jump and explore every corner. Eliksir has already found a family.' },
];

type PhotoRow = { url?: string; width?: number; height?: number } | null;
type KittenRow = { name: string; status?: string; line?: string; text?: string; alt?: string; photo?: PhotoRow; morePhotos?: PhotoRow[] | null };
const SIZE = `"url": asset->url, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height`;

/**
 * The kittens of the Available kittens page, in the order the breeder put them in Sanity (document "kittensPage"; a kitten that has found a home is deleted there).
 * Sample data while Sanity is not configured or cannot be reached. An empty list is fine: the page then says there are none at the moment.
 */
export async function getKittens(): Promise<Kitten[]> {
  const rows = await fetchSanity<KittenRow[] | null>(
    `*[_id == "kittensPage"][0].kittens[]{ name, status, line, text, alt, "photo": photo{ ${SIZE} }, "morePhotos": morePhotos[]{ ${SIZE} } }`,
  );
  if (!rows) return SAMPLE_KITTENS;
  return rows
    .filter((k) => k.name)
    .map((k) => {
      const alt = k.alt || `${k.name}, a Bengal kitten`;
      const picture = (p: PhotoRow | undefined, label: string) => (p?.url ? { src: p.url, width: p.width, height: p.height, alt: label } : undefined);
      // before the choice existed, "Reserved, ..." was written in front of the few words
      const written = /^Reserved\b[,\s]*/i;
      return {
        name: k.name,
        reserved: k.status ? k.status === 'reserved' : written.test(k.line ?? ''),
        line: (k.line ?? '').replace(written, ''),
        text: k.text ?? '',
        photo: picture(k.photo, alt),
        more: (k.morePhotos ?? []).slice(0, 2).map((p, i) => picture(p, `${k.name}, photo ${i + 2}`)).filter((p) => p !== undefined),
      };
    });
}
