export function revealSection(target: HTMLElement | null | undefined) {
  if (!target) return;
  let parent = target.closest('details');
  while (parent) {
    parent.open = true;
    parent = parent.parentElement?.closest('details') ?? null;
  }
  target.scrollIntoView({ block: 'start' });
}

export function followFragment(reader: HTMLElement, fragment: string) {
  let key: string;
  try {
    key = CSS.escape(decodeURIComponent(fragment));
  } catch {
    return;
  }
  if (!key) return;
  // Scope IDs (including generated footnotes) to this document. The application
  // owns the URL hash, and another open document can have the same headings.
  revealSection(reader.querySelector<HTMLElement>('[data-anchor="' + key + '"], #' + key));
}
