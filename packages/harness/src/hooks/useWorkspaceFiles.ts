import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import i18n from '../i18n';
import { describeRequestError } from '../lib/fetch';
import { cwdApiFetch } from '../lib/projectRuntime';
import { dropDirs, followWorkspaceEvents, treeChangeFor } from '../lib/workspaceEvents';
import { FILE_REQUEST_TIMEOUT_MS } from '../lib/workspaceFileOps';
import type { WorkspaceFileRef } from '../pages/chat/lib/mentions';
import {
  flattenFiles,
  ROOT_DIR,
  type DirCache,
  type WorkspaceEntry,
} from '../pages/chat/lib/workspaceTree';
import { useEditorBuffers, type EditorApi } from './useEditorBuffers';
import { useTreeExpansion, type TreeExpansionApi } from './useTreeExpansion';

export { HITL_POLICY_DEFAULT_VALUE } from '../lib/workspaceAccess';

interface FilesListEntry {
  path: string;
  name: string;
  isDirectory: boolean;
  size: number;
}

interface FileContentResponse {
  path: string;
  content: string;
  contentBase64?: string;
  encoding: string;
  etag?: string;
}

export interface WorkspaceFilePeek {
  path: string;
  text: string;
  isBinary: boolean;
  base64?: string;
  etag: string;
}

export interface UseWorkspaceFilesResult {
  cache: DirCache;
  files: WorkspaceFileRef[];
  rootLoading: boolean;
  isLoading: (dir: string) => boolean;
  error: string | null;
  ensureLoaded: (dir: string) => void;
  refresh: () => void;
  reloadDir: (dir: string) => void;
  readFile: (path: string) => Promise<WorkspaceFilePeek>;
  agentView: boolean;
  setAgentView: (on: boolean) => void;
  hitlPolicyName?: string | null;
  editor: EditorApi;
  tree: TreeExpansionApi;
}

export function filesUrl(path: string, root: string): string {
  const params = new URLSearchParams({ path: path === ROOT_DIR ? '.' : path, root });
  return `/api/files?${params.toString()}`;
}

export function contentUrl(path: string, root: string): string {
  const params = new URLSearchParams({ path, root });
  return `/api/files/content?${params.toString()}`;
}

function cancelListings(requests: Map<string, AbortController | null>) {
  for (const request of requests.values()) request?.abort();
  requests.clear();
}

export function useWorkspaceFiles(
  root: string | null,
  hitlPolicyName?: string | null,
  active = true,
): UseWorkspaceFilesResult {
  const [cache, setCache] = useState<DirCache>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [listedRoot, setListedRoot] = useState(root);
  if (root !== listedRoot) {
    setListedRoot(root);
    setCache({});
    setLoading({});
    setErrors({});
  }
  const [agentView, setAgentView] = useState(false);
  const rootRef = useRef(root);
  rootRef.current = root;
  // A null entry marks a successful listing. Failed listings can be requested again.
  const requestedRef = useRef(new Map<string, AbortController | null>());
  const cacheRef = useRef(cache);
  cacheRef.current = cache;

  const readFile = useCallback(
    async (path: string): Promise<WorkspaceFilePeek> => {
      if (!root) return { path, text: '', isBinary: false, etag: '' };
      const resp = await cwdApiFetch<FileContentResponse>(root, contentUrl(path, root));
      if (resp.encoding === 'base64') {
        return {
          path: resp.path,
          text: '',
          isBinary: true,
          base64: resp.contentBase64 ?? '',
          etag: resp.etag ?? '',
        };
      }
      return { path: resp.path, text: resp.content ?? '', isBinary: false, etag: resp.etag ?? '' };
    },
    [root],
  );
  const editor = useEditorBuffers(root, readFile);
  const editorRef = useRef(editor);
  editorRef.current = editor;

  const load = useCallback(
    async (dir: string) => {
      if (!active || !root || rootRef.current !== root) return;
      requestedRef.current.get(dir)?.abort();
      const request = new AbortController();
      requestedRef.current.set(dir, request);
      const isCurrent = () => rootRef.current === root && requestedRef.current.get(dir) === request;
      setLoading(prev => ({ ...prev, [dir]: true }));
      try {
        const entries = await cwdApiFetch<FilesListEntry[]>(root, filesUrl(dir, root), {
          signal: request.signal,
          timeoutMs: FILE_REQUEST_TIMEOUT_MS,
        });
        if (!isCurrent()) return;
        const mapped: WorkspaceEntry[] = entries.map(e => ({
          path: e.path,
          name: e.name,
          isDirectory: e.isDirectory,
        }));
        setCache(prev => ({ ...prev, [dir]: mapped }));
        setErrors(prev => {
          if (!(dir in prev)) return prev;
          const next = { ...prev };
          delete next[dir];
          return next;
        });
        requestedRef.current.set(dir, null);
      } catch (err) {
        if (!isCurrent()) return;
        requestedRef.current.delete(dir);
        setErrors(prev => ({
          ...prev,
          [dir]: i18n.t('tree.list_failed', {
            path: dir || root,
            reason: describeRequestError(err),
          }),
        }));
      }
      setLoading(prev => ({ ...prev, [dir]: false }));
    },
    [root, active],
  );

  useEffect(() => {
    const requests = requestedRef.current;
    if (active && root) {
      void load(ROOT_DIR);
      for (const dir of Object.keys(cacheRef.current)) {
        if (dir !== ROOT_DIR) void load(dir);
      }
      editorRef.current.handleEvent({ type: 'fs.rescan', subject: '' });
    } else {
      setLoading({});
    }
    return () => cancelListings(requests);
  }, [active, root, load]);

  const ensureLoaded = useCallback(
    (dir: string) => {
      if (requestedRef.current.has(dir)) return;
      void load(dir);
    },
    [load],
  );

  const tree = useTreeExpansion(root, cache, ensureLoaded);
  const treeRef = useRef(tree);
  treeRef.current = tree;
  const lastEvent = useRef<{ root: string; nid: number } | null>(null);

  useEffect(() => {
    if (!active || !root) return;
    const controller = new AbortController();
    const due = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = (dirs: Iterable<string>) => {
      for (const dir of dirs) due.add(dir);
      if (timer || due.size === 0) return;
      timer = setTimeout(() => {
        timer = null;
        const dirs = [...due];
        due.clear();
        for (const dir of dirs) {
          if (cacheRef.current[dir] !== undefined) void load(dir);
        }
      }, 150);
    };
    void followWorkspaceEvents({
      root,
      since: lastEvent.current?.root === root ? lastEvent.current.nid : null,
      signal: controller.signal,
      onConnected: resumed => {
        if (controller.signal.aborted) return;
        if (resumed) {
          schedule(Object.keys(cacheRef.current));
          editorRef.current.handleEvent({ type: 'fs.rescan', subject: '' });
        }
      },
      onEvent: event => {
        if (controller.signal.aborted) return;
        if (typeof event.nid === 'number') lastEvent.current = { root, nid: event.nid };
        editorRef.current.handleEvent(event);
        treeRef.current.handleEvent(event);
        const change = treeChangeFor(event, cacheRef.current);
        if (!change) return;
        if (change.all) {
          schedule(Object.keys(cacheRef.current));
          return;
        }
        if (change.drop.length > 0) {
          for (const path of change.drop) {
            for (const key of requestedRef.current.keys()) {
              if (key === path || key.startsWith(`${path}/`)) {
                requestedRef.current.get(key)?.abort();
                requestedRef.current.delete(key);
                setLoading(prev => ({ ...prev, [key]: false }));
              }
            }
          }
          setCache(prev => dropDirs(prev, change.drop));
        }
        schedule(change.reload);
      },
    });
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [active, root, load]);

  const reloadDir = useCallback(
    (dir: string) => {
      if (dir === ROOT_DIR || cacheRef.current[dir] !== undefined) void load(dir);
    },
    [load],
  );

  const refresh = useCallback(() => {
    cancelListings(requestedRef.current);
    setCache({});
    setLoading({});
    setErrors({});
    if (root) void load(ROOT_DIR);
  }, [root, load]);

  const files = useMemo(() => flattenFiles(cache), [cache]);
  const isLoading = useCallback((dir: string) => !!loading[dir], [loading]);

  return {
    cache,
    files,
    rootLoading: !!loading[ROOT_DIR],
    isLoading,
    error: errors[ROOT_DIR] ?? Object.values(errors)[0] ?? null,
    ensureLoaded,
    refresh,
    reloadDir,
    readFile,
    agentView,
    setAgentView,
    hitlPolicyName,
    editor,
    tree,
  };
}
