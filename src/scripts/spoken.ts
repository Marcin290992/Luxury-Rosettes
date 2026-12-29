// Text that is cut into words or lines for an animation: the pieces are hidden from screen readers and the whole sentence stands beside them, unseen
// (.spoken in Layout.astro). It used to be an aria-label, which is not allowed on a plain paragraph, so a screen reader may skip it. A heading may
// have one and keeps it.
const MAY_BE_NAMED = /^H[1-6]$/;

export function speak(el: HTMLElement, text: string) {
  if (MAY_BE_NAMED.test(el.tagName)) {
    el.setAttribute('aria-label', text);
    return;
  }
  el.removeAttribute('aria-label');
  const spoken = document.createElement('span');
  spoken.className = 'spoken';
  spoken.textContent = text;
  el.append(spoken);
}

/** After SplitText: it puts an aria-label on what it cuts. (Its revert() puts the original text back, and this goes with it.) */
export function speakSplit(split: { elements: Element[] }) {
  for (const el of split.elements as HTMLElement[]) {
    const text = el.getAttribute('aria-label');
    if (text) speak(el, text);
  }
}
