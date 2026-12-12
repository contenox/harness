import { OutlinePanel, outlineSectionAt, type OutlineEntry } from '@contenox/ui';
import type { editor } from 'monaco-editor';
import { useEffect, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { DocumentStructure } from '../../../lib/parseDocument';

import { revealSection } from '../lib/previewNavigation';

interface Props {
  parsed: DocumentStructure | null | undefined;
  source?: editor.IStandaloneCodeEditor;
  preview: RefObject<HTMLDivElement | null>;
  previewOnly: boolean;
  compact: boolean;
  onClose: () => void;
}

export function DocumentOutline({ parsed, source, preview, previewOnly, compact, onClose }: Props) {
  const { t } = useTranslation();
  // Cursor events are frequent. Only re-render when the current section changes.
  const [active, setActive] = useState<OutlineEntry>();
  useEffect(() => {
    if (!previewOnly && source) {
      const update = () => {
        const pos = source.getPosition();
        setActive(outlineSectionAt(parsed?.entries ?? [], pos?.lineNumber ?? 1, pos?.column));
      };
      update();
      const listener = source.onDidChangeCursorPosition(update);
      return () => listener.dispose();
    }
    const reader = preview.current?.querySelector('article');
    if (!reader) return;
    const headings = Array.from(reader.querySelectorAll<HTMLElement>('[data-line]'));
    const update = () => {
      const top = reader.getBoundingClientRect().top + 64;
      let current = 1;
      for (const heading of headings) {
        if (!heading.getClientRects().length) continue;
        if (heading.getBoundingClientRect().top > top) break;
        current = Number(heading.dataset.line);
      }
      setActive(outlineSectionAt(parsed?.entries ?? [], current));
    };
    update();
    reader.addEventListener('scroll', update);
    return () => reader.removeEventListener('scroll', update);
  }, [source, preview, previewOnly, parsed]);

  function jump(entry: OutlineEntry) {
    if (!previewOnly) {
      source?.setPosition({ lineNumber: entry.line, column: entry.column ?? 1 });
      source?.revealLineNearTop(entry.line);
      source?.focus();
    }
    const reader = preview.current?.querySelector('article');
    revealSection(reader?.querySelector<HTMLElement>('[data-line="' + entry.line + '"]'));
    if (previewOnly) reader?.focus({ preventScroll: true });
    setActive(entry);
    if (compact) onClose();
  }

  function close() {
    onClose();
    if (previewOnly) preview.current?.querySelector('article')?.focus({ preventScroll: true });
    else source?.focus();
  }

  return (
    <OutlinePanel
      entries={parsed?.entries ?? []}
      position={active}
      compact={compact}
      docked={!compact}
      onSelect={jump}
      onClose={close}
      labels={{
        title: t('writing.outline'),
        filter: t('writing.filterOutline'),
        close: t('common.close'),
        expand: t('writing.expand'),
        collapse: t('writing.collapse'),
        empty: t(
          parsed === undefined
            ? 'workspace.loading'
            : parsed === null
              ? 'workspace.peek_error'
              : 'writing.noHeadings',
        ),
      }}
    />
  );
}
