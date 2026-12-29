# Luxury Rosettes

Website of Luxury Rosettes, a TICA Bengal cattery in High Wycombe, UK.

Built with [Astro](https://astro.build) (static output), GSAP and Lenis for the motion, and a little WebGL (three.js).
The kittens on the Available kittens page are managed in [Sanity](https://www.sanity.io); everything else is in the code.

## Commands

| Command | Action |
| :-- | :-- |
| `npm install` | Install dependencies |
| `npm run dev` | Dev server at `localhost:4321` |
| `npm run build` | Build the site into `dist/` |
| `npm run preview` | Preview the build locally |
| `npm run check` | Type-check the project |
| `npm test` | Responsive tests on the built site (`npm run build` first; browsers once: `npx playwright install --with-deps chromium webkit`) |

The Sanity Studio is a separate project in `studio/`: run the commands above from that folder
(`npm run dev` for `localhost:3333`, `npm run deploy` to publish it to `*.sanity.studio`).

## Structure

```text
src/
  pages/        one file per page (index, about, our-cats, available-kittens, awards, gallery/)
  components/   sections and widgets, one .astro file each
  scripts/      animation and behaviour (GSAP, Lenis, WebGL); settings.ts holds the timings and sizes
  data/         content the pages read (kittens, galleries, FAQ, SEO data)
  lib/          Sanity client
  layouts/      the shared page shell
  styles/       styles shared by several components
studio/         Sanity Studio (schema and configuration)
docs/           working notes
```

## The breeder's panel

`https://luxuryrosettes.co.uk/panel` is where the breeder changes the list of kittens without the Studio. The site has no link to it.

### How to use it (for the breeder)

**Sign in.** Open the address above and type your password. Your phone stays signed in for 30 days. To keep the panel on an iPhone's home screen, open
it in Safari, tap Share, then Add to Home Screen.

**Mark a kitten as reserved.** Tap Reserved (or Available) under its name.

**Add a kitten.**
1. Tap Add kitten.
2. Add one to three photos. The first one is shown on the page; visitors see the others when they tap it.
3. Fill in the name, a few words and the description.
4. Tap Done.

**Change a kitten.** Tap Edit, make your changes, then tap Done.

**Change the order.** Use the arrows. The first kitten in the panel is the first on the page.

**Take a kitten off the page.** Tap Edit, then Remove from the page.

**Publish.** Nothing changes on the website until you tap Publish at the bottom. The website shows it in a few minutes. Changed your mind before
publishing? Tap Undo all.

**If something goes wrong**
- "Not published": check your internet connection and tap Publish again. Your changes are still there.
- "The list has changed": it was updated somewhere else. Load the new list and make your changes again.
- "Too many tries": wait a minute, then sign in again.
- Forgotten password or lost phone: tell the person who looks after the website.

### How to look after it

- **New password** (forgotten, or a lost phone): run `npm run panel:password`, put the new hash in `PANEL_PASSWORD_HASH` in Netlify and deploy again.
  Every device is signed out.
- **First setup, switching it off and the code:** `docs/panel.md` (in Polish).
- Never put the password, its hash or the Sanity token in this repository.

## Sanity

Copy `.env.example` to `.env` and set `SANITY_PROJECT_ID` and `SANITY_DATASET`. Without them the site builds with
sample kittens. The site reads the content when it is built, so a deploy has to follow every publish in the Studio
(a Netlify build hook called from a Sanity webhook does this). Steps still open before launch are in
`docs/sanity-premiere-steps.md`.

## Deploy

Netlify builds `npm run build` and publishes `dist/` (see `netlify.toml`). Node 22 or newer is required.
