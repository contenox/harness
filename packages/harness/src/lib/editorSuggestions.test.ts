import type { Monaco } from '@monaco-editor/react';
import type { CancellationToken, editor, languages, Position } from 'monaco-editor';
import { describe, expect, it, vi } from 'vitest';
import { registerEditorSuggestions } from './editorSuggestions';
import { cwdApiFetch } from './projectRuntime';

vi.mock('./projectRuntime', () => ({ cwdApiFetch: vi.fn() }));

function fixture(mode: 'automatic' | 'manual') {
  let provider!: languages.InlineCompletionsProvider;
  let version = 1;
  const text = 'a'.repeat(204) + '🚀' + 'b'.repeat(2999) + 'c'.repeat(799) + '🚀end';
  const cursor = 3205;
  const position = { equals: () => true } as unknown as Position;
  const model = {
    getOffsetAt: () => cursor,
    getPositionAt: (i: number) => i,
    getValueInRange: ([start, end]: [number, number]) => text.slice(start, end),
    getValueLength: () => text.length,
    getVersionId: () => version,
    isDisposed: () => false,
    getLanguageId: () => 'plaintext',
  };
  const instance = {
    getModel: () => model,
    getOption: () => false,
    hasTextFocus: () => true,
    getSelection: () => ({ isEmpty: () => true }),
    getPosition: () => position,
    trigger: vi.fn(),
  };
  const monaco = {
    languages: {
      InlineCompletionTriggerKind: { Explicit: 1 },
      registerInlineCompletionsProvider: (_: string, p: languages.InlineCompletionsProvider) => {
        provider = p;
        return { dispose: vi.fn() };
      },
    },
    editor: { EditorOption: { readOnly: 1 } },
    Range: { fromPositions: (a: unknown, b: unknown) => [a, b] },
  };
  const onError = vi.fn();
  const dispose = registerEditorSuggestions(
    instance as unknown as editor.IStandaloneCodeEditor,
    monaco as unknown as Monaco,
    '/writing',
    { mode, revision: 'r', fingerprint: 'f', model: 'test', provider: 'connection:test' },
    onError,
  );
  const suggest = (triggerKind: number, target: unknown = model) =>
    provider.provideInlineCompletions(
      target as editor.ITextModel,
      position,
      { triggerKind } as languages.InlineCompletionContext,
      { onCancellationRequested: () => ({ dispose: vi.fn() }) } as unknown as CancellationToken,
    );
  return {
    dispose,
    suggest,
    onError,
    edit: () => {
      version++;
    },
  };
}

describe('inline document suggestions', () => {
  it('keeps manual requests and unrelated models out of the provider, and clips on Unicode boundaries', async () => {
    vi.mocked(cwdApiFetch).mockReset().mockResolvedValue({ text: 'continued' });
    const f = fixture('manual');
    await f.suggest(0);
    await f.suggest(1, {});
    expect(cwdApiFetch).not.toHaveBeenCalled();
    const result = await f.suggest(1);
    const [cwd, , opts] = vi.mocked(cwdApiFetch).mock.calls[0];
    expect(cwd).toBe('/writing');
    expect(JSON.parse(opts!.body as string)).toMatchObject({
      prefix: 'b'.repeat(2999),
      suffix: 'c'.repeat(799),
      revision: 'r',
      fingerprint: 'f',
    });
    expect(result?.items[0].insertText).toBe('continued');
    f.dispose();
  });
  it('drops late results after typing and cancels in-flight work when the editor closes', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(cwdApiFetch)
      .mockReset()
      .mockImplementation(
        () =>
          new Promise(resolve => {
            finish = resolve;
          }),
      );
    const f = fixture('automatic');
    const first = f.suggest(0);
    f.edit();
    finish({ text: 'stale' });
    expect(await first).toBeUndefined();
    const second = f.suggest(0);
    f.dispose();
    expect(vi.mocked(cwdApiFetch).mock.calls[1][2]?.signal?.aborted).toBe(true);
    finish({ text: 'closed' });
    expect(await second).toBeUndefined();
    expect(f.onError).not.toHaveBeenCalled();
  });
});
