import { Button, IconButton } from '@contenox/ui';
import {
  FileDiff,
  FolderTree,
  Globe,
  MessageSquare,
  Search,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WorkspaceLayoutSelect } from '../../../components/editors/WorkspaceLayoutSelect';
import { useWorkbenchNavigation } from '../../../components/shell/workbenchNavigation';
import { useActiveChatPane } from '../../../hooks/chatPaneStore';
import { useToolDock, useWideWorkspace } from '../../../hooks/useMediaQuery';
import { useWritingPreferences } from '../../../lib/writingPreferences';
import { useWorkspaceDispatch } from '../hooks/useWorkspaceDispatch';
import type { PaneKind } from '../lib/panes';
import { BrowserInstallButton } from './BrowserInstallButton';

const TOGGLES: Array<{
  pane: Extract<PaneKind, 'terminal' | 'diff' | 'search'>;
  Icon: LucideIcon;
  labelKey: 'panes.terminal' | 'panes.diff' | 'panes.search';
}> = [
  { pane: 'search', Icon: Search, labelKey: 'panes.search' },
  { pane: 'terminal', Icon: Terminal, labelKey: 'panes.terminal' },
  { pane: 'diff', Icon: FileDiff, labelKey: 'panes.diff' },
];

export function ChatPaneToggles() {
  const { t } = useTranslation();
  const { state, dispatch: dispatchPane } = useActiveChatPane();
  const dispatch = useWorkspaceDispatch(dispatchPane);
  const { layout } = useWritingPreferences();
  const editor = layout === 'editor';
  const wide = useWideWorkspace();
  const docked = useToolDock() && editor;
  const nav = useWorkbenchNavigation();
  const assistant = editor && !!state.assistant;
  const showFiles =
    !state.activeFile || state.navigation === 'files' || (wide && !state.navigation);
  const files = () => {
    if (assistant && !wide) {
      dispatch({ type: 'assistant', open: false });
      return;
    }
    if (wide && nav) {
      if (nav.open && nav.selected === 'workspace') nav.setOpen(false);
      else nav.select('workspace');
      return;
    }
    if (!editor) dispatch({ type: 'toggle', pane: 'files' });
    else if (state.pane && state.pane !== 'files') dispatch({ type: 'show', pane: 'files' });
    else dispatch({ type: 'navigate', panel: showFiles ? 'closed' : wide ? undefined : 'files' });
  };

  return (
    <div className="flex items-center gap-0.5" role="group" aria-label={t('panes.group_label')}>
      <WorkspaceLayoutSelect />
      {(wide || (editor && (state.activeFile || state.pane)) || !editor) && (
        <IconButton
          label={t('panes.files')}
          tooltipPosition="bottom"
          active={
            wide
              ? nav?.open && nav.selected === 'workspace'
              : editor
                ? showFiles && !assistant
                : state.pane === 'files'
          }
          onClick={files}>
          <FolderTree className="size-4" aria-hidden />
        </IconButton>
      )}
      {TOGGLES.map(({ pane, Icon, labelKey }) => (
        <IconButton
          key={pane}
          label={t(labelKey)}
          tooltipPosition="bottom"
          active={
            pane === 'terminal' && docked
              ? !!state.terminalOpen || state.pane === pane
              : state.pane === pane
          }
          onClick={() =>
            dispatch(
              docked && pane === 'terminal' && state.pane !== 'terminal'
                ? { type: 'dockTerminal', open: !state.terminalOpen }
                : { type: 'toggle', pane },
            )
          }>
          <Icon className="size-4" aria-hidden />
        </IconButton>
      ))}
      {nav?.canInstallBrowser && (
        <BrowserInstallButton onInstalled={() => dispatch({ type: 'show', pane: 'browser' })} />
      )}
      {nav?.browserId && (
        <IconButton
          label={t('browser.title')}
          tooltipPosition="bottom"
          active={state.pane === 'browser'}
          onClick={() => dispatch({ type: 'show', pane: 'browser' })}>
          <Globe className="size-4" aria-hidden />
        </IconButton>
      )}
      {editor && (
        <Button
          size="sm"
          variant={assistant ? 'secondary' : 'ghost'}
          aria-label={t('writing.chatPanel')}
          aria-pressed={assistant}
          title={t(assistant ? 'writing.hideChat' : 'writing.showChat')}
          className="shrink-0"
          onClick={() => dispatch({ type: 'assistant', open: !assistant })}>
          <MessageSquare className="size-4" aria-hidden />
          <span className="hidden sm:inline">{t('writing.chatPanel')}</span>
        </Button>
      )}
    </div>
  );
}
