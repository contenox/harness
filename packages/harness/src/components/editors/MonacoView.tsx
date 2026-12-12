import '@contenox/ui/monaco';
import type { Monaco } from '@monaco-editor/react';
import { Editor, type OnMount } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { frontMatter } from '../../lib/markdownDocument';
import { languageForPath } from '../../lib/missionChanges';
import { defineBeamMonacoThemes, useMonacoAppTheme } from '../../lib/monacoAppTheme';
import { SelectionQuote } from '../../lib/selectionQuote';
import { EditorSpelling } from './EditorSpelling';
import { EditorSuggestions } from './EditorSuggestions';
import { WritingActions } from './WritingActions';
import { MONACO_READONLY_OPTIONS, proseOptions } from './monacoOptions';

export interface MonacoViewProps {
  value: string;
  cwd?: string | null;
  language?: string;
  path?: string;
  className?: string;
  options?: editor.IStandaloneEditorConstructionOptions;
  /** When set, the editor is writable and reports every change. */
  onChange?: (value: string) => void;
  onSave?: () => void;
  scrollResetKey?: number;
  writing?: boolean;
  footer?: ReactNode;
  onReady?: (instance: editor.IStandaloneCodeEditor) => void;
}

export default function MonacoView({
  value,
  language,
  path,
  className,
  options,
  onChange,
  onSave,
  scrollResetKey,
  writing = false,
  footer,
  onReady,
  cwd,
}: MonacoViewProps) {
  const theme = useMonacoAppTheme();
  const { t } = useTranslation();
  const quote = useContext(SelectionQuote);
  const quoteRef = useRef({ path, quote, label: t('preview.ask') });
  quoteRef.current = { path, quote, label: t('preview.ask') };
  // The model omits the UTF-8 BOM from getValue(), so keep it outside Monaco.
  const bom = value.startsWith('\uFEFF') ? '\uFEFF' : '';
  const source = value.slice(bom.length);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const reportEdit = useCallback(
    (next: string | undefined) => {
      // Monaco edits its model outside React. Commit each edit before a queued
      // controlled-value update can replace newer text and move the caret.
      flushSync(() => changeRef.current?.(bom + (next ?? '')));
    },
    [bom],
  );
  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  const instanceRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const [mounted, setMounted] = useState<{
    instance: editor.IStandaloneCodeEditor;
    monaco: Monaco;
  } | null>(null);
  const handleMount = useCallback<OnMount>((instance, monaco) => {
    setMounted({ instance, monaco });
    instanceRef.current = instance;
    if (quoteRef.current.quote && quoteRef.current.path)
      instance.addAction({
        id: 'contenox.askSelection',
        label: quoteRef.current.label,
        precondition: 'editorHasSelection',
        contextMenuGroupId: '9_cutcopypaste',
        contextMenuOrder: 1.5,
        run: editor => {
          const selection = editor.getSelection();
          const model = editor.getModel();
          const { path, quote } = quoteRef.current;
          if (selection && model && path && !selection.isEmpty())
            quote?.(
              path,
              selection.startLineNumber,
              selection.endLineNumber,
              model.getValueInRange(selection),
            );
        },
      });
    instance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => saveRef.current?.());
  }, []);
  useEffect(() => {
    if (scrollResetKey) instanceRef.current?.setScrollLeft(0);
  }, [scrollResetKey]);
  const resolvedLanguage = language ?? (path ? languageForPath(path) : undefined);
  const headerLines = resolvedLanguage === 'markdown' ? (frontMatter(source)?.lastLine ?? 0) : 0;
  useEffect(() => {
    if (mounted) onReady?.(mounted.instance);
  }, [mounted, onReady]);
  useEffect(() => {
    if (!mounted || !headerLines) return;
    const { instance, monaco } = mounted;
    const decorations = instance.createDecorationsCollection([
      {
        range: new monaco.Range(1, 1, headerLines, 1),
        options: {
          isWholeLine: true,
          className: 'markdown-properties',
          inlineClassName: 'markdown-key-value',
        },
      },
    ]);
    return () => decorations.clear();
  }, [mounted, headerLines]);
  const prose =
    resolvedLanguage === 'markdown' || (resolvedLanguage ?? 'plaintext') === 'plaintext';
  return (
    <div
      data-writing-editor={onChange && prose ? true : undefined}
      data-writing-surface={writing || undefined}
      className={'flex flex-col ' + (className ?? 'min-h-0 flex-1 overflow-hidden')}>
      {mounted && onChange && options?.readOnly === false && (
        <div
          className={
            'flex shrink-0 flex-wrap items-center gap-1 ' +
            (footer ? 'border-line bg-app order-last border-t px-2' : '')
          }>
          <EditorSuggestions key={cwd ?? ''} cwd={cwd ?? ''} {...mounted} />
          <EditorSpelling
            language={resolvedLanguage ?? 'plaintext'}
            headerLines={headerLines}
            {...mounted}
          />
          <WritingActions key={'writing:' + (cwd ?? '')} cwd={cwd} {...mounted} />
          {footer}
        </div>
      )}
      <div className={writing ? 'writing-page' : 'min-h-0 flex-1'}>
        <Editor
          height="100%"
          value={source}
          language={resolvedLanguage}
          theme={theme}
          beforeMount={defineBeamMonacoThemes}
          onMount={handleMount}
          onChange={onChange ? reportEdit : undefined}
          options={{
            ...MONACO_READONLY_OPTIONS,
            ...(onChange && prose ? proseOptions(writing) : {}),
            ...options,
          }}
        />
      </div>
    </div>
  );
}
