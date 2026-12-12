import { Button, InlineNotice, Span } from '@contenox/ui';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DocumentSurface, type DocumentProps } from './DocumentSurface';

const MonacoCompare = lazy(() => import('../../../components/editors/MonacoCompare'));

const WorkspacePreview = lazy(() =>
  import('./WorkspacePreview').then(m => ({ default: m.WorkspacePreview })),
);

function Loading() {
  const { t } = useTranslation();
  return (
    <Span variant="muted" className="block px-1 py-1 text-xs">
      {t('workspace.loading')}
    </Span>
  );
}

export function FileEditorTab(props: DocumentProps) {
  const {
    path,
    files: { editor },
  } = props;
  const { t } = useTranslation();
  const [comparing, setComparing] = useState(false);
  const buffer = editor.buffers[path];
  if (!buffer || buffer.status === 'loading') return <Loading />;
  if (buffer.status === 'error') {
    return <InlineNotice variant="error">{t('workspace.peek_error')}</InlineNotice>;
  }
  if (buffer.status === 'binary') {
    return (
      <Suspense fallback={<Loading />}>
        <WorkspacePreview path={path} base64={buffer.base64} />
      </Suspense>
    );
  }

  const conflict = buffer.conflict;
  const showCompare = comparing && conflict !== null && conflict.diskText !== null;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {buffer.saveError && (
        <InlineNotice variant="error" title={t('editor.save_failed')}>
          {buffer.saveError}
        </InlineNotice>
      )}
      {conflict && (
        <InlineNotice
          variant="warning"
          title={
            conflict.deleted
              ? t('editor.conflict_deleted_title')
              : conflict.reason === 'save'
                ? t('editor.conflict_save_title')
                : t('editor.conflict_disk_title')
          }>
          <span className="block">
            {conflict.deleted ? t('editor.conflict_deleted_body') : t('editor.conflict_body')}
          </span>
          <span className="mt-2 flex flex-wrap gap-2">
            {!conflict.deleted && (
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={() => {
                  setComparing(false);
                  void editor.reload(path);
                }}>
                {t('editor.take_disk')}
              </Button>
            )}
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={() => {
                setComparing(false);
                void editor.overwrite(path);
              }}>
              {conflict.deleted ? t('editor.recreate') : t('editor.keep_mine')}
            </Button>
            {conflict.diskText !== null && (
              <Button type="button" size="xs" variant="ghost" onClick={() => setComparing(c => !c)}>
                {showCompare ? t('editor.hide_compare') : t('editor.compare')}
              </Button>
            )}
          </span>
        </InlineNotice>
      )}
      {showCompare && (
        <Suspense fallback={<Loading />}>
          <MonacoCompare path={path} original={conflict.diskText ?? ''} modified={buffer.text} />
        </Suspense>
      )}
      <div className={showCompare ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}>
        <DocumentSurface {...props} />
      </div>
    </div>
  );
}
