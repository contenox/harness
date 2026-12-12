import type { Monaco } from '@monaco-editor/react';
import type { CancellationToken, editor, languages, Position } from 'monaco-editor';
import { frontMatter } from './markdownDocument';
import { cwdApiFetch } from './projectRuntime';

export interface Destination {
  revision: string;
  fingerprint: string;
  model: string;
  provider: string;
}
export interface EditorSetup extends Destination {
  choices: { provider: string; label: string; model: string; mode: string }[];
}
export interface SuggestionPreference extends Destination {
  mode: 'manual' | 'automatic';
}
export const endpoint = '/api/editor/autocomplete';

export function requestInsertion(
  cwd: string,
  route: Destination,
  prefix: string,
  suffix: string,
  language: string,
  signal?: AbortSignal,
  editorID?: string,
) {
  return cwdApiFetch<{ text: string }>(cwd, endpoint, {
    method: 'POST',
    signal,
    body: JSON.stringify({
      prefix,
      suffix,
      language,
      editorID,
      revision: route.revision,
      fingerprint: route.fingerprint,
    }),
  });
}

export function registerEditorSuggestions(
  instance: editor.IStandaloneCodeEditor,
  monaco: Monaco,
  cwd: string,
  preference: SuggestionPreference,
  onError: (message: string) => void,
) {
  const editorID = crypto.randomUUID();
  let pending: AbortController | undefined;
  const provider = monaco.languages.registerInlineCompletionsProvider('*', {
    debounceDelayMs: 550,
    async provideInlineCompletions(
      model: editor.ITextModel,
      pos: Position,
      context: languages.InlineCompletionContext,
      token: CancellationToken,
    ) {
      if (
        model !== instance.getModel() ||
        !instance.hasTextFocus() ||
        instance.getOption(monaco.editor.EditorOption.readOnly) ||
        token.isCancellationRequested
      )
        return;
      if (
        preference.mode === 'manual' &&
        context.triggerKind !== monaco.languages.InlineCompletionTriggerKind.Explicit
      )
        return;
      if (!instance.getSelection()?.isEmpty()) return;
      const version = model.getVersionId();
      const offset = model.getOffsetAt(pos);
      const language = model.getLanguageId();
      const header = language === 'markdown' ? frontMatter(model.getValue()) : undefined;
      // Keep suggestions inside the current language, including around the closing delimiter.
      const inHeader = header && pos.lineNumber <= header.lastLine;
      const start = inHeader ? 0 : (header?.bodyOffset ?? 0);
      const end = inHeader ? header.bodyOffset : model.getValueLength();
      const slice = (from: number, to: number) =>
        model.getValueInRange(
          monaco.Range.fromPositions(model.getPositionAt(from), model.getPositionAt(to)),
        );
      // Clip at UTF-16 boundaries without passing an unpaired surrogate to JSON.
      const prefix = slice(Math.max(start, offset - 3000), offset).replace(/^[\uDC00-\uDFFF]/u, '');
      const suffix = slice(offset, Math.min(end, offset + 800)).replace(/[\uD800-\uDBFF]$/u, '');
      if (!(prefix.trim() || suffix.trim())) return;
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      const cancel = token.onCancellationRequested(() => controller.abort());
      try {
        const { text } = await requestInsertion(
          cwd,
          preference,
          prefix,
          suffix,
          inHeader ? header.format.toLowerCase() : language,
          controller.signal,
          editorID,
        );
        if (
          !text ||
          controller.signal.aborted ||
          model !== instance.getModel() ||
          model.isDisposed() ||
          model.getVersionId() !== version ||
          !instance.getPosition()?.equals(pos)
        )
          return;
        return { items: [{ insertText: text, range: monaco.Range.fromPositions(pos, pos) }] };
      } catch (error) {
        if (!controller.signal.aborted)
          onError(error instanceof Error ? error.message : String(error));
      } finally {
        cancel.dispose();
        if (pending === controller) pending = undefined;
      }
    },
    disposeInlineCompletions() {},
  });
  return () => {
    provider.dispose();
    pending?.abort();
    if (instance.getModel()) instance.trigger('contenox', 'editor.action.inlineSuggest.hide', null);
  };
}
