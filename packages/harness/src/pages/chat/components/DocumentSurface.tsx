import { ResizablePanelHandle } from '@contenox/ui';
import type { editor as monacoEditor } from 'monaco-editor';
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useDocumentStructure } from '../../../hooks/useDocumentStructure';
import type { UseWorkspaceFilesResult } from '../../../hooks/useWorkspaceFiles';
import { previewFormat } from '../lib/previewFormat';
import { DocumentOutline } from './DocumentOutline';
import { DocumentStatus } from './DocumentStatus';
import type { DocumentLayout } from './useDocumentLayout';

export interface DocumentProps {
  path: string;
  root: string | null;
  files: Pick<UseWorkspaceFilesResult, 'editor' | 'files'>;
  layout: DocumentLayout;
  onOpenFile: (path: string) => void;
}

const MonacoView = lazy(() => import('../../../components/editors/MonacoView'));
const MarkdownPreview = lazy(() => import('./MarkdownPreview'));
const WorkspacePreview = lazy(() =>
  import('./WorkspacePreview').then(m => ({ default: m.WorkspacePreview })),
);

function PreviewDivider({ preview }: { preview: RefObject<HTMLDivElement | null> }) {
  const { t } = useTranslation();
  return (
    <ResizablePanelHandle
      className="z-10"
      aria-label={t('writing.resizePreview')}
      aria-orientation="vertical"
      onKeyDown={event => {
        const panel = preview.current;
        if (!panel) return;
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          panel.style.flexBasis =
            String(panel.offsetWidth + (event.key === 'ArrowLeft' ? 32 : -32)) + 'px';
        }
      }}
      onDoubleClick={() => preview.current?.style.removeProperty('flex-basis')}
    />
  );
}

// Preserve the source editor and its undo stack while switching document views.
export function DocumentSurface({ path, files, layout, root, onOpenFile }: DocumentProps) {
  const { editorFirst, view, outlineKind, outlineOpen, compact, toggleOutline, togglePreview } =
    layout;
  const { editor } = files;
  const buffer = editor.buffers[path];
  const { t } = useTranslation();
  const loading = <span className="p-2 text-xs">{t('workspace.loading')}</span>;
  const [source, setSource] = useState<monacoEditor.IStandaloneCodeEditor>();
  const preview = useRef<HTMLDivElement>(null);
  const hasPreview = !!previewFormat(path);
  const [sourceChoice, setShowSource] = useState<boolean | null>(view ? true : null);
  useEffect(() => {
    if (view) setShowSource(choice => choice ?? true);
  }, [view]);

  const split = view === 'split';
  const previewOnly = view ? view === 'preview' : hasPreview && !sourceChoice;
  useEffect(() => {
    const target = layout.reveal;
    if (!target) return;
    if (previewOnly) {
      if (view) layout.setView('edit');
      else setShowSource(true);
      return;
    }
    const model = source?.getModel();
    if (!source || !model) return;
    // Never select stale text that typing could unintentionally overwrite.
    const line = Math.min(target.line, model.getLineCount());
    if (target.etag === buffer.etag && buffer.base === buffer.text) {
      source.setSelection({
        startLineNumber: line,
        startColumn: target.column,
        endLineNumber: target.endLine,
        endColumn: target.endColumn,
      });
    } else {
      source.setPosition({ lineNumber: line, column: 1 });
    }
    source.revealLineInCenter(line);
    source.focus();
    layout.onRevealed();
  }, [source, layout, buffer, previewOnly, view]);
  const prose = editorFirst && layout.capabilities.prose;
  const markdown = outlineKind === 'markdown';
  const needsStructure = outlineOpen || split || view === 'preview';
  const { document: parsed, current } = useDocumentStructure(
    buffer.text,
    needsStructure ? outlineKind : undefined,
  );
  const save = () => void editor.save(path);
  const status = (
    <DocumentStatus
      buffer={buffer}
      onSave={save}
      prose={prose}
      markdown={markdown}
      previewOnly={previewOnly}
      onToggleSource={hasPreview && !view ? () => setShowSource(!sourceChoice) : undefined}
    />
  );

  function shortcut(event: KeyboardEvent) {
    if (
      !event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.repeat ||
      event.nativeEvent.isComposing
    )
      return;
    if (event.code === 'KeyO' && outlineKind) {
      toggleOutline();
      if (outlineOpen) {
        if (previewOnly) preview.current?.focus();
        else source?.focus();
      }
    } else if (event.code === 'KeyP' && view) {
      togglePreview();
      // Keep the shortcut usable even when the element that had focus was just hidden.
      requestAnimationFrame(() => {
        if (view === 'edit' && !layout.canSplit) preview.current?.focus();
        else source?.focus();
      });
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  const outline = outlineOpen && (
    <DocumentOutline
      parsed={parsed}
      source={source}
      preview={preview}
      previewOnly={previewOnly}
      compact={compact}
      onClose={toggleOutline}
    />
  );
  return (
    <>
      {!editorFirst && <div className="flex shrink-0 items-center py-1">{status}</div>}
      <div className="relative flex min-h-0 min-w-0 flex-1" onKeyDownCapture={shortcut}>
        {compact ? outline : layout.outlineHost && createPortal(outline, layout.outlineHost)}
        <div className="flex min-h-0 min-w-0 flex-1">
          {(view || !previewOnly || sourceChoice !== null) && (
            <div className={previewOnly ? 'hidden' : 'flex min-h-0 min-w-0 flex-1 flex-col'}>
              <Suspense fallback={loading}>
                <MonacoView
                  cwd={root}
                  path={path}
                  value={buffer.text}
                  scrollResetKey={buffer.reloads}
                  writing={prose}
                  onReady={setSource}
                  footer={editorFirst && !previewOnly ? status : undefined}
                  options={{ readOnly: false }}
                  onChange={text => editor.edit(path, text)}
                  onSave={save}
                />
              </Suspense>
            </div>
          )}
          {split && <PreviewDivider preview={preview} />}
          {(previewOnly || split) && (
            <div
              key={split ? 'side' : 'full'}
              ref={preview}
              role="region"
              tabIndex={-1}
              aria-label={t('preview.rendered')}
              className={
                split
                  ? 'flex min-h-0 max-w-[calc(100%-320px)] min-w-80 shrink-0 basis-1/2 flex-col'
                  : 'flex min-h-0 min-w-0 flex-1 flex-col'
              }>
              <Suspense fallback={loading}>
                {markdown ? (
                  <MarkdownPreview
                    current={current}
                    parsed={parsed}
                    source={split ? source : undefined}
                    path={path}
                    files={files.files}
                    onOpenFile={onOpenFile}
                  />
                ) : (
                  <WorkspacePreview path={path} text={buffer.text} />
                )}
              </Suspense>
              {editorFirst && previewOnly && (
                <div className="border-line flex border-t py-1">{status}</div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
