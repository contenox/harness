// These names are also the public MCP schema. Match rendered elements, never
// keywords in the source, so a bold "Tip" cannot pass as a native callout.
const checks = {
  table: report => report.tables > 0,
  toc: report => report.tableOfContents,
  disclosure: report => report.disclosures > 0,
  embed: report => report.embeds > 0,
  task: report => report.tasks > 0,
  ...Object.fromEntries(['tip', 'note', 'warning', 'important', 'caution', 'info', 'danger']
    .map(kind => [kind, report => report.alerts.includes(kind)])),
};

const blockNames = Object.keys(checks);

function example(dialect, block, title) {
  if (dialect === 'commonmark') return;
  if (block === 'table') return '| Name | Role |\n| --- | --- |\n| Lee | Editor |';
  if (block === 'task') return '- [ ] Review the draft';
  if (block === 'toc' && dialect === 'gitlab') return '[[_TOC_]]';
  if (block === 'embed' && dialect === 'devto') return '{% embed https://example.org/article %}';
  if (block === 'disclosure') return dialect === 'devto'
    ? '{% details ' + (title || 'Title') + ' %}\nBody\n{% enddetails %}'
    : '<details>\n<summary>Title</summary>\n\nBody\n\n</details>';
  if (['github', 'gitlab'].includes(dialect) && /^(note|tip|warning|important|caution)$/.test(block)) {
    return '> [!' + block.toUpperCase() + ']' + (dialect === 'gitlab' && title ? ' ' + title : '') + '\n> Body';
  }
  if (dialect === 'docusaurus' && /^(note|tip|warning|info|danger)$/.test(block)) {
    return ':::' + block + '[' + (title || 'Title') + ']\nBody\n:::';
  }
}

// Lead with the outcome. Include a relevant repair example only after failure,
// so the model need not carry the full syntax guide in every conversation.
function checkDraft(report, expected = [], title) {
  const missingBlocks = [...new Set(expected)].filter(kind => !checks[kind](report));
  const warnings = [...report.warnings];
  if (title && !report.blockTitles.some(block => block.title === title && (!expected.length || expected.includes(block.kind)))) {
    const kind = expected.find(name => ['disclosure', 'tip', 'note', 'warning', 'important', 'caution', 'info', 'danger'].includes(name));
    const syntax = kind && example(report.dialect, kind, title);
    warnings.push('The title "' + title + '" is missing from the requested block itself.' +
      (syntax && syntax.includes(title) ? ' Use this syntax:\n' + syntax : ' Check whether the target supports custom titles.'));
  }
  for (const kind of missingBlocks) {
    const syntax = example(report.dialect, kind, title);
    warnings.push(syntax
      ? 'Missing ' + kind + '. Use this syntax with your own content:\n' + syntax
      : 'The local ' + report.dialect + ' preview does not support a native ' + kind + ' block. Explain that limit.');
  }
  return {
    result: warnings.length
      ? 'Needs review. Only check again if you changed the source. Stop after two repairs and explain remaining issues.'
      : 'Local preview complete. Deliver this source if the layout looks correct.',
    missingBlocks, ...report, warnings,
  };
}

module.exports = { blockNames, checkDraft };
