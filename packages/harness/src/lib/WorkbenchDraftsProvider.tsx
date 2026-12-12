import { useEffect, useState, type ReactNode } from 'react';
import { createDrafts, DraftContext } from './workbenchDrafts';

export function WorkbenchDraftsProvider({ children }: { children: ReactNode }) {
  const [drafts] = useState(createDrafts);
  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!drafts.workflows.size && ![...drafts.editors.values()].some(e => e.hasChanges())) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [drafts]);
  return <DraftContext.Provider value={drafts}>{children}</DraftContext.Provider>;
}
