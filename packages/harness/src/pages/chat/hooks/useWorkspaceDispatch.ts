import { useCallback } from 'react';
import { useMediaQuery, useToolDock } from '../../../hooks/useMediaQuery';
import { useWritingPreferences } from '../../../lib/writingPreferences';
import type { PaneAction } from '../lib/panes';

// Toolbar, palette and file links must reveal the same target. In a compact
// layout the docked conversation covers the canvas until it is minimized.
export function useWorkspaceDispatch(dispatch: (action: PaneAction) => void) {
  const { layout, floatingChat } = useWritingPreferences();
  const docked = useToolDock() && layout === 'editor';
  const compact = useMediaQuery('(max-width: 700px)') && layout === 'editor';
  return useCallback(
    (action: PaneAction) => {
      if (docked && action.type === 'show' && action.pane === 'terminal') {
        dispatch({ type: 'dockTerminal', open: true });
        return;
      }
      if (
        compact &&
        (action.type === 'openFile' || action.type === 'show' || action.type === 'toggle')
      ) {
        if (!floatingChat || (action.type !== 'openFile' && action.pane === 'browser')) {
          dispatch({ type: 'assistant', open: false });
        }
      }
      dispatch(action);
    },
    [dispatch, docked, compact, floatingChat],
  );
}
