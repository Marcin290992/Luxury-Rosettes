// Android tablets and phones only (other systems did not blink and are left as they were). A large Android tablet asks for the desktop version of
// every page by default: its user agent then says "X11; Linux x86_64" and the word Android is nowhere in it. So a Linux whose main pointer is a
// finger counts as Android too.
export const isAndroid =
  typeof navigator !== 'undefined' &&
  (/Android/i.test(navigator.userAgent) ||
    (/Linux/i.test(navigator.platform) && navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches));
