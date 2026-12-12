import type { ExplorerAction, FileTreeNode } from '@contenox/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UseWorkspaceFilesResult } from '../../../hooks/useWorkspaceFiles';
import { isDirty } from '../../../lib/editorBuffers';
import { ApiError, describeRequestError } from '../../../lib/fetch';
import { parentDir } from '../../../lib/workspaceEvents';
import {
  createFile,
  createFolder,
  deletePath,
  foldersDownTo,
  joinPath,
  movePath,
} from '../../../lib/workspaceFileOps';
import { ROOT_DIR } from '../lib/workspaceTree';

export interface FileTreeTarget {
  root: string | null;
  files: UseWorkspaceFilesResult;
  onOpenFile: (path: string) => void;
  onPathMoved?: (from: string, to: string) => void;
  onPathDeleted?: (path: string) => void;
}

type TreeOp =
  | { kind: 'newFile' | 'newFolder'; dir: string }
  | { kind: 'rename'; path: string; isDirectory: boolean }
  | { kind: 'delete'; path: string; isDirectory: boolean };

/** Perform workspace mutations here so the explorer never needs a runtime or editor instance. */
export function useFileTreeActions(
  { root, files, onOpenFile, onPathMoved, onPathDeleted }: FileTreeTarget,
  onChanged: () => void,
) {
  const { t } = useTranslation();
  const { reloadDir, editor, tree: expansion } = files;
  const { reveal } = expansion;
  const [op, setOp] = useState<TreeOp | null>(null);
  const [busy, setBusy] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);
  const startOp = (next: TreeOp) => {
    setOpError(null);
    setOp(next);
  };
  const closeOp = () => {
    if (busy) return;
    setOp(null);
    setOpError(null);
  };

  const runOp = async (value?: string) => {
    if (!root || !op || busy) return;
    if (op.kind === 'delete' || op.kind === 'rename') {
      for (const buffer of Object.values(editor.buffers)) {
        if (buffer.path !== op.path && !buffer.path.startsWith(op.path + '/')) continue;
        if (buffer.saving || (op.kind === 'delete' && isDirty(buffer))) {
          setOpError(
            t(buffer.saving ? 'tree.wait_save' : 'tree.unsaved_file', { path: buffer.path }),
          );
          return;
        }
      }
    }
    setBusy(true);
    setOpError(null);
    const current: TreeOp = op;
    let target = '';
    try {
      switch (current.kind) {
        case 'newFile':
          target = joinPath(current.dir, value ?? '');
          await createFile(root, target);
          break;
        case 'newFolder':
          target = joinPath(current.dir, value ?? '');
          await createFolder(root, target);
          break;
        case 'rename':
          target = value ?? current.path;
          await movePath(root, current.path, target);
          break;
        case 'delete':
          target = current.path;
          await deletePath(root, target, current.isDirectory);
          break;
      }
    } catch (error) {
      const uncertain = error instanceof ApiError && error.status === 0;
      setOpError(
        t(uncertain ? 'tree.change_unconfirmed' : 'tree.change_failed', {
          path: target,
          reason: describeRequestError(error),
        }),
      );
      return;
    } finally {
      setBusy(false);
    }
    setOp(null);
    onChanged();
    switch (current.kind) {
      case 'newFile':
      case 'newFolder': {
        const folders = foldersDownTo(current.dir, target);
        reloadDir(current.dir);
        folders.forEach(dir => reloadDir(dir));
        if (current.kind === 'newFolder') {
          reveal([...folders, target]);
        } else {
          reveal(folders);
          onOpenFile(target);
        }
        break;
      }
      case 'rename':
        reloadDir(parentDir(current.path));
        reloadDir(parentDir(target));
        editor.moved(current.path, target);
        expansion.moved(current.path, target);
        reveal(foldersDownTo(ROOT_DIR, target));
        onPathMoved?.(current.path, target);
        break;
      case 'delete':
        reloadDir(parentDir(current.path));
        expansion.deleted(current.path);
        for (const open of Object.keys(editor.buffers)) {
          if (open === current.path || open.startsWith(`${current.path}/`)) editor.close(open);
        }
        onPathDeleted?.(current.path);
        break;
    }
  };

  function handleEntryAction(action: ExplorerAction, node: FileTreeNode) {
    const path = node.path ?? node.id;
    switch (action) {
      case 'open':
        return onOpenFile(path);
      case 'copyPath':
        return void navigator.clipboard.writeText(path);
      case 'newFile':
      case 'newFolder':
        return startOp({ kind: action, dir: path });
      case 'rename':
      case 'delete':
        return startOp({ kind: action, path, isDirectory: !!node.isDirectory });
    }
  }

  return { op, busy, opError, startOp, closeOp, runOp, handleEntryAction };
}
