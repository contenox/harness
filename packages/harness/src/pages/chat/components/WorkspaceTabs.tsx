import { TabPanel, TabPanels } from '@contenox/ui';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAcpWorkspace } from '../../../hooks/useAcpWorkspace';
import { useWorkspaceTabs } from '../../../hooks/useWorkspaceTabs';
import { useAdoptIntent } from '../../../lib/adoptIntent';
import { routeForActiveTab } from '../lib/workspaceTabs';
import { ChatSessionTab } from './ChatSessionTab';

const EMPTY_PANEL_ID = '__empty__';

export function WorkspaceTabs({ chatSetup }: { chatSetup?: ReactNode }) {
  const navigate = useNavigate();
  const { sessionId: paramSessionId } = useParams<{ sessionId?: string }>();
  const { workspace, adoptSession } = useAcpWorkspace();
  const tabModel = useWorkspaceTabs();
  const { tabs, activeId, open, openEmpty } = tabModel;

  const { adoptIntent, setAdoptIntent } = useAdoptIntent();
  const adoptingRef = useRef(false);
  useEffect(() => {
    if (!adoptIntent || workspace.status !== 'ready' || adoptingRef.current) return;
    adoptingRef.current = true;
    const intent = adoptIntent;
    setAdoptIntent(null);
    void adoptSession(
      { instanceId: intent.instanceId, sessionId: intent.sessionId, title: intent.title },
      intent.cwd,
    )
      .then(sid => {
        open(sid);
      })
      .catch(() => {})
      .finally(() => {
        adoptingRef.current = false;
      });
  }, [adoptIntent, workspace.status, adoptSession, open, setAdoptIntent]);

  // A new conversation adopts the draft's mounted editor and undo history.
  const nextDraft = useRef(0);
  const promoted = useRef(new Map<string, number>());
  useEffect(() => {
    for (const id of promoted.current.keys()) {
      if (!tabs.includes(id)) promoted.current.delete(id);
    }
  }, [tabs]);

  const intentToEmptyRef = useRef(false);

  useEffect(() => {
    if (paramSessionId) open(paramSessionId);
    else openEmpty();
  }, [paramSessionId, open, openEmpty]);

  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    const intentionalEmpty = intentToEmptyRef.current;
    if (activeId === null) intentToEmptyRef.current = false;
    const target = routeForActiveTab(activeId, intentionalEmpty);
    if (target !== null) navigateRef.current(target, { replace: true });
  }, [activeId]);

  const handleSessionCreated = useCallback(
    (sid: string) => {
      promoted.current.set(sid, nextDraft.current++);
      open(sid);
    },
    [open],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TabPanels>
        {[...tabs, null].map(id => {
          const draft = id === null ? nextDraft.current : promoted.current.get(id);
          return (
            <TabPanel
              key={draft == null ? id : 'draft-' + draft}
              tabId={id ?? EMPTY_PANEL_ID}
              activeTab={activeId ?? EMPTY_PANEL_ID}>
              <ChatSessionTab
                sessionId={id}
                active={activeId === id}
                chatSetup={activeId === id ? chatSetup : null}
                onSessionCreated={handleSessionCreated}
              />
            </TabPanel>
          );
        })}
      </TabPanels>
    </div>
  );
}
