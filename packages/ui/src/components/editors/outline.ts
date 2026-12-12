export interface OutlineEntry {
  title: string;
  line: number;
  column?: number;
  depth: number;
}

// A filter searches all headings, including descendants of folded sections.
// Indent by visible ancestors, so skipped heading levels do not create gaps.
export function outlineRows(
  entries: readonly OutlineEntry[],
  needle: string,
  collapsed: ReadonlySet<string>,
) {
  const visible = [];
  let skipDepth = Infinity;
  const parents: number[] = [];
  for (const [index, entry] of entries.entries()) {
    if (entry.depth > skipDepth) continue;
    skipDepth = Infinity;
    while (parents.length && parents[parents.length - 1] >= entry.depth) parents.pop();
    const branch = entries[index + 1]?.depth > entry.depth;
    if (needle && !entry.title.toLocaleLowerCase().includes(needle)) continue;
    const key = entry.line + ":" + (entry.column ?? 1);
    const folded = !needle && branch && collapsed.has(key);
    visible.push({ key, entry, branch, folded, indent: needle ? 0 : parents.length });
    if (folded) skipDepth = entry.depth;
    if (branch) parents.push(entry.depth);
  }
  return visible;
}

/** Entries are ordered by source location. A cursor before the first heading selects that heading. */
export function outlineSectionAt(
  entries: readonly OutlineEntry[],
  line: number,
  column = 1,
): OutlineEntry | undefined {
  let lo = 0;
  let hi = entries.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const entry = entries[mid];
    if (entry.line < line || (entry.line === line && (entry.column ?? 1) <= column)) lo = mid + 1;
    else hi = mid;
  }
  return entries[Math.max(0, lo - 1)];
}
