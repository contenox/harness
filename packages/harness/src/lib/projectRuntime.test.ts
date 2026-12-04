import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';

vi.mock('./api', () => ({
  api: {
    getWorkspaceRoots: vi.fn(async () => ({
      roots: [
        { path: '/proj/a', default: false },
        { path: '/home/u/Contenox', default: true },
      ],
    })),
  },
}));

import { api } from './api';
import {
  acpWsUrl,
  cwdApiFetch,
  cwdRawFetch,
  ensureProjectPrefix,
  isRuntimeNotRunning,
  prefixForCwd,
  projectApiFetch,
  resetProjectRuntimeCaches,
  withPrefix,
} from './projectRuntime';

type Ensure = (
  p: string,
) => Promise<{ ok: true; key: string; prefix: string } | { ok: false; error: string }>;

function installBridge(ensure: Ensure) {
  (globalThis as { window?: unknown }).window = {
    contenoxDesktop: { ensureProjectRuntime: ensure },
  };
}

beforeEach(() => {
  resetProjectRuntimeCaches();
  (globalThis as { window?: unknown }).window = {};
});
afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
  vi.unstubAllGlobals();
});

describe('projectRuntime', () => {
  it('returns the same origin prefix without a bridge', async () => {
    expect(await ensureProjectPrefix('/proj/a')).toBe('');
    expect(await prefixForCwd('/proj/a')).toBe('');
  });

  it('caches the ensured prefix per normalized path', async () => {
    const ensure = vi.fn<Ensure>(async () => ({ ok: true, key: 'k', prefix: '/rt/k' }));
    installBridge(ensure);
    expect(await ensureProjectPrefix('/proj/a')).toBe('/rt/k');
    expect(await ensureProjectPrefix('/proj/a/')).toBe('/rt/k');
    expect(ensure).toHaveBeenCalledTimes(1);
    expect(await ensureProjectPrefix('/proj/a', { force: true })).toBe('/rt/k');
    expect(ensure).toHaveBeenCalledTimes(2);
  });

  it('accepts the shared development runtime selected by the desktop bridge', async () => {
    installBridge(async () => ({ ok: true, key: '', prefix: '' }));
    expect(await prefixForCwd('/proj/a')).toBe('');
  });

  it('reports a startup failure and retries on the next ensure', async () => {
    const ensure = vi
      .fn<Ensure>()
      .mockResolvedValueOnce({ ok: false, error: 'startup failed' })
      .mockResolvedValueOnce({ ok: true, key: 'k', prefix: '/rt/k' });
    installBridge(ensure);
    await expect(ensureProjectPrefix('/proj/a')).rejects.toThrow('startup failed');
    expect(await ensureProjectPrefix('/proj/a')).toBe('/rt/k');
  });

  it('maps a cwd inside a project to that project prefix, others to default', async () => {
    installBridge(async () => ({ ok: true, key: 'k', prefix: '/rt/k' }));
    expect(await prefixForCwd('/proj/a/sub')).toBe('/rt/k');
    expect(await prefixForCwd('/other')).toBe('');
  });

  it('times out a stuck desktop startup without dispatching a late write and allows another attempt', async () => {
    vi.useFakeTimers();
    try {
      let finish!: (result: Awaited<ReturnType<Ensure>>) => void;
      const ensure = vi
        .fn<Ensure>()
        .mockImplementationOnce(
          () =>
            new Promise(resolve => {
              finish = resolve;
            }),
        )
        .mockResolvedValueOnce({ ok: true, key: 'k', prefix: '/rt/k' });
      installBridge(ensure);
      const request = vi.fn();
      vi.stubGlobal('fetch', request);
      const write = cwdApiFetch('/proj/a', '/api/files', { method: 'POST' });
      const failed = expect(write).rejects.toThrow(
        i18n.t('tree.runtime_timeout', { path: '/proj/a' }),
      );
      await vi.advanceTimersByTimeAsync(75_000);
      await failed;
      expect(await ensureProjectPrefix('/proj/a')).toBe('/rt/k');
      finish({ ok: true, key: 'old', prefix: '/rt/old' });
      expect(await ensureProjectPrefix('/proj/a')).toBe('/rt/k');
      expect(request).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('recovers from a cold inventory failure without sending a file listing to the default runtime', async () => {
    vi.mocked(api.getWorkspaceRoots).mockRejectedValueOnce(new Error('inventory unavailable'));
    installBridge(async () => ({ ok: true, key: 'k', prefix: '/rt/k' }));
    const paths: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      paths.push(new URL(url).pathname);
      return Response.json([]);
    });
    const list = () => cwdApiFetch('/proj/a/sub', '/api/files?path=.&root=/proj/a/sub');
    await expect(list()).rejects.toThrow('inventory unavailable');
    expect(paths).toEqual([]);
    await list();
    expect(paths).toEqual(['/rt/k/api/files']);
  });

  it('shares the inventory lookup between concurrent project requests', async () => {
    installBridge(async () => ({ ok: true, key: 'k', prefix: '/rt/k' }));
    const lookup = vi.mocked(api.getWorkspaceRoots);
    lookup.mockClear();
    expect(await Promise.all([prefixForCwd('/proj/a'), prefixForCwd('/proj/a/sub')])).toEqual([
      '/rt/k',
      '/rt/k',
    ]);
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it('keeps an explicit project mutation off the default instance if the project is unavailable', async () => {
    installBridge(async () => ({ ok: false, error: 'unavailable' }));
    const request = vi.fn();
    vi.stubGlobal('fetch', request);
    await expect(
      projectApiFetch('/proj/a', '/api/local-ai/operations', { method: 'POST' }),
    ).rejects.toThrow('workspace is unavailable');
    expect(request).not.toHaveBeenCalled();
  });

  it('maps the default root to the default runtime without ensuring a project runtime', async () => {
    const ensure = vi.fn<Ensure>(async () => ({ ok: true, key: 'k', prefix: '/rt/k' }));
    installBridge(ensure);
    expect(await prefixForCwd('/home/u/Contenox')).toBe('');
    expect(await prefixForCwd('/home/u/Contenox/sub')).toBe('');
    expect(ensure).not.toHaveBeenCalled();
  });

  it('re-ensures once and retries on 503 runtime_not_running', async () => {
    const ensure = vi.fn<Ensure>(async () => ({ ok: true, key: 'k', prefix: '/rt/k' }));
    installBridge(ensure);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'runtime_not_running' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await cwdRawFetch('/proj/a', '/api/files?x=1');
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls.map(c => c[0])).toEqual([
      '/rt/k/api/files?x=1',
      '/rt/k/api/files?x=1',
    ]);
    expect(ensure).toHaveBeenCalledTimes(2);
  });

  it('helpers', () => {
    expect(withPrefix('', '/api/x')).toBe('/api/x');
    expect(withPrefix('/rt/k', '/api/x')).toBe('/rt/k/api/x');
    expect(acpWsUrl('/rt/k', { protocol: 'http:', host: 'h:1' })).toBe('ws://h:1/rt/k/acp');
    expect(acpWsUrl('', { protocol: 'https:', host: 'h' })).toBe('wss://h/acp');
    expect(isRuntimeNotRunning(503, { error: 'runtime_not_running' })).toBe(true);
    expect(isRuntimeNotRunning(500, { error: 'runtime_not_running' })).toBe(false);
    expect(isRuntimeNotRunning(503, { error: 'other' })).toBe(false);
  });
});
