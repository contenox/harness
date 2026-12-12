import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useWideWorkspace } from '../../hooks/useMediaQuery';
import { useWritingPreferences } from '../../lib/writingPreferences';

type View = 'workspace' | 'sessions';
export function useNavigationStack(open: boolean, setOpen: (open: boolean) => void) {
  const { layout } = useWritingPreferences();
  const wide = useWideWorkspace();
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [workspace, setWorkspace] = useState<{
    root: string;
    browserId?: string;
    canInstallBrowser: boolean;
  } | null>(null);
  const [views, setViews] = useState<Partial<Record<typeof layout, View>>>({});
  const selected = views[layout] ?? (layout === 'editor' ? 'workspace' : 'sessions');
  const select = useCallback(
    (view: View) => {
      setViews(prev => ({ ...prev, [layout]: view }));
      setOpen(true);
    },
    [layout, setOpen],
  );
  return useMemo(
    () => ({
      wide,
      host,
      setHost,
      project: workspace?.root ?? null,
      browserId: workspace?.browserId,
      canInstallBrowser: workspace?.canInstallBrowser,
      setWorkspace,
      selected,
      select,
      open,
      setOpen,
    }),
    [wide, host, workspace, selected, select, open, setOpen],
  );
}
export const WorkbenchNavigation = createContext<ReturnType<typeof useNavigationStack> | null>(
  null,
);
export const useWorkbenchNavigation = () => useContext(WorkbenchNavigation);
