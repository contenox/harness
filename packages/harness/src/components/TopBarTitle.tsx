import { Span } from '@contenox/ui';
import { useTranslation } from 'react-i18next';
import { useLocation, useMatch } from 'react-router-dom';
import { isChatPath, pageTitleKey } from '../config/pageTitles';
import { useActiveChatPane } from '../hooks/chatPaneStore';
import { useAcpWorkspace } from '../hooks/useAcpWorkspace';
import { useWorkspaceRoots } from '../hooks/useWorkspaceRoots';
import { projectForCwd, projectName } from '../lib/workspaceRoots';
import { useWritingPreferences } from '../lib/writingPreferences';
import { meaningfulTitle } from '../pages/chat/lib/sessionLabel';
import { useWorkbenchNavigation } from './shell/workbenchNavigation';

const TITLE_CLASS = 'truncate text-sm font-semibold text-text';

/** Chat routes show the current session (project name beside it); other pages their nav label. */
export function ChatTopBarTitle() {
  const { t } = useTranslation();
  const match = useMatch('/chat/:sessionId');
  const sessionId = match?.params.sessionId;
  const { workspace } = useAcpWorkspace();
  const { roots } = useWorkspaceRoots();

  const info = sessionId ? workspace.sessions.find(s => s.sessionId === sessionId) : undefined;
  const nav = useWorkbenchNavigation();
  const { state } = useActiveChatPane();
  const { layout } = useWritingPreferences();
  const cwd = info?.cwd ?? nav?.project;
  const project = cwd ? projectForCwd(cwd, roots) : null;
  const projectLabel = project ? projectName(project) : cwd?.split(/[\\/]/).pop();
  const file = layout === 'editor' ? state.activeFile?.split('/').pop() : undefined;
  const canvas =
    layout !== 'editor'
      ? undefined
      : state.pane === 'browser' && nav?.browserId
        ? t('browser.title')
        : state.pane === 'search' || state.pane === 'diff'
          ? t(`panes.${state.pane}`)
          : undefined;
  const title =
    canvas ??
    file ??
    (info && meaningfulTitle(info)) ??
    projectLabel ??
    t('acp_sidebar.new_session');

  return (
    <>
      <Span className={TITLE_CLASS} title={title}>
        {title}
      </Span>
      {projectLabel && projectLabel !== title && (
        <Span variant="muted" className="ml-2 hidden truncate text-xs sm:inline">
          {projectLabel}
        </Span>
      )}
    </>
  );
}

export function TopBarTitle({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  if (signedIn && isChatPath(pathname)) return <ChatTopBarTitle />;
  const key = pageTitleKey(pathname);
  return key ? <Span className={TITLE_CLASS}>{t(key)}</Span> : null;
}
