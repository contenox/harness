import { ResizablePanel, ResizablePanelGroup, ResizablePanelHandle } from '@contenox/ui';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useWideWorkspace } from '../../../hooks/useMediaQuery';
import type { UseWorkspaceFilesResult } from '../../../hooks/useWorkspaceFiles';
import type { PaneAction, PaneState } from '../lib/panes';
import { FileEditorTab } from './FileEditorTab';
import { FileTreePanel } from './FileTreePanel';
import { PaneNotice } from './PaneNotice';
import type { DocumentLayout } from './useDocumentLayout';

export interface FilesPaneProps {
  root: string | null;
  files: UseWorkspaceFilesResult;
  state: PaneState;
  dispatch: (action: PaneAction) => void;
  onOpenFile: (path: string) => void;
  editorFirst?: boolean;
  layout: DocumentLayout;
}

/**
 * Opened files as tabs with the Monaco viewer. On wide windows the project tree lives in the
 * workspace column, so the pane is editor-only; on narrow windows it keeps its own
 * resizable tree above the editor.
 */
export function FilesPane({
  root,
  files,
  state,
  dispatch,
  onOpenFile,
  editorFirst,
  layout,
}: FilesPaneProps) {
  const { t } = useTranslation();
  const wide = useWideWorkspace();
  const showTree = !wide && (!editorFirst || state.navigation === 'files');
  const activeFile = state.activeFile;
  const { editor } = files;
  const { open: openBuffer } = editor;

  const { buffers } = editor;
  useEffect(() => {
    for (const path of state.files) {
      if (!buffers[path]) openBuffer(path);
    }
  }, [state.files, buffers, openBuffer]);

  const tree = (
    <FileTreePanel
      root={root}
      files={files}
      onOpenFile={onOpenFile}
      selectedFilePath={activeFile}
      onPathMoved={(from, to) => dispatch({ type: 'movePath', from, to })}
      onPathDeleted={path => dispatch({ type: 'closeUnder', path })}
    />
  );

  return (
    <>
      {root ? (
        activeFile != null ? (
          <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
            {showTree && (
              <>
                <ResizablePanel className="flex min-h-0 flex-col" style={{ minHeight: 80 }}>
                  {tree}
                </ResizablePanel>
                {!editorFirst && (
                  <ResizablePanelHandle
                    orientation="vertical"
                    aria-label={t('panes.resize_editor')}
                  />
                )}
              </>
            )}
            <ResizablePanel
              ref={layout.surface}
              defaultSize={editorFirst || wide ? undefined : '60%'}
              className={editorFirst && showTree ? 'hidden' : 'flex min-h-0 flex-col'}
              style={{ minHeight: editorFirst || wide ? 0 : 160 }}>
              <FileEditorTab
                key={activeFile}
                path={activeFile}
                layout={layout}
                root={root}
                files={files}
                onOpenFile={onOpenFile}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : wide ? (
          <PaneNotice>{t('panes.pick_file')}</PaneNotice>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">{tree}</div>
        )
      ) : (
        <PaneNotice>{t('panes.no_project')}</PaneNotice>
      )}
    </>
  );
}
