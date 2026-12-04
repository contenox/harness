import { act, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { resetProjectRuntimeCaches } from '../lib/projectRuntime';
import { FILE_REQUEST_TIMEOUT_MS } from '../lib/workspaceFileOps';
import { ROOT_DIR } from '../pages/chat/lib/workspaceTree';
import { installFakeDom } from '../test/fakeDom';
import { useWorkspaceFiles } from './useWorkspaceFiles';

const project = 'D:/work/project';
vi.mock('../lib/api', () => ({
  api: { getWorkspaceRoots: async () => ({ roots: [{ path: project, default: false }] }) },
}));

type Files = ReturnType<typeof useWorkspaceFiles>;

function Tree({
  cwd,
  onCommit,
  active = true,
}: {
  cwd: string | null;
  onCommit: (files: Files) => void;
  active?: boolean;
}) {
  const files = useWorkspaceFiles(cwd, null, active);
  useLayoutEffect(() => onCommit(files), [files, onCommit]);
  return (
    files.error ??
    (files.rootLoading ? 'Loading' : files.cache[ROOT_DIR]?.map(e => e.name).join(','))
  );
}

function listing(name: string) {
  return Response.json([{ path: name, name, isDirectory: false, size: 1 }]);
}

describe('restored workspace tree', () => {
  let dom: ReturnType<typeof installFakeDom>;
  let root: ReturnType<typeof createRoot>;
  const ensure = vi.fn(async () => ({ ok: true, prefix: '/rt/project' }));
  const list = vi.fn<(url: URL, signal?: AbortSignal | null) => Promise<Response>>();
  const content = vi.fn<(url: URL) => Promise<Response>>();
  let files: Files;
  const render = (cwd: string | null, inspect?: (snapshot: Files) => void) =>
    act(async () =>
      root.render(
        <Tree
          cwd={cwd}
          onCommit={snapshot => {
            files = snapshot;
            inspect?.(snapshot);
          }}
        />,
      ),
    );

  beforeEach(() => {
    resetProjectRuntimeCaches();
    dom = installFakeDom();
    root = createRoot(dom.container as unknown as HTMLElement);
    Object.assign(window, { contenoxDesktop: { platform: 'win32', ensureProjectRuntime: ensure } });
    list.mockReset();
    content.mockReset();
    vi.stubGlobal('fetch', (input: string | URL, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/api/files/content')) return content(url);
      return url.pathname.endsWith('/api/files')
        ? list(url, init?.signal)
        : Promise.resolve(new Response(null, { status: 404 }));
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
    dom.uninstall();
  });

  it.each([project, 'd:/work/project', 'D:\\work\\project'])(
    'loads the project listing when the saved cwd arrives as %s',
    async cwd => {
      list.mockImplementation(async url =>
        listing(url.pathname.startsWith('/rt/project/') ? 'project.txt' : 'default.txt'),
      );
      await render(null);
      expect(list).not.toHaveBeenCalled();
      await render(cwd);
      expect(list.mock.calls[0][0].searchParams.get('root')).toBe(cwd);
      expect(dom.container.textContent).toBe('project.txt');
    },
  );

  it('keeps a failed cold start from displaying the default listing', async () => {
    ensure.mockResolvedValueOnce({ ok: false, prefix: '' });
    list.mockResolvedValue(listing('default.txt'));
    await render(project);
    expect(list).not.toHaveBeenCalled();
    expect(dom.container.textContent).toContain('workspace is unavailable');
  });

  it.each([false, true])(
    'ignores a superseded listing when returning to the first root is %s',
    async revisit => {
      let finish!: (response: Response) => void;
      list.mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finish = resolve;
          }),
      );
      list.mockImplementation(async () => listing('current.txt'));
      await render(project);
      expect(dom.container.textContent).toBe('Loading');
      await render('/other');
      if (revisit) await render(project);
      expect(dom.container.textContent).toBe('current.txt');
      await act(async () => finish(listing('stale.txt')));
      expect(dom.container.textContent).toBe('current.txt');
    },
  );

  it('bounds the loading time when listing headers arrive but the JSON body stalls', async () => {
    vi.useFakeTimers();
    let body!: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        body = controller;
      },
    });
    list.mockResolvedValue(new Response(stream));
    // Model fetch aborting an in-progress body read as it would in the browser.
    const fetchListing = vi.mocked(globalThis.fetch);
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      if (new URL(url, 'http://localhost').pathname.endsWith('/api/files')) {
        init.signal?.addEventListener('abort', () =>
          body.error(new DOMException('Aborted', 'AbortError')),
        );
      }
      return fetchListing(url, init);
    });
    try {
      await render(project);
      expect(dom.container.textContent).toBe('Loading');
      await act(async () => vi.advanceTimersByTimeAsync(FILE_REQUEST_TIMEOUT_MS));
      expect(dom.container.textContent).toBe(
        i18n.t('tree.list_failed', { path: project, reason: i18n.t('errors.timeout') }),
      );
    } finally {
      await act(async () => body.error(new Error('end of test')));
    }
  });

  it('never commits the previous file list under a newly selected root', async () => {
    list.mockImplementation(async url =>
      listing(url.searchParams.get('root') === project ? 'first.txt' : 'second.txt'),
    );
    await render(project);
    expect(files.files.map(file => file.path)).toEqual(['first.txt']);
    const commits: string[][] = [];
    await render('/other', snapshot => commits.push(snapshot.files.map(file => file.path)));
    expect(commits.at(-1)).toEqual(['second.txt']);
    expect(commits.flat()).not.toContain('first.txt');
  });

  it('retries a failed folder listing when the folder is collapsed and expanded again', async () => {
    list
      .mockResolvedValueOnce(
        Response.json([{ path: 'src', name: 'src', isDirectory: true, size: 0 }]),
      )
      .mockResolvedValueOnce(new Response('temporary failure', { status: 503 }))
      .mockResolvedValueOnce(listing('src/recovered.ts'));
    await render(project);
    await act(async () => files.tree.setExpanded('src', true));
    expect(files.error).toContain('temporary failure');
    await act(async () => files.tree.setExpanded('src', false));
    await act(async () => files.tree.setExpanded('src', true));
    expect(list.mock.calls.map(([url]) => url.searchParams.get('path'))).toEqual([
      '.',
      'src',
      'src',
    ]);
    expect(files.cache.src?.map(entry => entry.path)).toEqual(['src/recovered.ts']);
    expect(files.error).toBeNull();
  });

  it('keeps the failed root and HTTP reason visible when another directory loads successfully', async () => {
    list
      .mockResolvedValueOnce(new Response('runtime is restarting', { status: 503 }))
      .mockResolvedValueOnce(listing('src/file.ts'))
      .mockResolvedValueOnce(listing('back.txt'));
    await render(project);
    await act(async () => files.ensureLoaded('src'));
    expect(dom.container.textContent).toContain(project);
    expect(dom.container.textContent).toContain('HTTP 503 · runtime is restarting');
    await act(async () => files.reloadDir(ROOT_DIR));
    expect(dom.container.textContent).toBe('back.txt');
  });

  it('keeps only the visible chat subscribed and resumes its cursor when returning to it', async () => {
    list.mockImplementation(async () => listing('visible.txt'));
    const fetchListing = globalThis.fetch;
    const streams: { url: URL; signal: AbortSignal }[] = [];
    vi.stubGlobal('fetch', (input: string, init: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      if (!url.pathname.endsWith('/events/stream')) return fetchListing(input, init);
      const signal = init.signal!;
      streams.push({ url, signal });
      return Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(
                new TextEncoder().encode(
                  'data: {"nid":17,"type":"fs.modified","subject":"visible.txt"}\n\n',
                ),
              );
              signal.addEventListener('abort', () => controller.close(), { once: true });
            },
          }),
        ),
      );
    });
    const select = (index: number) =>
      act(async () =>
        root.render(
          Array.from({ length: 7 }, (_, tab) => (
            <Tree key={tab} cwd={project} active={tab === index} onCommit={() => {}} />
          )),
        ),
      );
    for (const index of [0, 1, 2, 3, 4, 5, 6, 0]) {
      await select(index);
      expect(streams.filter(stream => !stream.signal.aborted)).toHaveLength(1);
    }
    expect(list).toHaveBeenCalledTimes(8);
    expect(streams).toHaveLength(8);
    expect(streams.at(-1)?.url.searchParams.get('since')).toBe('17');
  });

  it('coalesces repeated requests for a folder while its first listing is pending', async () => {
    let finish!: (response: Response) => void;
    list.mockResolvedValueOnce(listing('root.txt')).mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    );
    await render(project);
    await act(async () => {
      files.ensureLoaded('src');
      files.ensureLoaded('src');
    });
    expect(files.isLoading('src')).toBe(true);
    expect(list).toHaveBeenCalledTimes(2);
    await act(async () => finish(listing('src/file.ts')));
    expect(files.isLoading('src')).toBe(false);
    expect(files.cache.src?.[0].path).toBe('src/file.ts');
  });

  it('preserves a refreshed listing when the original request fails late', async () => {
    let finish!: (response: Response) => void;
    list
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce(listing('fresh.txt'));
    await render(project);
    await act(async () => files.refresh());
    await act(async () => finish(new Response('old error', { status: 500 })));
    expect(files.cache[ROOT_DIR]?.[0].path).toBe('fresh.txt');
    expect(files.error).toBeNull();
    expect(files.rootLoading).toBe(false);
  });

  it('releases the previous workspace listing when switching projects', async () => {
    let finish!: (response: Response) => void;
    list
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce(listing('new.txt'));
    await render(project);
    const signal = list.mock.calls[0][1];
    try {
      await render('/other');
      expect(signal?.aborted).toBe(true);
    } finally {
      await act(async () => finish(listing('old.txt')));
    }
  });

  it('keeps a late file read from replacing the same open path in another project', async () => {
    const path = 'README.md';
    const version = (text: string) =>
      Response.json({ path, content: text, encoding: 'utf8', etag: text });
    let finish!: (response: Response) => void;
    list.mockImplementation(async () => listing(path));
    content
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce(version('second'));
    await render(project);
    await act(async () => files.editor.open(path));
    await render('/other');
    await act(async () => files.editor.open(path));
    expect(files.editor.buffers[path].text).toBe('second');
    await act(async () => finish(version('first')));
    expect(files.editor.buffers[path].text).toBe('second');
  });
});
