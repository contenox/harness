import { describe, expect, it } from 'vitest';
import { documentCapabilities } from './documentCapabilities';

describe('document capabilities', () => {
  it.each([
    ['notes.MDX', 'markdown', 'markdown', true],
    ['draft.txt', undefined, undefined, true],
    ['table.CSV', undefined, 'table', false],
    ['data.tsv', undefined, 'table', false],
    ['mark.svg', undefined, 'svg', false],
    ['plan.yml', 'yaml', undefined, false],
    ['package.json', 'json', undefined, false],
    ['main.go', undefined, undefined, false],
    ['main.ts', undefined, undefined, false],
    ['notes.md.pdf', undefined, undefined, false],
    ['cover.png', undefined, undefined, false],
    [null, undefined, undefined, false],
  ] as const)('offers only the views for %s', (path, outline, preview, prose) => {
    expect(documentCapabilities(path)).toEqual({ outline, preview, prose });
  });
});
