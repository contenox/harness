import { DocumentToolbar } from '@contenox/ui';
import { useTranslation } from 'react-i18next';
import type { DocumentLayout } from './useDocumentLayout';

export function DocumentActions({ layout }: { layout: DocumentLayout }) {
  const { t } = useTranslation();
  if (!layout.view && !layout.outlineKind) return null;
  return (
    <DocumentToolbar
      labels={{
        outline: t('writing.outline'),
        view: t('writing.documentView'),
        edit: t('writing.edit'),
        split: t('writing.split'),
        preview: t('preview.rendered'),
      }}
      view={layout.view}
      canSplit={layout.canSplit}
      onViewChange={layout.setView}
      outlineOpen={layout.outlineOpen}
      onToggleOutline={layout.outlineKind ? layout.toggleOutline : undefined}
      outlineShortcut="Alt+O"
      previewShortcut="Alt+P"
    />
  );
}
