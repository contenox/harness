// Distinguish duplicate basenames using only as much parent context as needed.
export function tabNames(paths: string[]): Map<string, string> {
  const groups = new Map<string, string[]>();
  for (const path of paths) {
    const base = path.split(/[\\/]/).pop() || path;
    const group = groups.get(base) ?? [];
    group.push(path);
    groups.set(base, group);
  }
  const names = new Map<string, string>();
  for (const [base, group] of groups) {
    if (group.length === 1) {
      names.set(group[0], base);
      continue;
    }
    const parents = group.map(path => path.split(/[\\/]/).slice(0, -1));
    group.forEach((path, i) => {
      const parent = parents[i];
      let length = 1;
      while (
        length <= parent.length &&
        parents.some(
          (p, j) => j !== i && p.slice(-length).join('/') === parent.slice(-length).join('/'),
        )
      )
        length++;
      const suffix =
        length > parent.length ? './' + parent.join('/') : parent.slice(-length).join('/');
      names.set(path, base + ' — ' + suffix);
    });
  }
  return names;
}
