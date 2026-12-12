import { useEffect, useLayoutEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useWorkbenchNavigation } from '../../../components/shell/workbenchNavigation';
import { useBrowserRegistration } from '../../../hooks/useConnectors';
import { browserWorkspaceCovers } from '../../../lib/browserWorkspace';
import type { PaneAction } from '../lib/panes';

// Only the active workspace can publish a Browser shortcut or consume a deep link.
export function useWorkspaceBrowser(
  active: boolean,
  workspaceRoot: string | null,
  dispatchPane: (action: PaneAction) => void,
) {
  const [search, setSearch] = useSearchParams();
  const { data: browser } = useBrowserRegistration(active);
  const browserId = browserWorkspaceCovers(
    browser?.workspace,
    workspaceRoot,
    globalThis.window?.contenoxDesktop?.platform,
  )
    ? browser?.id
    : undefined;
  const canInstallBrowser = !!globalThis.window?.contenoxDesktop?.browser && browser === null;
  const setWorkspace = useWorkbenchNavigation()?.setWorkspace;
  useLayoutEffect(() => {
    if (!active || !setWorkspace) return;
    setWorkspace({ root: workspaceRoot ?? '', browserId, canInstallBrowser });
    return () => setWorkspace(null);
  }, [active, browserId, canInstallBrowser, setWorkspace, workspaceRoot]);
  // Consume existing deep links once. Tab selection then belongs to this workspace.
  useEffect(() => {
    if (!active || !browserId || search.get('browser') !== browserId) return;
    dispatchPane({ type: 'show', pane: 'browser' });
    setSearch(
      prev => {
        const next = new URLSearchParams(prev);
        next.delete('browser');
        return next;
      },
      { replace: true },
    );
  }, [active, browserId, dispatchPane, search, setSearch]);
  return browserId;
}
