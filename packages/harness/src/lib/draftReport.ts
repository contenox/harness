import type { MarkdownDialect } from './markdownFlavors';
import type { DocumentStructure } from './parseDocument';

// Describe only blocks produced by the renderer. Raw source markers and code
// examples are insufficient evidence that a publishing feature worked.
export function draftReport(
  reader: HTMLElement,
  parsed: DocumentStructure,
  dialect: MarkdownDialect,
  page: number,
  pages: number,
) {
  const warnings = new Set<string>();
  if (parsed.issueLine) warnings.add('Invalid YAML at line ' + parsed.issueLine);
  for (const p of reader.querySelectorAll('p, h1, h2, h3, h4, h5, h6')) {
    const clone = p.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('code').forEach(el => el.remove());
    const prose = clone.textContent?.trim() ?? '';
    if (prose.includes('\\n') && !prose.includes('\n')) {
      warnings.add('Check for escaped line breaks. Use real newlines between blocks.');
    }
    const label = /^(tip|warning|info|danger|note)(?:\s*:|\s*$)/i.exec(prose)?.[1]?.toLowerCase();
    if (label && dialect === 'docusaurus' && !p.closest('[data-alert]')) {
      warnings.add(
        'Plain ' +
          label +
          ' label. For a callout, use :::' +
          label +
          '[Title] on its own line, then the body, then ::: on its own line.',
      );
    }
    if (dialect === 'devto' && /\{%\s*summary\b/i.test(prose)) {
      warnings.add(
        'Remove the {% summary %} tag. Put the title in {% details Title %} and close the example with {% enddetails %}.',
      );
    }
    const marker =
      /(?:^|\n)\s*(:{3,}\w*|\[!\w+\]|\{%[ \t]*\w+|\[\[?TOC\]?\])|(?:\{\+|\{-|\[\+|\[-)\S+/i.exec(
        prose,
      );
    if (marker && !(dialect === 'devto' && /\{%\s*summary\b/i.test(marker[0])))
      warnings.add('Literal markup in ' + dialect + ' preview: ' + marker[0].trim().slice(0, 40));
    if (warnings.size >= 5) break;
  }
  if ([...reader.querySelectorAll('table, pre')].some(el => el.scrollWidth > el.clientWidth + 1))
    warnings.add('A table or code block overflows horizontally.');
  // Read labels from the rendered blocks. A nearby heading is independent
  // of a callout, even if the source author intended it as the title.
  const alertNodes = [...reader.querySelectorAll<HTMLElement>('[data-alert]')];
  const disclosures = [
    ...reader.querySelectorAll<HTMLElement>('details:not([data-document-properties])'),
  ];
  const blockTitles = [...alertNodes, ...disclosures].map(el => ({
    kind: el.dataset.alert ?? 'disclosure',
    title: el.firstElementChild?.textContent?.trim().slice(0, 120) ?? '',
  }));
  return {
    dialect,
    page,
    pages,
    headings: parsed.entries.length,
    tables: reader.querySelectorAll('table').length,
    tableOfContents: !!reader.querySelector('[data-toc]'),
    disclosures: disclosures.length,
    blockTitles: blockTitles.slice(0, 20),
    tasks: reader.querySelectorAll('input[type="checkbox"]').length,
    embeds: reader.querySelectorAll('[data-embed]').length,
    alerts: [...new Set(alertNodes.map(el => el.dataset.alert))],
    warnings: [...warnings],
    scope:
      'Local static rendering. External embeds and MDX components do not run. Site themes may differ.',
  };
}
