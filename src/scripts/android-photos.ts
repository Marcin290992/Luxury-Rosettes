// Android tablets and phones blinked: a photo being scaled, uncovered or brought on was drawn empty for a frame. Photos are decoded "off to the
// side" by default (decoding="async"), and Chrome on Android, short of memory, throws the decoded picture away and draws the frame without it.
// So there every photo is decoded with the frame it is drawn in, and is fetched and decoded well before it comes up. Other systems are left as
// they were (they did not blink).
import { isAndroid } from './android';

export function initAndroidPhotos() {
  if (!isAndroid) return;
  const ahead = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const img = entry.target as HTMLImageElement;
        ahead.unobserve(img);
        img.loading = 'eager';
        void img.decode().catch(() => {});
      });
    },
    { rootMargin: '150% 50%' },
  );
  document.querySelectorAll('img').forEach((img) => {
    img.decoding = 'sync';
    ahead.observe(img);
  });
  return () => ahead.disconnect();
}
