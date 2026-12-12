import { expect, it } from 'vitest';
import { tabNames } from './tabNames';

it('keeps unique labels short and distinguishes nested duplicates, including a root file', () => {
  const names = tabNames([
    'a/notes.md',
    'b/a/notes.md',
    'notes.md',
    'one/two/Report.md',
    'd\\notes.md',
  ]);
  expect([...names.values()]).toEqual([
    'notes.md — ./a',
    'notes.md — b/a',
    'notes.md — ./',
    'notes.md — d',
    'Report.md',
  ]);
});
