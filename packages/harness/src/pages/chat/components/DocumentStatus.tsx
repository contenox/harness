import { DocumentStatus as Status } from '@contenox/ui';
import { useTranslation } from 'react-i18next';
import { isDirty, type EditorBuffer } from '../../../lib/editorBuffers';
import { frontMatter } from '../../../lib/markdownDocument';

interface Props {
  buffer: EditorBuffer;
  prose: boolean;
  markdown: boolean;
  previewOnly: boolean;
  onSave: () => void;
  onToggleSource?: () => void;
}

export function DocumentStatus({
  buffer,
  prose,
  markdown,
  previewOnly,
  onSave,
  onToggleSource,
}: Props) {
  const { t } = useTranslation();
  const dirty = isDirty(buffer);
  const conflict = buffer.conflict;
  const body = markdown
    ? buffer.text.slice(frontMatter(buffer.text)?.bodyOffset ?? 0)
    : buffer.text;
  const count = prose
    ? (body.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0)
    : buffer.text.split('\n').length;
  const unit = prose
    ? t(count === 1 ? 'writing.word' : 'writing.words')
    : t(count === 1 ? 'workspace.line' : 'workspace.lines');
  return (
    <Status
      countLabel={count + ' ' + unit}
      labels={{
        saved: t('editor.saved'),
        unsaved: t('editor.unsaved'),
        saving: t('editor.saving'),
        save: t('editor.save'),
      }}
      state={buffer.saving ? 'saving' : dirty ? 'unsaved' : 'saved'}
      saveDisabled={conflict !== null}
      onSave={onSave}
      toggleView={
        onToggleSource && {
          label: t(previewOnly ? 'preview.source' : 'preview.rendered'),
          onClick: onToggleSource,
        }
      }
    />
  );
}
