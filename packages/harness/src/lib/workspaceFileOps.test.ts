import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { createFile, FILE_REQUEST_TIMEOUT_MS, foldersDownTo } from './workspaceFileOps';

describe('workspace file mutations', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it.each([
    [
      Response.json({ error: { message: 'revision changed' } }, { status: 409 }),
      409,
      'revision changed',
    ],
    [
      new Response('upstream connection closed', { status: 503 }),
      503,
      'upstream connection closed',
    ],
    [
      new Response('runtime is restarting', {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }),
      502,
      'runtime is restarting',
    ],
  ] as const)('preserves the server error on create', async (response, status, message) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    await expect(createFile('/project', 'test')).rejects.toMatchObject({ status, message });
  });

  it('accepts a successful write without a response document', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(createFile('/project', 'test')).resolves.toBeUndefined();
  });

  it('ends a stalled create without sending it twice', async () => {
    vi.useFakeTimers();
    const request = vi.fn(
      (_url: string, options: RequestInit) =>
        new Promise((_resolve, reject) => {
          options.signal!.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        }),
    );
    vi.stubGlobal('fetch', request);
    const failed = expect(createFile('/project', 'test')).rejects.toMatchObject({
      status: 0,
      message: i18n.t('errors.timeout'),
    });
    await vi.advanceTimersByTimeAsync(FILE_REQUEST_TIMEOUT_MS);
    await failed;
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('foldersDownTo', () => {
  it('opens the folder the entry was created in', () => {
    expect(foldersDownTo('src', 'src/new.ts')).toEqual(['src']);
  });

  it('opens every folder a nested name created on the way', () => {
    expect(foldersDownTo('src', 'src/a/b/new.ts')).toEqual(['src', 'src/a', 'src/a/b']);
  });

  it('opens nothing for an entry at the top of the workspace', () => {
    expect(foldersDownTo('', 'new.ts')).toEqual([]);
    expect(foldersDownTo('', 'a/new.ts')).toEqual(['a']);
  });
});
