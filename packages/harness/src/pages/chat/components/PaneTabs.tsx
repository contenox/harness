import { Tabs, type Tab } from '@contenox/ui';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UseWorkspaceFilesResult } from '../../../hooks/useWorkspaceFiles';
import { isDirty } from '../../../lib/editorBuffers';
import { isCanvasView, type PaneAction, type PaneState } from '../lib/panes';
import { tabNames } from '../lib/tabNames';
import { DiscardChangesDialog } from './DiscardChangesDialog';

interface PaneTabsProps {
  state: PaneState;
  browserAvailable: boolean;
  dispatch: (action: PaneAction) => void;
  editor: UseWorkspaceFilesResult['editor'];
}

function baseName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

// One tab strip for the primary canvas. Prefix paths so files named "search"
// and "diff" remain separate from the views with the same name.
export function PaneTabs({ state, dispatch, editor, browserAvailable }: PaneTabsProps) {
  const { t } = useTranslation();
  const active =
    isCanvasView(state.pane) && (state.pane !== 'browser' || browserAvailable)
      ? state.pane
      : state.activeFile
        ? 'file:' + state.activeFile
        : 'files';
  const [closing, setClosing] = useState<string | null>(null);

  const names = useMemo(() => tabNames(state.files), [state.files]);
  const tabs = useMemo<Tab[]>(() => {
    const tabs: Tab[] = state.files.map(path => {
      const dirty = isDirty(editor.buffers[path]);
      const name = names.get(path) ?? baseName(path);
      return {
        id: 'file:' + path,
        label: (
          <span title={path} className="flex max-w-[16rem] items-center gap-1">
            <span className="truncate">{name}</span>
            {dirty && (
              <span
                aria-label={t('editor.unsaved')}
                className="bg-text-muted size-1.5 shrink-0 rounded-full"
              />
            )}
          </span>
        ),
        closable: true,
        closeLabel: t('canvas.close_tab', { name }),
      };
    });
    if (!tabs.length) tabs.push({ id: 'files', label: t('panes.files') });
    for (const view of state.views ?? []) {
      if (view === 'browser' && !browserAvailable) continue;
      const name = view === 'browser' ? t('browser.title') : t(`panes.${view}`);
      tabs.push({
        id: view,
        label: name,
        closable: true,
        closeLabel: t('canvas.close_tab', { name }),
      });
    }
    return tabs;
  }, [state.files, state.views, browserAvailable, editor.buffers, t, names]);

  const closeNow = (path: string) => {
    editor.close(path);
    dispatch({ type: 'closeFile', path });
  };
  const requestClose = (path: string) => {
    if (isDirty(editor.buffers[path])) setClosing(path);
    else closeNow(path);
  };

  return (
    <>
      <Tabs
        tabs={tabs}
        activeTab={active}
        onTabChange={id => {
          if (id === 'search' || id === 'diff' || id === 'browser' || id === 'files')
            dispatch({ type: 'show', pane: id });
          else dispatch({ type: 'focusFile', path: id.slice(5) });
        }}
        onClose={id => {
          if (id === 'search' || id === 'diff' || id === 'browser')
            dispatch({ type: 'closeView', view: id });
          else requestClose(id.slice(5));
        }}
        className="min-w-0 flex-1"
      />
      <DiscardChangesDialog
        name={closing ? (names.get(closing) ?? baseName(closing)) : null}
        onCancel={() => setClosing(null)}
        onDiscard={() => {
          if (closing) closeNow(closing);
          setClosing(null);
        }}
        onSave={() => {
          const path = closing;
          setClosing(null);
          if (!path) return;
          void editor.save(path).then(saved => {
            if (saved) closeNow(path);
          });
        }}
      />
    </>
  );
}
