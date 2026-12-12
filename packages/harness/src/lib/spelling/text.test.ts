import { describe, expect, it } from 'vitest';
import { readPreferences } from '../writingPreferences';
import { MarkdownFences, spellingIssues } from './text';

describe('local spelling', () => {
  it('keeps UTF-16 replacement ranges and skips Markdown syntax, URLs and email', () => {
    const text = '\u{1F4D6} meetign `codde` [notes](https://site.test/mistkae) écrivain@example.fr';
    const issues = spellingIssues([{ line: 7, text }], true, w => w === 'notes');
    expect(issues.map(i => i.word)).toEqual(['meetign']);
    expect(text.slice(issues[0].start - 1, issues[0].end - 1)).toBe('meetign');
  });
  it('checks prose beside pasted tokens and email addresses without losing columns', () => {
    const text = 'x'.repeat(32_000) + ' @owner or first.last+tag@example.org meetign';
    const issues = spellingIssues([{ line: 2, text }], true, word => word === 'or');
    expect(issues.map(issue => issue.word)).toEqual(['owner', 'meetign']);
    for (const issue of issues) {
      expect(text.slice(issue.start - 1, issue.end - 1)).toBe(issue.word);
    }
  });
  it('pairs Markdown code delimiters and ignores nested link destinations', () => {
    const text = '\\`visible ``code `inside` span`` [label](docs/one(two).md) meetign';
    const issues = spellingIssues([{ line: 1, text }], true, word => word === 'label');
    expect(issues.map(issue => issue.word)).toEqual(['visible', 'meetign']);
  });
  it('continues checking prose after long unmatched Markdown delimiters', () => {
    for (const prefix of ['<', '](', '`']) {
      const text = prefix.repeat(32_000) + ' meetign';
      expect(spellingIssues([{ line: 1, text }], true, () => false)).toEqual([
        { line: 1, word: 'meetign', start: text.length - 6, end: text.length + 1 },
      ]);
    }
  });
  it('remembers fences when scrolling and invalidates their state after edits', () => {
    const rows = ['intro', '~~~~ts', 'codde', '~~~', 'codde', '~~~~', 'meetign'];
    const cache = new MarkdownFences();
    expect(cache.lines(4, 7, n => rows[n - 1]).map(l => l.line)).toEqual([7]);
    rows[1] = 'plain';
    cache.invalidate(2);
    expect(cache.lines(3, 3, n => rows[n - 1])).toEqual([{ line: 3, text: 'codde' }]);
  });
  it('recovers preferences and selects a supported device language', () => {
    expect(readPreferences('{', 'de-AT')).toMatchObject({ layout: 'chat', languages: ['de'] });
    expect(
      readPreferences(
        '{"layout":"editor","languages":["fr","zz","fr"],"words":[" one ","one",false]}',
        'en',
      ),
    ).toMatchObject({ layout: 'editor', languages: ['fr'], words: ['one'] });
  });
});
