import type { Element, ElementContent, Properties, Root, Text } from 'hast';
import type { Root as Markdown } from 'mdast';
import { toHast } from 'mdast-util-to-hast';

export type MarkdownDialect = 'auto' | 'github' | 'gitlab' | 'devto' | 'docusaurus' | 'commonmark';

// Editing accepts mixed source. A requested publishing target enables only
// its own extensions so an unsupported marker stays visible to the author.
export function featuresFor(dialect: MarkdownDialect) {
  return {
    alerts: dialect === 'auto' || dialect === 'github' || dialect === 'gitlab' ? dialect : null,
    gitlab: dialect === 'auto' || dialect === 'gitlab',
    dev: dialect === 'auto' || dialect === 'devto',
    docs: dialect === 'auto' || dialect === 'docusaurus',
    htmlDetails: dialect !== 'commonmark',
  };
}
type Features = ReturnType<typeof featuresFor>;

export type Section = { label: string; anchor: string; depth: number };

function element(
  tagName: string,
  children: ElementContent[],
  properties: Properties = {},
): Element {
  return { type: 'element', tagName, children, properties };
}

function text(value: string): Text {
  return { type: 'text', value };
}

function callout(kind: string, title: string, body: ElementContent[], fold?: string) {
  const name = kind.toLowerCase();
  const heading = title.trim() || name.charAt(0).toUpperCase() + name.slice(1);
  const label = element(fold ? 'summary' : 'strong', [text(heading)]);
  return element(fold ? 'details' : 'aside', [label, ...body], {
    dataAlert: name,
    ...(fold && { open: fold === '+' }),
  });
}

// GitHub alerts and GitLab/Obsidian titles share the same quote marker.
function quote(node: Element, source: string, dialect: NonNullable<Features['alerts']>) {
  const first = node.children.find(child => child.type === 'element');
  if (first?.tagName !== 'p') return node;
  const marker = first.children[0];
  if (marker?.type !== 'text') return node;
  if (marker.position && source[marker.position.start.offset!] === '\\') return node;
  const match =
    /^\[!(note|tip|important|warning|caution|info|danger|example|success|question|quote)\]([+-]?)[ \t]*([^\r\n]*)(?:\r?\n|$)/i.exec(
      marker.value,
    );
  if (!match) return node;
  if (dialect !== 'auto') {
    if (match[2] || !/^(note|tip|important|warning|caution)$/i.test(match[1])) return node;
    if (dialect === 'github' && match[3].trim()) return node;
  }
  marker.value = marker.value.slice(match[0].length);
  if (!marker.value && first.children.length === 1)
    node.children.splice(node.children.indexOf(first), 1);
  return callout(match[1], match[3], node.children, match[2]);
}

function changes(node: Text): ElementContent[] {
  const parts: ElementContent[] = [];
  let i = 0;
  for (const match of node.value.matchAll(
    /\{([+-])([^{}\r\n]+?)\1\}|\[([+-])([^[\]\r\n]+?)\3\]/g,
  )) {
    if (match.index > i) parts.push(text(node.value.slice(i, match.index)));
    parts.push(
      element((match[1] ?? match[3]) === '+' ? 'ins' : 'del', [text(match[2] ?? match[4])]),
    );
    i = match.index + match[0].length;
  }
  if (!i) return [node];
  if (i < node.value.length) parts.push(text(node.value.slice(i)));
  return parts;
}

function decorate(node: Element, source: string, features: Features): Element {
  if (node.tagName === 'pre') {
    const code = node.children[0];
    const meta = code?.type === 'element' && code.data?.meta;
    const title = typeof meta === 'string' && /(?:^|\s)title=(["'])(.+?)\1/.exec(meta);
    if (features.docs && title) node.properties.dataTitle = title[2];
    return node;
  }
  if (node.tagName === 'code' || node.tagName === 'a') return node;
  node.children = node.children.flatMap((child): ElementContent[] => {
    if (child.type === 'element') return [decorate(child, source, features)];
    if (features.gitlab && child.type === 'text' && /[[{][+-]/.test(child.value)) {
      const raw =
        child.position && source.slice(child.position.start.offset, child.position.end.offset);
      if (!raw || !/\\[[{][+-]/.test(raw)) return changes(child);
    }
    return [child];
  });
  return features.alerts && node.tagName === 'blockquote'
    ? quote(node, source, features.alerts)
    : node;
}

function contents(sections: Section[]) {
  return element(
    'nav',
    sections.map(({ label, anchor, depth }) =>
      element('a', [text(label)], { href: '#' + anchor, dataDepth: depth }),
    ),
    { dataToc: true },
  );
}

// A DEV embed is a link. No remote scripts, previews or images are fetched.
function embed(raw: string) {
  const url =
    /^\{%\s*(?:embed|link|post|youtube|github|twitter)\s+(https?:\/\/[^\s<>]+)(?:\s+[^%]*)?%\}$/i.exec(
      raw,
    )?.[1];
  if (!url) return;
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) return;
    return element('p', [element('a', [text(url)], { href: parsed.href })], { dataEmbed: true });
  } catch {
    return;
  }
}

const start = /^(:{3,})(note|tip|info|warning|danger|caution)(?:\[([^\]\n]*)\])?[ \t]*$/i;
const details = /^<details( open)?>\s*<summary>([^<>]+)<\/summary>$/i;
const disclosure = /^\{%\s*(details|spoiler|collapsible)\s+(.+?)\s*%\}$/i;

function opening(line: string, features: Features) {
  const alert = features.docs && start.exec(line);
  if (alert)
    return {
      close: alert[1],
      wrap: (body: ElementContent[]) => callout(alert[2], alert[3] ?? '', body),
    };
  const html = features.htmlDetails ? details.exec(line) : null;
  const liquid = features.dev ? disclosure.exec(line) : null;
  if (!html && !liquid) return;
  const summary = element('summary', [text(html?.[2] ?? liquid![2])]);
  return {
    close: liquid ? 'end' + liquid[1] : '</details>',
    wrap: (body: ElementContent[]) => element('details', [summary, ...body], { open: !!html?.[1] }),
  };
}

// CommonMark may put a delimiter, the body and its closing delimiter in one
// paragraph. Split just those boundary lines, retaining inline formatting.
function boundaries(p: Element, features: Features): Element[] {
  const first = p.children[0];
  const parts: Element[] = [];
  if (first?.type === 'text') {
    const leading = /^([^\r\n]+)\r?\n/.exec(first.value);
    if (leading && opening(leading[1], features)) {
      first.value = first.value.slice(leading[0].length);
      parts.push(element('p', [text(leading[1])]));
    }
  }
  parts.push(p);
  const last = p.children.at(-1);
  if (last?.type !== 'text') return parts;
  const end = /\r?\n(:{3,}|\{%\s*end(?:details|spoiler|collapsible)\s*%\})[ \t]*$/.exec(last.value);
  if (!end) return parts;
  last.value = last.value.slice(0, end.index);
  return [...parts, element('p', [text(end[1])])];
}

function blocks(tree: Root, source: string, sections: Section[], features: Features) {
  const output: ElementContent[] = [];
  // Repeated TOC directives must not multiply a large document by its heading count.
  let hasContents = false;
  const stack: (NonNullable<ReturnType<typeof opening>> & { index: number })[] = [];
  function append(node: Element) {
    const child = node.children[0];
    if (node.tagName === 'p' && node.children.length === 1 && child.type === 'text') {
      const line = child.value.trim();
      const last = stack.at(-1);
      const closing = /^\{%\s*(end\w+)\s*%\}$/.exec(line)?.[1] ?? line;
      if (last && closing === last.close) {
        stack.pop();
        const body = output.splice(last.index);
        output.push(last.wrap(body.slice(1)));
        return;
      }
      const block = opening(line, features);
      if (block && stack.length < 24) stack.push({ ...block, index: output.length });
    }
    output.push(node);
  }
  for (const node of tree.children) {
    if (node.type === 'doctype') continue;
    if (node.type !== 'element') {
      output.push(node);
      continue;
    }
    if (node.tagName === 'p' && node.position) {
      const raw = source.slice(node.position.start.offset, node.position.end.offset).trim();
      if (
        features.gitlab &&
        !hasContents &&
        sections.length &&
        /^(?:\[\[_TOC_\]\]|\[TOC\])$/i.test(raw)
      ) {
        hasContents = true;
        output.push(contents(sections));
        continue;
      }
      if (features.dev && raw.startsWith('{%')) {
        const first = node.children[0];
        const last = node.children.at(-1);
        const open =
          first?.type === 'text' &&
          /^\{%\s*(details|spoiler|collapsible)\s+(.+?)\s*%\}[ \t]+/.exec(first.value);
        const close = last?.type === 'text' && /[ \t]+\{%\s*end(\w+)\s*%\}$/.exec(last.value);
        if (
          open &&
          close &&
          open[1] === close[1] &&
          first.type === 'text' &&
          last?.type === 'text'
        ) {
          first.value = first.value.slice(open[0].length);
          last.value = last.value.slice(0, -close[0].length);
          output.push(element('details', [element('summary', [text(open[2])]), node]));
          continue;
        }
      }
      const link = features.dev && raw.startsWith('{%') && embed(raw);
      if (link) {
        output.push(link);
        continue;
      }
      if (raw.startsWith('\\')) output.push(node);
      else for (const part of boundaries(node, features)) append(part);
    } else output.push(node);
  }
  tree.children = output;
}

export function previewTree(
  root: Markdown,
  source: string,
  sections: Section[],
  features: Features,
) {
  const tree = toHast(root, {
    handlers: {
      html(state, node, parent) {
        if (parent?.type !== 'root') return;
        // Only recognize a plain disclosure pair. Never parse arbitrary HTML or MDX.
        const value = node.value.trim();
        if (!features.htmlDetails || (!details.test(value) && value !== '</details>')) {
          if (value.startsWith('<!--')) return;
          // CommonMark can consume a whole MDX component, including its body,
          // as an HTML block. Keep its source readable in the static preview.
          return element('pre', [element('code', [text(node.value)])]);
        }
        const marker = element('p', [text(value)]);
        state.patch(node, marker);
        return marker;
      },
    },
  });
  if (tree.type !== 'root') throw new Error('Expected a Markdown document');
  blocks(tree, source, sections, features);
  for (const [index, node] of tree.children.entries()) {
    if (node.type === 'element') tree.children[index] = decorate(node, source, features);
  }
  return tree;
}
