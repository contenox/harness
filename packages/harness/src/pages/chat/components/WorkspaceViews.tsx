import { IconButton, PaneFrame, ResizablePanelHandle } from '@contenox/ui';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useToolDock, useWideWorkspace } from '../../../hooks/useMediaQuery';
import { BrowserPane } from '../../BrowserPage';
import type { useChatSession } from '../hooks/useChatSession';
import type { PaneKind } from '../lib/panes';
import { DiffPane } from './DiffPane';
import { DocumentActions } from './DocumentActions';
import { FilesPane } from './FilesPane';
import { PaneTabs } from './PaneTabs';
import { SearchPane } from './SearchPane';
import { TerminalPane } from './TerminalPane';
import { useDocumentLayout } from './useDocumentLayout';

interface Props {
  chat: ReturnType<typeof useChatSession>;
  editorFirst: boolean;
  pane: PaneKind | null;
  visible: boolean;
  browserId?: string | null;
}

// A single canvas owns its tabs. Visiting a result or changing perspectives
// leaves the source editor, find results and selected change mounted.
export function WorkspaceViews({ chat, editorFirst, pane, visible, browserId }: Props) {
  const { t } = useTranslation();
  const {
    workspaceRoot,
    session,
    sessionId,
    paneState: state,
    dispatchPane: dispatch,
    files,
    openFile,
    closePane,
  } = chat;
  const wide = useWideWorkspace();
  const docked = useToolDock() && editorFirst && pane !== 'terminal';
  const maximized = docked ? state.maximized : undefined;
  const showCanvas = pane !== 'terminal' && maximized !== 'tools';
  const showFile = showCanvas && pane === 'files';
  const showTerminal =
    pane === 'terminal' || (docked && state.terminalOpen && maximized !== 'editor');
  const layout = useDocumentLayout(state, dispatch, editorFirst, wide);
  const ready =
    showFile && state.activeFile && files.editor.buffers[state.activeFile]?.status === 'ready';
  const outline = ready && layout.outlineOpen && !layout.compact && !maximized;
  const resize = (part: 'tools' | 'editor') => {
    if (!docked) return null;
    const Icon = maximized === part ? Minimize2 : Maximize2;
    return (
      <IconButton
        size="xs"
        label={t(
          maximized === part
            ? 'panes.restore'
            : part === 'editor'
              ? 'panes.maximize_editor'
              : 'panes.maximize_terminal',
        )}
        onClick={() => dispatch({ type: 'maximize', part: maximized === part ? undefined : part })}>
        <Icon className="size-3.5" aria-hidden />
      </IconButton>
    );
  };

  return (
    <div ref={layout.region} className="flex min-h-0 min-w-0 flex-1">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <PaneFrame
          flush
          className={showCanvas ? 'min-h-0 flex-1 border-l-0' : 'hidden'}
          tabs={
            <PaneTabs
              browserAvailable={!!browserId}
              state={state}
              dispatch={dispatch}
              editor={files.editor}
            />
          }
          actions={
            <>
              {ready && <DocumentActions layout={layout} />}
              {(maximized || showTerminal || outline) && resize('editor')}
            </>
          }
          onClose={editorFirst ? undefined : closePane}
          closeLabel={t('panes.close')}
          bodyClassName="flex flex-col overflow-hidden">
          {(showFile || state.activeFile !== null) && (
            <div
              data-preview-session={visible && showFile && browserId ? sessionId : undefined}
              data-preview-browser={browserId}
              data-preview-path={state.activeFile}
              className={showFile ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'hidden'}>
              <FilesPane
                root={workspaceRoot}
                files={files}
                state={state}
                dispatch={dispatch}
                layout={layout}
                editorFirst={editorFirst}
                onOpenFile={openFile}
              />
            </div>
          )}
          {visible && showCanvas && pane === 'browser' && browserId && (
            <BrowserPane
              id={browserId}
              embedded
              onChat={editorFirst ? undefined : closePane}
              onClosed={() => dispatch({ type: 'closeView', view: 'browser' })}
            />
          )}
          {state.views?.includes('search') && (
            <div className={pane === 'search' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
              <SearchPane
                key={workspaceRoot}
                active={visible && showCanvas && pane === 'search'}
                root={workspaceRoot}
                files={files}
                onOpenFile={openFile}
              />
            </div>
          )}
          {state.views?.includes('diff') && (
            <div className={pane === 'diff' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
              <DiffPane
                root={workspaceRoot}
                session={session}
                onOpenFile={openFile}
                canOpenFile={chat.canOpenFile}
              />
            </div>
          )}
        </PaneFrame>
        {showTerminal && showCanvas && (
          <ResizablePanelHandle
            storageKey="contenox.layout.terminal"
            minimum={175}
            maximum={760}
            reserve={215}
            orientation="vertical"
            aria-label={t('panes.resize_terminal')}
            className="z-10"
          />
        )}
        {(pane === 'terminal' || state.terminalOpen) && (
          <section
            aria-label={t('panes.terminal')}
            className={
              !showTerminal
                ? 'hidden'
                : showCanvas
                  ? 'flex max-h-[min(760px,calc(100%-216px))] min-h-[175px] shrink-0 basis-[33%] flex-col overflow-hidden'
                  : 'flex min-h-0 flex-1 flex-col'
            }>
            <TerminalPane
              sessionId={sessionId}
              cwd={workspaceRoot}
              agentOutputAvailable={(session.terminal?.text?.length ?? 0) > 0}
              onClose={docked ? () => dispatch({ type: 'dockTerminal', open: false }) : closePane}
              actions={resize('tools')}
            />
          </section>
        )}
      </div>
      {outline && (
        <ResizablePanelHandle
          className="z-10"
          minimum={180}
          maximum={450}
          reserve={450}
          storageKey="contenox.layout.outline"
          aria-label={t('panes.resize_outline')}
        />
      )}
      <div
        ref={layout.setOutlineHost}
        className={
          outline
            ? 'max-w-[min(450px,calc(100%-451px))] min-w-[180px] shrink-0 basis-60 overflow-hidden'
            : 'hidden'
        }
      />
    </div>
  );
}
