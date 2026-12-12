export const markdownExtensions = 'md markdown mdown mdx mdwn mkd mkdn rmd qmd';

export type FrontMatter = {
  format: 'YAML' | 'TOML';
  raw: string;
  bodyOffset: number;
  lastLine: number;
};

// Keep offsets in the original UTF-16 source. A closing marker inside an
// indented YAML block scalar is part of that scalar, even if it reads "---".
export function frontMatter(text: string): FrontMatter | undefined {
  const opening = /^\uFEFF?(---|\+\+\+)[ \t]*(?:\r\n|\n)/.exec(text);
  if (!opening) return;
  const yaml = opening[1] === '---';
  const closing = yaml ? /^(?:---|\.\.\.)[ \t]*\r?$/gm : /^\+\+\+[ \t]*\r?$/gm;
  const start = opening[0].length;
  closing.lastIndex = start;
  const match = closing.exec(text);
  if (!match) return;
  const raw = text.slice(start, match.index);
  // A pair of horizontal rules around ordinary paragraphs is still Markdown.
  const lines = raw.split('\n');
  const first = lines.find(line => line.trim() && !line.trimStart().startsWith('#'));
  if (first && !(yaml ? /^\s*(?:[^:]+:(?:\s|$)|[{[]|-\s|\?\s)/ : /^\s*(?:[^=]+=|\[)/).test(first))
    return;
  if (!first && raw.trim()) return;
  const bodyOffset = closing.lastIndex + (text[closing.lastIndex] === '\n' ? 1 : 0);
  return { format: yaml ? 'YAML' : 'TOML', raw, bodyOffset, lastLine: lines.length + 1 };
}

// Local references may be relative filenames or a published URL path whose
// last component matches a unique Markdown file in the open workspace.
export function documentTarget(href: string, from: string, files: readonly { path: string }[]) {
  if (!href || href.startsWith('//') || /^[a-z][\w+.-]*:/i.test(href)) return;
  let path: string;
  try {
    path = decodeURIComponent(href.split(/[?#]/)[0]);
  } catch {
    return;
  }
  if (!path || path.includes('\\') || path.includes('\0')) return;
  const parts = path.startsWith('/') ? [] : from.split('/').slice(0, -1);
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!parts.length) return;
      parts.pop();
    } else parts.push(part);
  }
  const exact = parts.join('/');
  if (files.some(file => file.path === exact)) return exact;
  if (files.some(file => file.path === exact + '.md')) return exact + '.md';
  if (!path.startsWith('/') || !parts.length) return;
  const filename = parts[parts.length - 1] + '.md';
  const matches = files.filter(file => file.path.split('/').pop() === filename);
  if (matches.length === 1) return matches[0].path;
}
