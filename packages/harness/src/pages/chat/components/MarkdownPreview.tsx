import { toJsxRuntime, type Components } from 'hast-util-to-jsx-runtime';
import type { editor } from 'monaco-editor';
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { defaultUrlTransform } from 'react-markdown';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import { useDocumentStructure } from '../../../hooks/useDocumentStructure';
import { documentTarget } from '../../../lib/markdownDocument';
import { languageForPath } from '../../../lib/missionChanges';
import type { DocumentStructure } from '../../../lib/parseDocument';
import type { WorkspaceFileRef } from '../lib/mentions';
import { followFragment } from '../lib/previewNavigation';
import styles from './MarkdownPreview.module.css';

const Highlight = memo(function Highlight({ code, language }: { code: string; language: string }) {
  const element = useRef<HTMLElement>(null);
  const [highlight, setHighlight] = useState<{ code: string; language: string; html: string }>();
  useEffect(() => {
    let active = true;
    const colorize = () =>
      void import('monaco-editor')
        .then(m => {
          const id =
            m.languages
              .getLanguages()
              .find(l => l.id === language || l.aliases?.some(a => a.toLowerCase() === language))
              ?.id ?? languageForPath('x.' + language);
          return m.editor.colorize(code, id, {});
        })
        .then(colors => {
          if (active) setHighlight({ code, language, html: colors });
        })
        .catch(() => {});
    const observer = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        colorize();
      },
      { rootMargin: '250px' },
    );
    if (element.current) observer.observe(element.current);
    return () => {
      observer.disconnect();
      active = false;
    };
  }, [code, language]);
  // Monaco escapes the source while generating syntax-colored spans.
  return highlight?.code === code && highlight.language === language ? (
    <code
      ref={element}
      className="monaco-editor"
      dangerouslySetInnerHTML={{ __html: highlight.html }}
    />
  ) : (
    <code ref={element}>{code}</code>
  );
});

const components: Partial<Components> = {
  img: ({ alt }) => <span>{alt}</span>,
  a: ({ href, children, ...props }) => {
    const safe = href && defaultUrlTransform(href);
    if (!safe) return <span>{children}</span>;
    const external = /^https?:\/\//i.test(safe);
    return (
      <a {...props} href={safe} target={external ? '_blank' : undefined} rel="noreferrer">
        {children}
      </a>
    );
  },
  code: ({ className, children }) => {
    const language = className?.match(/language-(\S+)/)?.[1];
    return language ? (
      <Highlight language={language} code={String(children)} />
    ) : (
      <code>{children}</code>
    );
  },
};

interface MarkdownPreviewProps {
  text?: string;
  parsed?: DocumentStructure | null;
  current?: boolean;
  source?: editor.IStandaloneCodeEditor;
  path?: string;
  files?: WorkspaceFileRef[];
  onOpenFile?: (path: string) => void;
}

export default memo(function MarkdownPreview({
  text,
  parsed,
  current,
  source,
  path,
  files,
  onOpenFile,
}: MarkdownPreviewProps) {
  const { t } = useTranslation();
  const standalone = useDocumentStructure(text ?? '', text === undefined ? undefined : 'markdown');
  const doc = text === undefined ? parsed : standalone.document;
  const ready = text === undefined ? current : standalone.current;
  const reader = useRef<HTMLElement>(null);
  const tree = doc?.tree;
  const rendered = useMemo(
    () => tree && toJsxRuntime(tree, { Fragment, jsx, jsxs, components }),
    [tree],
  );
  useEffect(() => {
    const node = reader.current;
    if (!source || !node) return;
    const followSource = () => {
      const travel = source.getScrollHeight() - source.getLayoutInfo().height;
      if (travel > 0)
        node.scrollTop = (source.getScrollTop() / travel) * (node.scrollHeight - node.clientHeight);
    };
    followSource();
    const listener = source.onDidScrollChange(followSource);
    return () => listener.dispose();
  }, [source, tree]);

  function followLink(event: MouseEvent<HTMLElement>) {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    const href = link?.getAttribute('href');
    if (!href || /^(https?:\/\/|mailto:)/i.test(href)) return;
    // Keep fragment navigation inside this preview, away from the app's hash router.
    event.preventDefault();
    if (href === '#') return;
    if (href.startsWith('#')) {
      if (reader.current) followFragment(reader.current, href.slice(1));
      return;
    }
    const match = files && path && documentTarget(href, path, files);
    if (match) onOpenFile?.(match);
  }

  if (doc === null)
    return (
      <p role="alert" className="p-3 text-sm">
        {t('workspace.peek_error')}
      </p>
    );
  if (!doc) return <p className="text-text-muted p-3 text-sm">{t('workspace.loading')}</p>;
  return (
    <article
      ref={reader}
      data-markdown-preview=""
      aria-busy={!ready}
      className={styles.document}
      tabIndex={0}
      onClick={followLink}>
      <div className={styles.page}>
        {doc.header && (
          <details data-document-properties="" className={styles.properties}>
            <summary>
              {t('writing.properties')} · {doc.header.format}
              {doc.issueLine && (
                <span role="alert" className="text-text-error ml-2">
                  {t('writing.yamlIssue', { line: doc.issueLine })}
                </span>
              )}
            </summary>
            <pre>{doc.header.raw}</pre>
          </details>
        )}
        {doc.title && <h1 data-line={1}>{doc.title}</h1>}
        {doc.excerpt && <p className={styles.excerpt}>{doc.excerpt}</p>}
        {rendered}
      </div>
    </article>
  );
});
