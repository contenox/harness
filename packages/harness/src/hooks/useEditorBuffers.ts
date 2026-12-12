import { useMemo, useSyncExternalStore } from 'react';
import {
  buffersReducer,
  isDirty,
  touchedPaths,
  type BufferAction,
  type EditorBuffers,
} from '../lib/editorBuffers';
import { ApiError } from '../lib/fetch';
import { cwdRawFetch } from '../lib/projectRuntime';
import { useWorkbenchDrafts } from '../lib/workbenchDrafts';
import type { WorkspaceEvent } from '../lib/workspaceEvents';
import { comparisonPath } from '../lib/workspaceRoots';

export interface FileVersion {
  text: string;
  etag: string;
  isBinary: boolean;
  base64?: string;
}

export type PutResult =
  | { kind: 'saved'; etag: string }
  | { kind: 'conflict'; currentEtag: string }
  | { kind: 'error'; message: string };

export interface EditorApi {
  buffers: EditorBuffers;
  open: (path: string) => void;
  edit: (path: string, text: string) => void;
  save: (path: string) => Promise<boolean>;
  reload: (path: string) => Promise<void>;
  overwrite: (path: string) => Promise<boolean>;
  close: (path: string) => void;
  moved: (from: string, to: string) => void;
  handleEvent: (event: Pick<WorkspaceEvent, 'type' | 'subject' | 'data'>) => void;
}

export async function putFile(
  root: string,
  path: string,
  text: string,
  ifMatch: string | null,
): Promise<PutResult> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (ifMatch) headers['If-Match'] = `"${ifMatch}"`;
  let response: Response;
  try {
    response = await cwdRawFetch(root, `/api/files?${new URLSearchParams({ root }).toString()}`, {
      method: ifMatch ? 'PUT' : 'POST',
      headers,
      credentials: 'same-origin',
      body: JSON.stringify({ path, content: text }),
    });
  } catch (err) {
    return { kind: 'error', message: err instanceof Error ? err.message : String(err) };
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const record = (body ?? {}) as Record<string, unknown>;
  if (response.status === 409) {
    const error = (record.error ?? {}) as Record<string, unknown>;
    return {
      kind: 'conflict',
      currentEtag: typeof error.currentEtag === 'string' ? error.currentEtag : '',
    };
  }
  if (!response.ok) {
    const error = (record.error ?? {}) as Record<string, unknown>;
    return {
      kind: 'error',
      message:
        typeof error.message === 'string' ? error.message : `save failed (${response.status})`,
    };
  }
  return { kind: 'saved', etag: typeof record.etag === 'string' ? record.etag : '' };
}

function postEditorEvent(root: string, type: string, subject: string) {
  void cwdRawFetch(root, `/api/workspace/events?${new URLSearchParams({ root }).toString()}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ type, subject }),
  }).catch(() => undefined);
}

export function createEditorStore(
  root: string | null,
  readVersion: (path: string) => Promise<FileVersion>,
) {
  let buffers: EditorBuffers = {};
  const listeners = new Set<() => void>();
  const checks = new Map<string, ReturnType<typeof setTimeout>>();
  const reported = new Map<string, boolean>();
  const writes = new Map<string, { next: string | null; done: Promise<boolean> }>();
  const reads = new Map<string, symbol>();

  function dispatch(action: BufferAction) {
    const next = buffersReducer(buffers, action);
    if (next === buffers) return;
    buffers = next;
    for (const listener of listeners) listener();
  }

  function report(path: string, dirty: boolean) {
    if (!root || !reported.has(path) || reported.get(path) === dirty) return;
    reported.set(path, dirty);
    postEditorEvent(root, dirty ? 'editor.dirty' : 'editor.clean', path);
  }

  const load = async (path: string, markClean = false) => {
    const owner = Symbol();
    reads.set(path, owner);
    try {
      const v = await readVersion(path);
      if (owner !== reads.get(path)) return;
      dispatch({
        type: 'loaded',
        path,
        text: v.text,
        etag: v.etag,
        binary: v.isBinary,
        base64: v.base64,
      });
      if (markClean) report(path, false);
    } catch {
      if (owner === reads.get(path)) dispatch({ type: 'loadFailed', path });
    }
  };

  const open = (path: string) => {
    if (!root || reported.has(path)) return;
    reported.set(path, false);
    dispatch({ type: 'opened', path });
    postEditorEvent(root, 'editor.opened', path);
    void load(path);
  };

  const edit = (path: string, text: string) => {
    const before = buffers[path];
    if (!before || before.status !== 'ready' || before.text === text) return;
    dispatch({ type: 'edited', path, text });
    report(path, text !== before.base);
  };

  const conflictFrom = async (path: string, reason: 'save' | 'disk', currentEtag: string) => {
    const owner = Symbol();
    reads.set(path, owner);
    try {
      const v = await readVersion(path);
      if (owner !== reads.get(path)) return;
      dispatch({
        type: 'conflicted',
        path,
        conflict: {
          reason,
          currentEtag: v.etag,
          diskText: v.isBinary ? null : v.text,
          deleted: false,
        },
      });
    } catch (err) {
      if (owner !== reads.get(path)) return;
      const deleted = err instanceof ApiError && err.status === 404;
      dispatch({
        type: 'conflicted',
        path,
        conflict: { reason, currentEtag, diskText: null, deleted },
      });
    }
  };

  const write = async (path: string, ifMatch: string | null): Promise<boolean> => {
    const b = buffers[path];
    if (!root || !b || b.status !== 'ready') return false;
    const pending = writes.get(path);
    if (pending) {
      // Ctrl+S after undo can arrive before the first PUT acknowledges.
      // Queue the explicitly saved snapshot and use the new etag for its PUT.
      pending.next = b.text;
      return pending.done;
    }
    reads.delete(path);
    const job = { next: null as string | null, done: Promise.resolve(false) };
    writes.set(path, job);
    dispatch({ type: 'saveStarted', path });
    const persist = async () => {
      let text = b.text;
      let etag = ifMatch;
      for (;;) {
        const result = await putFile(root, path, text, etag);
        if (writes.get(path) !== job) return false;
        if (result.kind === 'conflict') {
          await conflictFrom(path, 'save', result.currentEtag);
          return false;
        }
        if (result.kind === 'error') {
          dispatch({ type: 'saveFailed', path, message: result.message });
          return false;
        }
        dispatch({ type: 'saved', path, text, etag: result.etag });
        if (job.next === null || job.next === text) {
          const clean = buffers[path]?.text === text;
          if (clean) report(path, false);
          return clean;
        }
        text = job.next;
        job.next = null;
        etag = result.etag;
        dispatch({ type: 'saveStarted', path });
      }
    };
    job.done = persist().finally(() => {
      if (writes.get(path) === job) writes.delete(path);
      collect();
    });
    return job.done;
  };

  const save = (path: string) => write(path, buffers[path]?.etag || null);

  const overwrite = (path: string) => {
    const conflict = buffers[path]?.conflict;
    return write(path, conflict?.deleted ? null : conflict?.currentEtag || null);
  };

  const reload = (path: string) => load(path, true);

  const close = (path: string) => {
    if (!reported.has(path)) return;
    reported.delete(path);
    reads.delete(path);
    clearTimeout(checks.get(path));
    checks.delete(path);
    writes.delete(path);
    dispatch({ type: 'closed', path });
    if (root) postEditorEvent(root, 'editor.closed', path);
  };

  const moved = (from: string, to: string) => {
    const loading: string[] = [];
    for (const [p, dirty] of [...reported]) {
      if (p === from || p.startsWith(`${from}/`)) {
        const next = to + p.slice(from.length);
        if (buffers[p]?.status === 'loading') loading.push(next);
        clearTimeout(checks.get(p));
        checks.delete(p);
        reads.delete(p);
        reported.delete(p);
        reported.set(next, dirty);
      }
    }
    dispatch({ type: 'moved', from, to });
    for (const path of loading) void load(path);
  };

  const handleEvent = (event: Pick<WorkspaceEvent, 'type' | 'subject' | 'data'>) => {
    for (const path of touchedPaths(event, Object.keys(buffers))) {
      const existing = checks.get(path);
      if (existing) clearTimeout(existing);
      checks.set(
        path,
        setTimeout(() => {
          checks.delete(path);
          const b = buffers[path];
          if (!b || b.status === 'loading' || b.saving) return;
          const owner = Symbol();
          reads.set(path, owner);
          void readVersion(path)
            .then(v => {
              if (owner !== reads.get(path)) return;
              dispatch({
                type: 'diskChanged',
                path,
                text: v.text,
                etag: v.etag,
                binary: v.isBinary,
                base64: v.base64,
              });
            })
            .catch(err => {
              if (owner !== reads.get(path)) return;
              if (err instanceof ApiError && err.status === 404) {
                dispatch({ type: 'diskChanged', path, text: null, etag: '' });
              }
            });
        }, 200),
      );
    }
  };

  // The working copy outlives a route. Release clean files and binary data as
  // soon as the last consumer detaches. Pending saves finish against this store.
  function collect() {
    if (listeners.size) return;
    for (const path of Object.keys(buffers)) {
      if (!isDirty(buffers[path]) && !writes.has(path)) close(path);
    }
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      queueMicrotask(collect);
    };
  }
  return {
    subscribe,
    snapshot: () => buffers,
    hasChanges: () => writes.size > 0 || Object.values(buffers).some(isDirty),
    actions: { open, edit, save, reload, overwrite, close, moved, handleEvent },
  };
}

export function useEditorBuffers(
  root: string | null,
  readVersion: (path: string) => Promise<FileVersion>,
): EditorApi {
  const { editors } = useWorkbenchDrafts();
  const store = useMemo(() => {
    if (!root) return createEditorStore(null, readVersion);
    const key = comparisonPath(root);
    let entry = editors.get(key);
    if (!entry) {
      entry = createEditorStore(root, readVersion);
      editors.set(key, entry);
    }
    return entry;
  }, [root, readVersion, editors]);
  const buffers = useSyncExternalStore(store.subscribe, store.snapshot);
  return useMemo(() => ({ buffers, ...store.actions }), [buffers, store]);
}
