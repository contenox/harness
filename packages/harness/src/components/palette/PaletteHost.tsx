import { useMemo, useState, type ReactNode } from 'react';
import { CommandPalette } from './CommandPalette';
import { PaletteWorkspaceContext, type PaletteWorkspace } from './paletteWorkspace';

export function PaletteHost({ children }: { children: ReactNode }) {
  const [workspace, register] = useState<PaletteWorkspace | null>(null);
  const [request, setRequest] = useState(0);
  const controls = useMemo(() => ({ register, show: () => setRequest(n => n + 1) }), []);
  return (
    <PaletteWorkspaceContext.Provider value={controls}>
      <CommandPalette key={workspace?.root} workspace={workspace} request={request} />
      {children}
    </PaletteWorkspaceContext.Provider>
  );
}
