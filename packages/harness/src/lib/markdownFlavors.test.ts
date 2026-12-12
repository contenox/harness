import type { Element, Nodes } from 'hast';
import { describe, expect, it } from 'vitest';
import { parseStructure } from './parseDocument';

function preview(...lines: string[]) {
  const { tree, entries, excerpt } = parseStructure(lines.join('\r\n'), 'markdown');
  const elements: Element[] = [];
  function walk(node: Nodes) {
    if (node.type === 'element') elements.push(node);
    if ('children' in node) node.children.forEach(walk);
  }
  walk(tree!);
  return {
    entries,
    excerpt,
    elements,
    tags: (tag: string) => elements.filter(el => el.tagName === tag),
  };
}

describe('local Markdown dialects', () => {
  it('distinguishes publishing targets from the mixed editor view', () => {
    const source = [
      '## Draft {#topic}',
      '> [!NOTE]\n> Read this',
      ':::tip\nHint\n:::',
      '[[_TOC_]]',
      '{+updated+}',
      '{% embed https://example.org/doc %}',
      '|A|B|\n|---|---|\n|1|2|',
    ].join('\n\n');
    const render = (dialect: Parameters<typeof parseStructure>[2]) =>
      JSON.stringify(parseStructure(source, 'markdown', dialect).tree);
    const signature = (dialect: Parameters<typeof parseStructure>[2]) => {
      const tree = render(dialect);
      return [
        '"dataAlert":"note"',
        '"dataAlert":"tip"',
        '"dataToc"',
        '"ins"',
        '"dataEmbed"',
        '"table"',
      ].map(token => tree.includes(token));
    };
    expect(signature('auto')).toEqual([true, true, true, true, true, true]);
    expect(signature('github')).toEqual([true, false, false, false, false, true]);
    expect(signature('gitlab')).toEqual([true, false, true, true, false, true]);
    expect(signature('devto')).toEqual([false, false, false, false, true, true]);
    expect(signature('docusaurus')).toEqual([false, true, false, false, false, true]);
    expect(signature('commonmark')).toEqual([false, false, false, false, false, false]);
    expect(render('github')).toContain('Draft {#topic}');
    expect(render('docusaurus')).toContain('"dataAnchor":"topic"');
  });

  it('reserves titled quotes for GitLab and foldable quotes for the mixed editor', () => {
    const source =
      '> [!WARNING] Data loss\n> Back up\n\n> [!TIP]- Read more\n> Hidden\n\n> [!INFO]\n> Hi';
    const alerts = (dialect: Parameters<typeof parseStructure>[2]) =>
      JSON.stringify(parseStructure(source, 'markdown', dialect).tree).match(/"dataAlert"/g) ?? [];
    expect(alerts('auto')).toHaveLength(3);
    expect(alerts('gitlab')).toHaveLength(1);
    expect(alerts('github')).toHaveLength(0);
  });

  it('keeps GFM tasks, links, tables and footnotes alongside alerts', () => {
    const { tags } = preview(
      '> [!NOTE]',
      '> A **useful** note.',
      '',
      '> [!WARNING] Before publishing',
      '> Draft',
      '',
      '|Topic|Status|',
      '|---|---|',
      '|Plan|~~waiting~~|',
      '',
      '- [x] Done',
      '- [ ] Review [^a]',
      '',
      'https://example.org',
      '',
      '[^a]: Source',
    );
    expect(tags('aside').map(el => el.properties.dataAlert)).toEqual(['note', 'warning']);
    expect(tags('strong')[2].children).toMatchObject([{ value: 'Before publishing' }]);
    expect(tags('input').map(el => el.properties.checked)).toEqual([true, false]);
    expect(tags('table')).toHaveLength(1);
    expect(tags('del')).toHaveLength(1);
    expect(tags('a').map(el => el.properties.href)).toContain('https://example.org');
    expect(tags('section')).toHaveLength(1);
  });

  it('builds a GitLab TOC from real headings and disambiguates repeated anchors', () => {
    const { tags, entries } = preview(
      '---',
      'title: Post',
      '---',
      '[[_TOC_]]',
      '',
      '## Über **uns**!',
      '',
      '## Über uns!',
      '',
      '### More {#docs-id}',
      '',
      '### Page {/* #mdx-id */}',
    );
    expect(tags('a').map(el => el.properties.href)).toEqual([
      '#über-uns',
      '#über-uns-1',
      '#docs-id',
      '#mdx-id',
    ]);
    expect(tags('h2')[1].properties).toMatchObject({ dataLine: 8, dataAnchor: 'über-uns-1' });
    expect(entries.slice(-2)).toEqual([
      { title: 'More', depth: 3, line: 10 },
      { title: 'Page', depth: 3, line: 12 },
    ]);
  });

  it('shows GitLab changes only in prose, never in code, URLs or examples', () => {
    const { tags } = preview(
      'Set {+green+} and {-red-} or [+green+] and [-red-].',
      '',
      '~inline~',
      '',
      '~~~md',
      '[[_TOC_]]',
      '> [!NOTE]',
      ':::tip',
      '{+code+}',
      ':::',
      '~~~',
      '',
      '## Start',
      '',
      '[{-label-}](https://example.org)',
      '',
      String.fromCharCode(96) + '{+example+}' + String.fromCharCode(96),
    );
    expect(tags('ins')).toHaveLength(2);
    expect(tags('del')).toHaveLength(3);
    expect(tags('nav')).toHaveLength(0);
    expect(tags('aside')).toHaveLength(0);
  });

  it('renders Docusaurus blocks with code titles, inline Markdown and nesting', () => {
    const { tags } = preview(
      '::::info[Start here]',
      '',
      ':::tip',
      'Try **this**.',
      ':::',
      '',
      '~~~js title="src/index.js" {1}',
      'const n = 1',
      '~~~',
      '',
      '::::',
    );
    expect(tags('aside').map(el => el.properties.dataAlert)).toEqual(['info', 'tip']);
    expect(tags('strong').map(el => el.children[0])).toMatchObject([
      { value: 'Start here' },
      { value: 'Tip' },
      { value: 'this' },
    ]);
    expect(tags('pre')[0].properties.dataTitle).toBe('src/index.js');
    expect(tags('code')[0].properties.className).toEqual(['language-js']);
  });

  it('shows DEV article metadata, disclosures, and a passive link for an embed', () => {
    const { tags, excerpt } = preview(
      '---',
      'title: Essay',
      'description: Preview',
      'published: false',
      '---',
      '{% details Read more %}',
      'First **draft**.',
      '{% enddetails %}',
      '',
      '{% embed https://example.org/post %}',
      '',
      '<details open>',
      '<summary>More info</summary>',
      '',
      '## Internal',
      '',
      '</details>',
    );
    expect(excerpt).toBe('Preview');
    expect(tags('summary').map(el => el.children[0])).toMatchObject([
      { value: 'Read more' },
      { value: 'More info' },
    ]);
    expect(tags('details')[1].properties.open).toBe(true);
    expect(tags('a')[0].properties.href).toBe('https://example.org/post');
  });

  it('keeps formatting inside single-line DEV disclosures', () => {
    const { tags } = preview('{% details More %} An **example**. {% enddetails %}');
    expect(tags('summary')[0].children).toMatchObject([{ value: 'More' }]);
    expect(tags('strong')[0].children).toMatchObject([{ value: 'example' }]);
  });

  it('leaves escaped examples alone and preserves exact MDX fragment spelling', () => {
    const { tags } = preview(
      '> \\[!TIP]',
      '',
      '\\:::tip',
      '',
      '\\{+example+}',
      '',
      ':::',
      '',
      '## An API {/* #api.V1:read */}',
      '',
      '## Another {#api.V1:read}',
    );
    expect(tags('aside')).toHaveLength(0);
    expect(tags('ins')).toHaveLength(0);
    expect(tags('h2').map(el => el.properties.dataAnchor)).toEqual([
      'api.V1:read',
      'api.V1:read-1',
    ]);
  });

  it('never promotes arbitrary HTML or MDX and preserves unmatched markers', () => {
    const { elements, tags } = preview(
      '<details onclick="run()"><summary>Unsafe</summary>',
      '',
      '<script>alert(1)</script>',
      '',
      '<iframe src="https://example.org"/>',
      '',
      '<Widget onLoad={run()} />',
      '',
      '{% embed javascript:run() %}',
      '',
      ':::tip',
      '',
      'Still visible.',
    );
    expect(elements.every(el => ['p', 'strong', 'pre', 'code'].includes(el.tagName))).toBe(true);
    expect(tags('code').at(-1)?.children).toMatchObject([{ value: '<Widget onLoad={run()} />' }]);
    expect(tags('p').at(-2)?.children).toMatchObject([{ value: ':::tip' }]);
    expect(tags('p').at(-1)?.children).toMatchObject([{ value: 'Still visible.' }]);
  });
});
