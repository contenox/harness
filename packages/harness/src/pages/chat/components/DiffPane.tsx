import { Button, diffLinesFromTexts, DiffView, SidebarItem } from '@contenox/ui';
import { FolderOpen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { aggregateSessionDiffs, type SessionDiffSource } from '../lib/sessionDiffs';
import { relativeWorkspacePath } from '../lib/workspaceRoot';
import { PaneNotice } from './PaneNotice';

export interface DiffPaneProps {
  session: SessionDiffSource;
  root: string | null;
  onOpenFile: (path: string) => void;
  canOpenFile?: (path: string) => boolean;
}

/** Files changed in this session (first old text to last new text), list on top, diff below. */
export function DiffPane({ session, root, onOpenFile, canOpenFile }: DiffPaneProps) {
  const { t } = useTranslation();
  const { items, toolCalls } = session;
  const displayPath = (path: string) =>
    relativeWorkspacePath(path, root, window.contenoxDesktop?.platform) ?? path;
  const diffs = useMemo(() => aggregateSessionDiffs({ items, toolCalls }), [items, toolCalls]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const selected = diffs.find(d => d.path === selectedPath) ?? diffs[0] ?? null;
  const openable = selected != null && (canOpenFile?.(selected.path) ?? true);
  const lines = useMemo(
    () => (selected ? diffLinesFromTexts(selected.oldText, selected.newText) : []),
    [selected],
  );

  return (
    <div className="min-h-0 flex-1 overflow-auto p-3">
      {selected && (
        <div className="mb-1 flex items-center justify-between px-2">
          <span className="text-text-muted text-xs font-medium">
            {t('panes.diff_list_label')} · {diffs.length}
          </span>
          <span title={openable ? undefined : t('workspace.file_outside_project')}>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={!openable}
              onClick={() => onOpenFile(selected.path)}>
              <FolderOpen className="mr-1 size-3" aria-hidden />
              {t('panes.diff_open_file')}
            </Button>
          </span>
        </div>
      )}
      {selected ? (
        <>
          <nav aria-label={t('panes.diff_list_label')} className="mb-3 max-h-48 overflow-y-auto">
            {diffs.map(d => (
              <SidebarItem
                key={d.path}
                active={d.path === selected.path}
                title={d.path}
                meta={d.changes > 1 ? t('panes.diff_changes', { count: d.changes }) : undefined}
                onClick={() => setSelectedPath(d.path)}>
                {displayPath(d.path)}
              </SidebarItem>
            ))}
          </nav>
          <DiffView filePath={displayPath(selected.path)} lines={lines} />
        </>
      ) : (
        <PaneNotice>{t('panes.diff_empty')}</PaneNotice>
      )}
    </div>
  );
}
