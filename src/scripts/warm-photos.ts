// Photos far down the page that are part of a scene tied to the scroll. With loading="lazy" they were fetched, unpacked and painted only as the
// scene reached them, so on the first visit (nothing in the cache yet) the photo jumped in, and on the next ones it was fine. Here they are
// fetched and unpacked in the background once the page itself has loaded, so the first screen does not wait for them.
export function warmPhotos(images: HTMLImageElement[]) {
  let gone = false;
  let timer = 0;
  const warm = async () => {
    // one after another, in the order of the page: the nearest first
    for (const img of images) {
      if (gone) return;
      img.loading = 'eager';
      await img.decode().catch(() => {});
    }
  };
  const start = () => {
    timer = window.setTimeout(warm, 300);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
  return () => {
    gone = true;
    window.clearTimeout(timer);
    window.removeEventListener('load', start);
  };
}

/** A photo that is still on its way when its scene comes fades in when it arrives, instead of appearing at once. */
export function fadeWhenLate(img: HTMLImageElement) {
  if (img.complete && img.naturalWidth) return () => {};
  let gone = false;
  const clear = () => {
    img.style.opacity = '';
    img.style.transition = '';
  };
  const show = () => {
    if (gone) return;
    img.style.transition = 'opacity 0.7s ease';
    img.style.opacity = '1';
  };
  const onLoad = () => void img.decode().then(show, show);
  img.style.opacity = '0';
  img.addEventListener('load', onLoad, { once: true });
  img.addEventListener('error', show, { once: true });
  return () => {
    gone = true;
    img.removeEventListener('load', onLoad);
    img.removeEventListener('error', show);
    clear();
  };
}
