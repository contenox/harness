import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cwdRawFetch } from '../lib/projectRuntime';
import { createEditorStore, type FileVersion } from './useEditorBuffers';

vi.mock('../lib/projectRuntime', () => ({ cwdRawFetch: vi.fn() }));

const file = 'docs/Plan.md';
const version = (text: string): FileVersion => ({ text, etag: 'v1', isBinary: false });
const saved = () => Response.json({ etag: 'v2' });
function pending<T>() {
  let complete!: (result: T) => void;
  const promise = new Promise<T>(resolve => {
    complete = resolve;
  });
  return { promise, complete };
}

describe('workspace working copies', () => {
  beforeEach(() => {
    vi.mocked(cwdRawFetch).mockReset().mockResolvedValue(new Response());
  });
  async function setup() {
    const store = createEditorStore('/one', async () => version('original'));
    const detach = store.subscribe(() => {});
    store.actions.open(file);
    await Promise.resolve();
    return { store, detach, ...store.actions };
  }
  it('releases clean data when the last consumer detaches, retaining only dirty drafts', async () => {
    const { store, detach, edit, open, close } = await setup();
    const other = store.subscribe(() => {});
    open('clean');
    edit(file, 'unsaved');
    detach();
    await Promise.resolve();
    expect(store.snapshot().clean.text).toBe('original');
    other();
    await Promise.resolve();
    expect(Object.keys(store.snapshot())).toEqual([file]);
    open(file);
    expect(store.snapshot()[file].text).toBe('unsaved');
    close(file);
    expect(store.hasChanges()).toBe(false);
  });
  it('does not apply an obsolete read to a reopened file', async () => {
    const slow = pending<FileVersion>();
    const store = createEditorStore(
      '/one',
      vi.fn().mockReturnValueOnce(slow.promise).mockResolvedValue(version('fresh')),
    );
    store.actions.open(file);
    store.actions.close(file);
    store.actions.open(file);
    await Promise.resolve();
    store.actions.edit(file, 'revision');
    slow.complete(version('obsolete'));
    await slow.promise;
    expect(store.snapshot()[file]).toMatchObject({ base: 'fresh', text: 'revision' });
  });
  it('restarts pending reads on folder rename and retains changes across moves', async () => {
    const store = createEditorStore('/one', async path => version(path));
    store.actions.open(file);
    store.actions.moved('docs', 'notes');
    await Promise.resolve();
    expect(store.snapshot()['notes/Plan.md'].text).toBe('notes/Plan.md');
    store.actions.edit('notes/Plan.md', 'draft');
    store.actions.moved('notes', 'minutes');
    expect(store.snapshot()['minutes/Plan.md'].text).toBe('draft');
  });
  it('a delayed save cannot close a newer edit, even after navigation', async () => {
    const { store, detach, edit, save } = await setup();
    const slow = pending<Response>();
    edit(file, 'submitted');
    vi.mocked(cwdRawFetch).mockReturnValueOnce(slow.promise);
    const writing = save(file);
    edit(file, 'newer');
    detach();
    await Promise.resolve();
    expect(store.hasChanges()).toBe(true);
    slow.complete(saved());
    expect(await writing).toBe(false);
    expect(store.snapshot()[file]).toMatchObject({
      base: 'submitted',
      text: 'newer',
      saving: false,
      etag: 'v2',
    });
    expect(store.hasChanges()).toBe(true);
  });
  it('releases a finished save when its tab has unmounted', async () => {
    const { store, detach, edit, save } = await setup();
    edit(file, 'submitted');
    const slow = pending<Response>();
    vi.mocked(cwdRawFetch).mockReturnValueOnce(slow.promise);
    const writing = save(file);
    detach();
    await Promise.resolve();
    slow.complete(saved());
    expect(await writing).toBe(true);
    expect(store.snapshot()).toEqual({});
    expect(store.hasChanges()).toBe(false);
  });
});
