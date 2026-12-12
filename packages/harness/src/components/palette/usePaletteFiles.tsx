import { FileDiff, FileText, Globe, Search, Terminal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceFind } from '../../hooks/useWorkspaceFind';
import type { PaletteItem } from '../../lib/palette/types';
import type { PaletteWorkspace } from './paletteWorkspace';

// Only request names after the user starts a lookup. Rank the bounded local
// result set in memory. Refine the server query for a truncated collection.
export function usePaletteFiles(
  workspace: PaletteWorkspace | null,
  query: string,
  search: boolean,
) {
  const { t } = useTranslation();
  const root = workspace?.root;
  const [refinement, setRefinement] = useState('');
  const [large, setLarge] = useState(false);
  const active = !!root && search;
  const find = useWorkspaceFind({ root, globs: active ? [refinement || '*'] : [] });
  useEffect(() => {
    if (!active) {
      setLarge(false);
      setRefinement('');
      return;
    }
    if (find.truncated) setLarge(true);
  }, [active, find.truncated]);
  useEffect(() => {
    if (!active || !large) return;
    const id = setTimeout(() => {
      const needle = query.split('/').pop() ?? '';
      const letters = needle
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 32);
      setRefinement(
        letters
          ? '*' +
              [...letters]
                .map(c => (/[a-z]/.test(c) ? '[' + c + c.toUpperCase() + ']' : c))
                .join('*') +
              '*'
          : '',
      );
    }, 160);
    return () => clearTimeout(id);
  }, [active, large, query]);
  const files = useMemo<PaletteItem[]>(() => {
    if (!workspace || !active) return [];
    const paths = new Map(workspace.files.map(f => [f.path, f.name]));
    for (const entry of find.entries) if (!entry.isDirectory) paths.set(entry.path, entry.name);
    const icon = <FileText className="size-4" aria-hidden />;
    return [...paths].map(([path, title]) => ({
      id: 'file:' + path,
      type: 'file',
      title,
      subtitle: path,
      icon,
      action: () => workspace.openFile(path),
    }));
  }, [workspace, find.entries, active]);
  const commands = useMemo<PaletteItem[]>(() => {
    if (!workspace) return [];
    const commands: PaletteItem[] = (
      [
        ['terminal', Terminal],
        ['search', Search],
        ['diff', FileDiff],
      ] as const
    ).map(([pane, Icon]) => ({
      id: 'view:' + pane,
      type: 'action',
      title: t(`panes.${pane}`),
      subtitle: t('palette.subtitle_navigate'),
      icon: <Icon className="size-4" aria-hidden />,
      action: () => workspace.dispatch({ type: 'show', pane }),
    }));
    if (workspace.browserId)
      commands.push({
        id: 'view:browser',
        type: 'action',
        title: t('browser.title'),
        subtitle: t('palette.subtitle_navigate'),
        icon: <Globe className="size-4" aria-hidden />,
        action: () => workspace.dispatch({ type: 'show', pane: 'browser' }),
      });
    return commands;
  }, [workspace, t]);
  return { files, commands, find };
}
