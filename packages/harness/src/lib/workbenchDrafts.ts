import { createContext, useContext, useState } from 'react';
import type { createEditorStore } from '../hooks/useEditorBuffers';

export interface WorkflowDraft {
  base: { name: string; revision: string; source: string };
  name: string;
  source: string;
  event: string;
}

// Keep recovery data in this authenticated window only. Never serialize content
// to the layout, local storage, the search index or a workspace file.
export function createDrafts() {
  const editors = new Map<string, ReturnType<typeof createEditorStore>>();
  const workflows = new Map<string, WorkflowDraft>();
  const workflowListeners = new Set<() => void>();
  function subscribeWorkflow(listener: () => void) {
    workflowListeners.add(listener);
    return () => {
      workflowListeners.delete(listener);
    };
  }
  function updateWorkflow(key: string, draft: WorkflowDraft | null) {
    if (draft) workflows.set(key, draft);
    else workflows.delete(key);
    for (const listener of workflowListeners) listener();
  }
  const selectedWorkflow = new Map<string, string>();
  return { editors, workflows, selectedWorkflow, subscribeWorkflow, updateWorkflow };
}
export const DraftContext = createContext<ReturnType<typeof createDrafts> | null>(null);

export function useWorkbenchDrafts() {
  const drafts = useContext(DraftContext);
  // Standalone parts and tests without a workbench get isolated state.
  const [local] = useState(() => drafts ?? createDrafts());
  return drafts ?? local;
}
