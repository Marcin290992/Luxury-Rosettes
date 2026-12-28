// Android tablets and phones only (other systems did not blink and are left as they were).
export const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
