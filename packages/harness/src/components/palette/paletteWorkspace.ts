import { createContext, useContext, useLayoutEffect } from 'react';
import type { WorkspaceFileRef } from '../../pages/chat/lib/mentions';
import type { PaneAction } from '../../pages/chat/lib/panes';

export interface PaletteWorkspace {
  root: string;
  browserId?: string;
  files: WorkspaceFileRef[];
  openFile: (path: string) => void;
  dispatch: (action: PaneAction) => void;
}

export const PaletteWorkspaceContext = createContext<{
  register: (workspace: PaletteWorkspace | null) => void;
  show: () => void;
} | null>(null);

// The active tab owns the target. An inactive chat must never redirect an open.
export function usePaletteWorkspace(
  active: boolean,
  root: string | null,
  files: WorkspaceFileRef[],
  openFile: PaletteWorkspace['openFile'],
  dispatch: PaletteWorkspace['dispatch'],
  browserId?: string,
) {
  const control = useContext(PaletteWorkspaceContext);
  useLayoutEffect(() => {
    if (!control || !active || !root) return;
    control.register({ root, files, openFile, dispatch, browserId });
    return () => control.register(null);
  }, [control, active, root, files, openFile, dispatch, browserId]);
}
