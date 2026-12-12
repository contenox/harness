import {
  Button,
  EmptyState,
  ExplorerTree,
  FileExplorer,
  PaneFrame,
  Span,
  type FileTreeNode,
} from '@contenox/ui';
import { Filter, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { WorkspaceBoundaryNotice } from '../../../components/workspace/WorkspaceBoundaryNotice';
import { useWorkspaceRoots } from '../../../hooks/useWorkspaceRoots';
import { foldersDownTo } from '../../../lib/workspaceFileOps';
import { displayRootForPath, projectName } from '../../../lib/workspaceRoots';
import { useFileTreeActions, type FileTreeTarget } from '../hooks/useFileTreeActions';
import { useFileTreeModel } from '../hooks/useFileTreeModel';
import { ROOT_DIR } from '../lib/workspaceTree';
import { AccessLegend } from './AccessLegend';
import { FileTreeFilterBar } from './FileTreeFilterBar';
import { DeleteEntryDialog, PathNameDialog } from './TreeEntryDialogs';

export interface FileTreePanelProps extends FileTreeTarget {
  selectedFilePath?: string | null;
  tabs?: ReactNode;
}

function TreeMessage({ children, error = false }: { children: string | null; error?: boolean }) {
  return (
    <Span
      variant="muted"
      className={error ? 'text-text-error block px-1 py-2 text-xs' : 'block px-1 py-2 text-xs'}>
      {children}
    </Span>
  );
}

/** Docked and inline file navigation share a single pane header and tree. */
export function FileTreePanel(props: FileTreePanelProps) {
  const { root, files, onOpenFile, selectedFilePath } = props;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { roots } = useWorkspaceRoots();
  const { agentView, setAgentView, tree: expansion } = files;
  const { reveal } = expansion;
  const [collapsedRoot, setCollapsedRoot] = useState<string | null>(null);
  const { op, busy, opError, startOp, closeOp, runOp, handleEntryAction } = useFileTreeActions(
    props,
    () => setCollapsedRoot(null),
  );
  useEffect(() => {
    if (selectedFilePath) reveal(foldersDownTo(ROOT_DIR, selectedFilePath));
  }, [selectedFilePath, reveal]);

  const model = useFileTreeModel(root, files);
  const { find, access, nodes, baseNodes, filterActive } = model;

  const handleNodeSelect = useCallback(
    (node: FileTreeNode) => {
      if (!node.isDirectory) onOpenFile(node.path ?? node.id);
    },
    [onOpenFile],
  );

  if (!root) {
    return (
      <PaneFrame title={t('acp_sidebar.workspace')} tabs={props.tabs} className="border-l-0">
        <TreeMessage>{t('panes.no_project')}</TreeMessage>
      </PaneFrame>
    );
  }
  const project = displayRootForPath(root, roots);
  const name = projectName(project);
  const newFile = t('tree.new_file');
  const newFolder = t('tree.new_folder');
  const isEmptyRoot = !files.rootLoading && !files.error && baseNodes.length === 0;

  const tree = () => {
    if (files.rootLoading && baseNodes.length === 0)
      return <TreeMessage>{t('workspace.loading')}</TreeMessage>;
    if (isEmptyRoot) {
      const reveal = window.contenoxDesktop?.revealPath;
      return (
        <EmptyState
          title={t('workspace.empty')}
          description={root}
          className="px-3 py-6 [&_p]:break-all">
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => navigate('/projects')}>
              {t('workspace.empty_switch_project')}
            </Button>
            {reveal && (
              <Button type="button" variant="ghost" size="sm" onClick={() => void reveal(root)}>
                {t('workspace.empty_open_folder')}
              </Button>
            )}
          </div>
        </EmptyState>
      );
    }
    if (filterActive && (find.status === 'refusal' || find.status === 'error')) {
      return <TreeMessage error>{find.refusalMessage ?? find.errorMessage ?? null}</TreeMessage>;
    }
    if (filterActive && nodes.length === 0) {
      return (
        <TreeMessage>
          {find.status === 'searching'
            ? t('workspace.filter_searching')
            : t('workspace.filter_no_matches')}
        </TreeMessage>
      );
    }
    return (
      <ExplorerTree
        key={filterActive ? `f:${model.activeType?.id}:${model.appliedValue}` : 'all'}
        aria-label={name}
        nodes={nodes}
        selectedId={selectedFilePath}
        onNodeSelect={handleNodeSelect}
        expandedIds={filterActive ? undefined : expansion.expanded}
        onExpandedChange={filterActive ? undefined : expansion.setExpanded}
        menu={
          filterActive
            ? undefined
            : {
                label: entry => t('tree.menu', { name: entry }),
                labels: {
                  open: t('preview.open'),
                  copyPath: t('preview.copy_path'),
                  newFile,
                  newFolder,
                  rename: t('tree.rename'),
                  delete: t('tree.delete'),
                },
                onAction: handleEntryAction,
              }
        }
      />
    );
  };

  return (
    <>
      <FileExplorer
        tabs={props.tabs}
        title={t('acp_sidebar.workspace')}
        name={name}
        path={project.path}
        labels={{
          root: t('tree.project_files', { name }),
          more: t('tree.more'),
          refresh: t('workspace.refresh'),
          newFile,
          newFolder,
        }}
        expanded={collapsedRoot !== root}
        onExpandedChange={open => setCollapsedRoot(open ? null : root)}
        onNewFile={() => startOp({ kind: 'newFile', dir: ROOT_DIR })}
        onNewFolder={() => startOp({ kind: 'newFolder', dir: ROOT_DIR })}
        onRefresh={model.handleRefresh}
        options={[
          {
            id: 'filter',
            label: t('workspace.filter_toggle'),
            icon: <Filter className="size-3.5" />,
            checked: model.filterOpen,
            onToggle: model.toggleFilter,
            content: <FileTreeFilterBar model={model} />,
          },
          {
            id: 'agentView',
            label: t('workspace.agent_view'),
            icon: <ShieldCheck className="size-3.5" />,
            checked: agentView,
            onToggle: () => setAgentView(!agentView),
            content: <AccessLegend error={!!access.error} evaluating={access.isLoading} />,
          },
        ]}>
        {files.error && (
          <WorkspaceBoundaryNotice
            message={files.error}
            roots={roots}
            onRetry={model.handleRefresh}
          />
        )}
        {tree()}
      </FileExplorer>
      <PathNameDialog
        open={op?.kind === 'newFile' || op?.kind === 'newFolder' || op?.kind === 'rename'}
        title={
          op?.kind === 'rename'
            ? t('tree.rename_title')
            : op?.kind === 'newFolder'
              ? t('tree.new_folder')
              : t('tree.new_file')
        }
        label={op?.kind === 'rename' ? t('tree.rename_label') : t('tree.name_label')}
        hint={
          op?.kind === 'rename'
            ? t('tree.rename_hint')
            : op && 'dir' in op && op.dir
              ? t('tree.create_in', { dir: op.dir })
              : t('tree.create_in_root')
        }
        initial={op?.kind === 'rename' ? op.path : ''}
        submitLabel={op?.kind === 'rename' ? t('tree.rename') : t('tree.create')}
        busy={busy}
        error={opError}
        onSubmit={value => void runOp(value)}
        onClose={closeOp}
      />
      <DeleteEntryDialog
        path={op?.kind === 'delete' ? op.path : null}
        isDirectory={op?.kind === 'delete' && op.isDirectory}
        busy={busy}
        error={opError}
        onConfirm={() => void runOp()}
        onClose={closeOp}
      />
    </>
  );
}
