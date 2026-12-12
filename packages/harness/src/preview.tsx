// Isolated desktop render target. No session, file access or application shell.
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './app.css';
import './i18n';
import { draftReport } from './lib/draftReport';
import type { MarkdownDialect } from './lib/markdownFlavors';
import { parseStructure } from './lib/parseDocument';
import MarkdownPreview from './pages/chat/components/MarkdownPreview';

const root = createRoot(document.getElementById('root')!);
const paint = () => new Promise(requestAnimationFrame);

async function renderDraft(markdown: string, dialect: MarkdownDialect, page: number) {
  const parsed = parseStructure(markdown, 'markdown', dialect);
  flushSync(() => root.render(<MarkdownPreview parsed={parsed} current />));
  await document.fonts.ready;
  await paint();
  const reader = document.querySelector<HTMLElement>('article[data-markdown-preview]')!;
  const pages = Math.ceil(reader.scrollHeight / reader.clientHeight);
  if (page > pages) throw new Error('This draft has only ' + pages + ' preview pages.');
  reader.scrollTop = (page - 1) * reader.clientHeight;
  await paint();
  return draftReport(reader, parsed, dialect, page, pages);
}

Object.assign(window, { renderDraft });
