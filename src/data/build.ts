// One value per build of the site (the module is evaluated once, so every page gets the same). See the version check in Layout.astro.
export const BUILD = Date.now().toString(36);
