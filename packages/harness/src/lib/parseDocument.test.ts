import { describe, expect, it } from 'vitest';
import { documentTarget, frontMatter } from './markdownDocument';
import { parseStructure } from './parseDocument';
import { MarkdownFences } from './spelling/text';

describe('document navigation and preview', () => {
  it('uses the original lines for YAML, mixed heading styles and fenced examples', () => {
    const lines = [
      '\uFEFF---',
      'title: Über die Zeit',
      'excerpt: >-',
      '  First line',
      '  continues here',
      'tags: [design, research]',
      'review:',
      '  date: 2026-03-05',
      '...',
      'The **brief**',
      '---',
      '',
      '~~~yaml',
      '# Example',
      '~~~',
      '',
      '### _Next_ [step](./plan.md)',
      '',
      '### Next step',
    ];
    const text = lines.join('\r\n');
    const result = parseStructure(text, 'markdown');
    expect(result.excerpt).toBe('First line continues here');
    expect(result.header?.lastLine).toBe(9);
    expect(text.slice(result.header!.bodyOffset)).toBe(lines.slice(9).join('\r\n'));
    expect(result.entries).toEqual([
      { title: 'Über die Zeit', depth: 1, line: 1 },
      { title: 'The brief', depth: 2, line: 10 },
      { title: 'Next step', depth: 3, line: 17 },
      { title: 'Next step', depth: 3, line: 19 },
    ]);
    const visible = new MarkdownFences().lines(
      1,
      lines.length,
      n => lines[n - 1],
      result.header?.lastLine,
    );
    expect(visible.map(row => row.line)).toEqual([10, 11, 12, 16, 17, 18, 19]);
    expect(structuredClone(result)).toEqual(result);
  });

  it('preserves metadata literally and never repeats an existing H1', () => {
    const raw = 'title: Hidden title\n# editor note\nexample: |\n  ---\n  # example\n';
    const result = parseStructure('---\n' + raw + '---\n\n# Title\n', 'markdown');
    expect(result.title).toBeUndefined();
    expect(result.header?.raw).toBe(raw);
    expect(result.entries).toEqual([{ title: 'Title', depth: 1, line: 9 }]);
  });

  it('keeps the body usable if the preamble is malformed', () => {
    const result = parseStructure('---\ntitle: first\ntitle: second\n---\n## Body', 'markdown');
    expect(result.issueLine).toBe(3);
    expect(result.entries[0]).toEqual({ title: 'Body', line: 5, depth: 2 });
    expect(frontMatter('---\nA short paragraph.\n---\n')).toBeUndefined();
    expect(frontMatter('---\ntitle: no closing delimiter\n# Example')).toBeUndefined();
    expect(frontMatter('+++\ntitle = "Project"\n+++\n')).toMatchObject({
      format: 'TOML',
      lastLine: 3,
    });
  });

  it('navigates through YAML and JSON by keys without expanding aliases', () => {
    expect(parseStructure('work: &a\n  - task: Review\nagain: *a', 'yaml').entries).toEqual([
      { title: 'work', column: 1, depth: 1, line: 1 },
      { title: 'task', column: 5, depth: 2, line: 2 },
      { title: 'again', column: 1, depth: 1, line: 3 },
    ]);
    expect(parseStructure('{\n "pages": [\n   {"title": "First"}\n ]\n}', 'json').entries).toEqual([
      { title: 'pages', column: 2, depth: 1, line: 2 },
      { title: 'title', column: 5, depth: 2, line: 3 },
    ]);
  });

  it('resolves known workspace links and refuses uncertain or escaping paths', () => {
    const files = [
      'Guide/1 Intro.md',
      'Lessons/copy.md',
      'Other/summary.md',
      'Third/summary.md',
    ].map(path => ({ path }));
    const target = (href: string) => documentTarget(href, 'Guide/2 Starting.md', files);
    expect(target('1%20Intro.md#details')).toBe('Guide/1 Intro.md');
    expect(target('../Lessons/copy')).toBe('Lessons/copy.md');
    expect(target('/journal/copy')).toBe('Lessons/copy.md');
    for (const href of [
      '/journal/summary',
      '../../Lessons/copy.md',
      '//server/copy',
      'file:///copy',
      'bad%ZZ',
      'https://other/copy',
    ]) {
      expect(target(href)).toBeUndefined();
    }
  });
});
