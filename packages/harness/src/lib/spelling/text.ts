export interface SpellingLine {
  line: number;
  text: string;
}
export interface SpellingIssue {
  line: number;
  start: number;
  end: number;
  word: string;
}

// Store fence state at line boundaries so scrolling into a fenced block is
// independent of which lines Monaco currently renders.
export class MarkdownFences {
  private after: string[] = [''];
  invalidate(line: number) {
    this.after.length = Math.min(this.after.length, line);
  }
  lines(
    first: number,
    last: number,
    textAt: (n: number) => string,
    headerLines = 0,
  ): SpellingLine[] {
    const rows: SpellingLine[] = [];
    for (let n = Math.min(first, this.after.length); n <= last; n++) {
      if (n <= headerLines) {
        this.after[n] = '';
        continue;
      }
      const text = textAt(n);
      const before = this.after[n - 1];
      const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
      let after = before;
      if (match) {
        if (!before && !(match[1][0] === '`' && match[2].includes('`'))) after = match[1];
        else if (
          before &&
          match[1][0] === before[0] &&
          match[1].length >= before.length &&
          !match[2].trim()
        )
          after = '';
      }
      this.after[n] = after;
      if (n >= first && !before && !after) rows.push({ line: n, text });
    }
    return rows;
  }
}

// Pair equal-length backtick runs without retrying a delimiter at each column.
function maskInlineCode(text: string): string {
  const runs = Array.from(text.matchAll(/`+/g));
  const nearest = new Map<number, number>();
  const closing: number[] = [];
  for (let i = runs.length - 1; i >= 0; i--) {
    const length = runs[i][0].length;
    closing[i] = nearest.get(length) ?? -1;
    nearest.set(length, i);
  }
  const parts: string[] = [];
  let from = 0;
  for (let i = 0; i < runs.length; i++) {
    const next = closing[i];
    if (next === -1) continue;
    const start = runs[i].index!;
    let slash = start;
    while (slash > 0 && text[slash - 1] === '\\') slash--;
    if ((start - slash) % 2 !== 0) continue;
    const end = runs[next].index! + runs[next][0].length;
    parts.push(text.slice(from, start), ' '.repeat(end - start));
    from = end;
    i = next;
  }
  if (!parts.length) return text;
  parts.push(text.slice(from));
  return parts.join('');
}

export function spellingIssues(
  lines: SpellingLine[],
  markdown: boolean,
  correct: (word: string) => boolean,
): SpellingIssue[] {
  const issues: SpellingIssue[] = [];
  for (const { line, text } of lines) {
    // Replace skipped spans with spaces to retain Monaco's UTF-16 columns.
    const mask = (match: string) => ' '.repeat(match.length);
    let prose = text;
    if (markdown) {
      if (prose.includes('`')) prose = maskInlineCode(prose);
      prose = prose.replace(/\]\((?:[^()\s]|\([^()\s]*\))+(?:\s+"[^"]*")?\)|<[^<>]+>/g, mask);
    }
    prose = prose.replace(/(?:https?:\/\/|www\.)\S+/giu, mask);
    if (prose.includes('@')) {
      // Consume each candidate once. Requiring an @ after the local part would
      // restart the match at every character of a long word or pasted token.
      prose = prose.replace(/[\p{L}\p{M}\d_.+-]+(?:@[\w.-]+\.[a-z]{2,})?/giu, part =>
        part.includes('@') ? mask(part) : part,
      );
    }
    for (const m of prose.matchAll(/\p{L}[\p{L}\p{M}]*(?:[’'][\p{L}\p{M}]+)*/gu)) {
      const word = m[0];
      if (word.length < 2 || word.length > 80 || correct(word)) continue;
      const start = m.index! + 1;
      issues.push({ line, start, end: start + word.length, word });
    }
  }
  return issues;
}
