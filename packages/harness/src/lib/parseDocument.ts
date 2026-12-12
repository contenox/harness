import type { OutlineEntry } from '@contenox/ui';
import { slug } from 'github-slugger';
import type { Root } from 'hast';
import { toString } from 'mdast-util-to-string';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { isMap, isScalar, isSeq, LineCounter, parseDocument } from 'yaml';
import { frontMatter, type FrontMatter } from './markdownDocument';
import { featuresFor, previewTree, type MarkdownDialect, type Section } from './markdownFlavors';

export interface DocumentStructure {
  entries: OutlineEntry[];
  tree?: Root;
  header?: FrontMatter;
  title?: string;
  excerpt?: string;
  issueLine?: number;
}

export type DocumentKind = 'markdown' | 'yaml' | 'json';

const commonmark = unified().use(remarkParse);
const parser = commonmark().use(remarkGfm);

function metadata(header: FrontMatter) {
  if (header.format !== 'YAML') return {};
  try {
    const doc = parseDocument(header.raw, { logLevel: 'silent' });
    const issue = doc.errors[0];
    if (issue) return { issueLine: (issue.linePos?.[0]?.line ?? 1) + 1 };
    const title = doc.get('title');
    const excerpt = doc.get('excerpt') ?? doc.get('description');
    return {
      title: typeof title === 'string' ? title : undefined,
      excerpt: typeof excerpt === 'string' ? excerpt : undefined,
    };
  } catch {
    return { issueLine: 1 };
  }
}

// Walk syntax nodes only. Never expand aliases or reserialize user data.
function dataOutline(text: string): OutlineEntry[] {
  const counter = new LineCounter();
  const doc = parseDocument(text, { lineCounter: counter, logLevel: 'silent' });
  const entries: OutlineEntry[] = [];
  function visit(node: unknown, depth: number) {
    if (isMap(node)) {
      for (const { key, value } of node.items) {
        if (!isScalar(key) || !key.range) continue;
        const { line, col } = counter.linePos(key.range[0]);
        entries.push({ title: String(key.value), line, column: col, depth });
        visit(value, depth + 1);
      }
    } else if (isSeq(node)) {
      for (const child of node.items) visit(child, depth);
    }
  }
  visit(doc.contents, 1);
  return entries;
}

export function parseStructure(
  text: string,
  kind: DocumentKind,
  dialect: MarkdownDialect = 'auto',
): DocumentStructure {
  if (kind !== 'markdown') return { entries: dataOutline(text) };
  const features = featuresFor(dialect);
  const header = dialect === 'commonmark' ? undefined : frontMatter(text);
  const info = header ? metadata(header) : {};
  const body = text.slice(header?.bodyOffset ?? 0);
  const root = (dialect === 'commonmark' ? commonmark : parser).parse(body);
  const sections: Section[] = [];
  const slugs = new Map<string, number>();
  const entries: OutlineEntry[] = [];
  const title = root.children.some(node => node.type === 'heading' && node.depth === 1)
    ? undefined
    : info.title;
  if (title) entries.push({ title, depth: 1, line: 1 });
  for (const node of root.children) {
    if (node.type !== 'heading' || !node.position) continue;
    const line = node.position.start.line + (header?.lastLine ?? 0);
    // Docusaurus and MDX accept explicit IDs at the end of a heading.
    const last = node.children.at(-1);
    const id =
      features.docs &&
      last?.type === 'text' &&
      /[ \t]+\{(?:#([\w.:-]+)|\/\*\s*#([\w.:-]+)\s*\*\/)\}\s*$/.exec(last.value);
    const explicit = id ? (id[1] ?? id[2]) : undefined;
    if (id && last?.type === 'text') last.value = last.value.slice(0, id.index);
    const label = toString(node).trim();
    if (!label) continue;
    entries.push({ title: label, depth: node.depth, line });
    // Explicit IDs may contain dots, colons or mixed case. Only normalize
    // generated anchors, then disambiguate both in the same namespace.
    const base = explicit ?? (slug(label) || 'section');
    let anchor = base;
    let suffix = slugs.get(base) ?? 0;
    while (slugs.has(anchor)) anchor = base + '-' + ++suffix;
    slugs.set(base, suffix);
    if (anchor !== base) slugs.set(anchor, 0);
    sections.push({ label, anchor, depth: node.depth });
    node.data = { ...node.data, hProperties: { dataLine: line, dataAnchor: anchor } };
  }
  return { header, ...info, title, entries, tree: previewTree(root, body, sections, features) };
}
