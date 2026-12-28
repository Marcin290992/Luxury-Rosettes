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
  photo?: KittenPhoto;
};

const SAMPLE_KITTENS: Kitten[] = [
  { name: 'Elsa', line: 'Reserved, born 11 September 2026', photo: { src: elsa, alt: 'Elsa, a Bengal kitten' }, text: 'Elsa is curious and confident, always the first to see what is going on. She loves chasing feather toys and climbing, then settles down for a cuddle. Vaccinated and microchipped.' },
  { name: 'Emma', line: 'Reserved, born 11 September 2026', photo: { src: emma, alt: 'Emma, a Bengal kitten' }, text: 'Emma is gentle and affectionate and likes to stay close to her people. She enjoys games with balls and toy mice, and a warm lap for a nap afterwards. Vaccinated and microchipped.' },
  { name: 'Eliksir', line: 'Reserved, born 11 September 2026', photo: { src: eliksir, alt: 'Eliksir, a Bengal kitten' }, text: 'Eliksir is a lively, playful kitten who loves to run, jump and explore every corner. Eliksir has already found a family.' },
];

type KittenRow = { name: string; line?: string; text?: string; alt?: string; photo?: { url?: string; width?: number; height?: number } | null };

/**
 * The kittens of the Available kittens page, in the order the breeder put them in Sanity (document "kittensPage"; a kitten that has found a home is deleted there).
 * Sample data while Sanity is not configured or cannot be reached. An empty list is fine: the page then says there are none at the moment.
 */
export async function getKittens(): Promise<Kitten[]> {
  const rows = await fetchSanity<KittenRow[] | null>(
    `*[_id == "kittensPage"][0].kittens[]{ name, line, text, alt, "photo": photo{ "url": asset->url, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height } }`,
  );
  if (!rows) return SAMPLE_KITTENS;
  return rows
    .filter((k) => k.name)
    .map((k) => ({
      name: k.name,
      line: k.line ?? '',
      text: k.text ?? '',
      photo: k.photo?.url ? { src: k.photo.url, width: k.photo.width, height: k.photo.height, alt: k.alt || `${k.name}, a Bengal kitten` } : undefined,
    }));
}
