import { outlineRows, outlineSectionAt as sectionAt } from '@contenox/ui';
import { expect, it } from 'vitest';
import { parseStructure } from '../../../lib/parseDocument';

it('folds descendants, tolerates skipped levels and finds hidden matches', () => {
  const { entries } = parseStructure(
    '# Brief\n### Method\n##### First step\n### Results\n# Appendix',
    'markdown',
  );
  const collapsed = new Set(['2:1']);
  const rows = outlineRows(entries, '', collapsed);
  expect(rows.map(r => r.indent)).toEqual([0, 1, 1, 0]);
  expect(
    sectionAt(
      rows.map(row => row.entry),
      3,
    )?.title,
  ).toBe('Method');
  expect(outlineRows(entries, 'step', collapsed).map(r => r.entry.title)).toEqual(['First step']);
  expect(sectionAt([], 4)).toBeUndefined();
});

it('navigates individual keys on one line of JSON', () => {
  const { entries } = parseStructure('{"x":{"a":1},"y":2}', 'json');
  const rows = outlineRows(entries, '', new Set());
  expect(rows.map(r => r.entry.column)).toEqual([2, 7, 14]);
  expect(sectionAt(entries, 1, 10)?.title).toBe('a');
  expect(sectionAt(entries, 1, 14)?.title).toBe('y');
});
