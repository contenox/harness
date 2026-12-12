import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePaletteWorkspace } from '../../../components/palette/paletteWorkspace';
import { setActiveChatPaneKey } from '../../../hooks/chatPaneStore';
import { SelectionQuote } from '../../../lib/selectionQuote';
import { useWritingPreferences } from '../../../lib/writingPreferences';
import { WorkspaceMediaDialog } from '../../media/WorkspaceMediaDialog';
import { useChatSession } from '../hooks/useChatSession';
import { useWorkspaceBrowser } from '../hooks/useWorkspaceBrowser';
import { ChatComposerContainer } from './ChatComposerContainer';
import { ChatSessionView } from './ChatSessionView';
import { ProjectChip } from './ComposerChips';
import { ComposerFooterEnd } from './ComposerFooter';
import { SessionConnectorsDialog } from './SessionConnectorsDialog';
import { SessionHeaderArea } from './SessionHeaderArea';
import { TranscriptArea } from './TranscriptArea';
import { WorkspaceColumn } from './WorkspaceColumn';
import { WorkspaceViews } from './WorkspaceViews';

export interface ChatSessionTabProps {
  sessionId: string | null;
  active?: boolean;
  chatSetup?: ReactNode;
  onSessionCreated: (sessionId: string) => void;
}

/**
 * One chat tab. It wires the session model into the view; draft state is not here (see
 * ChatComposerContainer), so keystrokes never re-render this component or the transcript.
 */
export const ChatSessionTab = memo(function ChatSessionTab({
  sessionId,
  active = true,
  chatSetup,
  onSessionCreated,
}: ChatSessionTabProps) {
  const chat = useChatSession(sessionId, onSessionCreated, active);
  const { dispatchPane } = chat;
  const editorFirst = useWritingPreferences().layout === 'editor';
  const revealConversation = useCallback(
    () => dispatchPane(editorFirst ? { type: 'assistant', open: true } : { type: 'close' }),
    [dispatchPane, editorFirst],
  );
  const appendQuote = useRef<((value: string) => void) | null>(null);
  const quote = useCallback((path: string, first: number, last: number, text: string) => {
    appendQuote.current?.(
      path +
        ' (' +
        first +
        '–' +
        last +
        ')\n' +
        text
          .split('\n')
          .map(line => '> ' + line)
          .join('\n') +
        '\n\n',
    );
  }, []);
  useEffect(() => {
    if (active) setActiveChatPaneKey(chat.paneKey);
  }, [active, chat.paneKey]);
  const { session, workspaceRoot, paneState } = chat;
  const browserId = useWorkspaceBrowser(active, workspaceRoot, dispatchPane);
  usePaletteWorkspace(
    active,
    workspaceRoot,
    chat.files.files,
    chat.openFile,
    dispatchPane,
    browserId,
  );
  const ready = chat.workspaceStatus === 'ready';
  const [mediaRoot, setMediaRoot] = useState<string | null>(null);
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  useEffect(() => {
    if (!active) {
      setConnectorsOpen(false);
      setMediaRoot(null);
    }
  }, [active]);

  const projectChip = useMemo(
    () => (
      <ProjectChip
        root={workspaceRoot}
        editable={chat.onEmptyChat && !chat.stagedExternalAgent}
        onSelect={chat.selectProject}
      />
    ),
    [workspaceRoot, chat.onEmptyChat, chat.stagedExternalAgent, chat.selectProject],
  );
  const footerEnd = useMemo(
    () => (
      <ComposerFooterEnd
        usage={session.usage}
        userMessages={session.userMessages}
        options={chat.chipOptions}
        onChange={chat.changeConfig}
        onModelOpen={chat.refreshCatalog}
      />
    ),
    [session.usage, session.userMessages, chat.chipOptions, chat.changeConfig, chat.refreshCatalog],
  );

  const showingAssistant = editorFirst && !!paneState.assistant;
  const pane =
    (paneState.pane === 'browser' && !browserId ? null : paneState.pane) ??
    (editorFirst ? 'files' : null);
  useEffect(() => {
    // Opening a conversation or receiving a permission request must reveal its controls.
    if (
      editorFirst &&
      active &&
      (session.pendingPermission ||
        (sessionId &&
          paneState.assistant === undefined &&
          !paneState.pane &&
          !paneState.activeFile))
    )
      revealConversation();
  }, [
    editorFirst,
    active,
    session.pendingPermission,
    sessionId,
    paneState.pane,
    paneState.assistant,
    paneState.activeFile,
    revealConversation,
  ]);
  const paneContent = (
    <SelectionQuote.Provider value={quote}>
      <WorkspaceViews
        chat={chat}
        pane={pane}
        editorFirst={editorFirst}
        browserId={browserId}
        visible={active}
      />
    </SelectionQuote.Provider>
  );

  return (
    <>
      <ChatSessionView
        onMinimize={() => dispatchPane({ type: 'assistant', open: false })}
        showingAssistant={showingAssistant}
        editorFirst={editorFirst}
        pane={pane}
        paneContent={paneContent}
        workspaceTree={
          active && (
            <WorkspaceColumn
              root={workspaceRoot}
              files={chat.files}
              selectedFilePath={paneState.activeFile}
              onOpenFile={chat.openFile}
              onPathMoved={(from, to) => chat.dispatchPane({ type: 'movePath', from, to })}
              onPathDeleted={path => chat.dispatchPane({ type: 'closeUnder', path })}
            />
          )
        }
        header={
          <SessionHeaderArea
            adopted={chat.adopted}
            agentName={chat.sessionAgentTitle}
            workspaceStatus={chat.workspaceStatus}
            connectionBanner={session.connectionBanner}
            plan={session.plan}
          />
        }
        transcript={
          chatSetup ?? (
            <TranscriptArea
              editorFirst={editorFirst}
              session={session}
              agentName={chat.attributionAgentName}
              stagedAgent={chat.stagedAgentTitle}
              onRespondPermission={chat.respondPermission}
              onOpenFile={chat.openFile}
              canOpenFile={chat.canOpenFile}
              onOpenSettings={chat.openSettings}
            />
          )
        }
        composer={
          chatSetup ? null : (
            <ChatComposerContainer
              appendQuote={appendQuote}
              revealConversation={revealConversation}
              files={chat.files}
              availableCommands={chat.availableCommands}
              configOptions={chat.configOptions}
              isPrompting={session.isPrompting}
              onSteer={chat.steer}
              disabled={
                (session.pendingPermission != null && !chat.steer) ||
                (!session.isPrompting && !ready)
              }
              ready={ready}
              imagesSupported={chat.imagesSupported}
              audioSupported={chat.audioSupported}
              projectChip={projectChip}
              footerEnd={footerEnd}
              onSubmit={chat.submit}
              onCancel={chat.cancel}
              onOpenMedia={workspaceRoot ? () => setMediaRoot(workspaceRoot) : undefined}
              onOpenConnectors={
                chat.sessionAgentName == null ? () => setConnectorsOpen(true) : undefined
              }
            />
          )
        }
      />
      {active && mediaRoot && mediaRoot === workspaceRoot && (
        <WorkspaceMediaDialog
          key={mediaRoot}
          root={mediaRoot}
          onClose={() => setMediaRoot(null)}
          onOpen={file => {
            chat.files.refresh();
            chat.openFile(file);
          }}
        />
      )}
      <SessionConnectorsDialog
        open={connectorsOpen && active}
        sessionId={sessionId}
        controller={chat.controller}
        onClose={() => setConnectorsOpen(false)}
      />
    </>
  );
});
