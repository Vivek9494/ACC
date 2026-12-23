/** Shrinks a one-line element's font until it fits its box instead of wrapping or clipping. */
export function fitOneLine(el: HTMLElement, minPx = 12): void {
  el.style.fontSize = '';
  if (el.scrollWidth <= el.clientWidth) {
    return;
  }
  let size = Math.floor(
    (parseFloat(getComputedStyle(el).fontSize) * el.clientWidth) / el.scrollWidth,
  );
  el.style.fontSize = `${size}px`;
  while (el.scrollWidth > el.clientWidth && size > minPx) {
    size -= 1;
    el.style.fontSize = `${size}px`;
  }
}

/** Like fitOneLine, but gives every element the same size so the set stays visually even. */
export function fitOneLineGroup(els: HTMLElement[], minPx = 12): void {
  for (const el of els) {
    el.style.fontSize = '';
  }
  const overflowing = els.filter((el) => el.scrollWidth > el.clientWidth);
  if (overflowing.length === 0) {
    return;
  }
  const ratio = Math.min(...overflowing.map((el) => el.clientWidth / el.scrollWidth));
  let size = Math.floor(parseFloat(getComputedStyle(els[0]).fontSize) * ratio);
  const apply = (): void => {
    for (const el of els) {
      el.style.fontSize = `${size}px`;
    }
  };
  apply();
  while (els.some((el) => el.scrollWidth > el.clientWidth) && size > minPx) {
    size -= 1;
    apply();
  }
}
