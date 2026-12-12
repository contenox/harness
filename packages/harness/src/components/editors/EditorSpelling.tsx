import { Button, Dialog } from '@contenox/ui';
import type { editor, languages } from 'monaco-editor';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { acquireSpellingWorker } from '../../lib/spelling/client';
import { MarkdownFences, type SpellingIssue } from '../../lib/spelling/text';
import {
  getWritingPreferences,
  updateWritingPreferences,
  useWritingPreferences,
} from '../../lib/writingPreferences';
import { SpellingControls } from './SpellingControls';
import { SpellingMenu, type CorrectionMenu } from './SpellingMenu';

export function EditorSpelling({
  instance,
  monaco,
  language,
  headerLines,
}: {
  instance: editor.IStandaloneCodeEditor;
  monaco: typeof import('monaco-editor');
  language: string;
  headerLines: number;
}) {
  const { t } = useTranslation();
  const prefs = useWritingPreferences();
  const [menu, setMenu] = useState<CorrectionMenu | null>(null);
  const closeMenu = useCallback(
    (focus: boolean) => {
      setMenu(null);
      if (focus) instance.focus();
    },
    [instance],
  );
  const [open, setOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<'ready' | 'loading' | 'failed'>('ready');
  const enabled =
    prefs.spelling && (prefs.allFiles || language === 'markdown' || language === 'plaintext');
  useEffect(() => {
    if (!enabled) return;
    const client = acquireSpellingWorker();
    const owner = 'contenox.spelling.' + instance.getId();
    let version = -1;
    let checkedFirst = 0;
    let checkedLast = 0;

    let sequence = 0;
    let findings: SpellingIssue[] = [];
    let timer: ReturnType<typeof setTimeout>;
    let marked: editor.ITextModel | null = null;
    const fences = new MarkdownFences();
    const clear = () => {
      if (marked && !marked.isDisposed()) monaco.editor.setModelMarkers(marked, owner, []);
      marked = null;
      version = -1;
      findings = [];
    };
    const check = async (seq: number) => {
      const model = instance.getModel();
      const ranges = instance.getVisibleRanges();
      if (!model || !ranges.length) return;
      const snapshot = model.getVersionId();
      const first = Math.max(1, ranges[0].startLineNumber - 15);
      const last = Math.min(model.getLineCount(), ranges[ranges.length - 1].endLineNumber + 15);
      if (
        model === marked &&
        snapshot === version &&
        first === checkedFirst &&
        last === checkedLast
      )
        return;
      const lines =
        language === 'markdown'
          ? fences.lines(first, last, n => model.getLineContent(n), headerLines)
          : Array.from({ length: last - first + 1 }, (_, i) => ({
              line: first + i,
              text: model.getLineContent(first + i),
            }));
      try {
        const reply = await client.request({
          kind: 'check',
          languages: prefs.languages,
          words: prefs.words,
          markdown: language === 'markdown',
          lines,
        });
        if (
          seq !== sequence ||
          reply.kind !== 'check' ||
          model !== instance.getModel() ||
          snapshot !== model.getVersionId()
        )
          return;
        marked = model;
        version = snapshot;
        checkedFirst = first;
        checkedLast = last;
        findings = reply.issues;

        monaco.editor.setModelMarkers(
          model,
          owner,
          findings.map(issue => ({
            startLineNumber: issue.line,
            endLineNumber: issue.line,
            startColumn: issue.start,
            endColumn: issue.end,
            severity: monaco.MarkerSeverity.Info,
            source: t('writing.spelling'),
            message: t('writing.typo', { word: issue.word }),
          })),
        );
        setStatus('ready');
      } catch {
        if (seq === sequence) {
          clear();
          setStatus('failed');
        }
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      const seq = ++sequence;
      timer = setTimeout(() => void check(seq), 250);
    };
    setStatus('loading');
    schedule();
    function saveWord(word: string) {
      updateWritingPreferences({ words: [...getWritingPreferences().words, word] });
      closeMenu(true);
    }
    function offer(issue: SpellingIssue, x: number, y: number) {
      const model = instance.getModel();
      if (!model || model !== marked || version !== model.getVersionId()) return;
      const snapshot = version;
      const range = {
        startLineNumber: issue.line,
        endLineNumber: issue.line,
        startColumn: issue.start,
        endColumn: issue.end,
      };
      const current = () =>
        instance.getModel() === model && !model.isDisposed() && model.getVersionId() === snapshot;
      const item: CorrectionMenu = {
        word: issue.word,
        x,
        y,
        replace(word) {
          if (current()) {
            instance.pushUndoStop();
            instance.executeEdits('spelling', [{ range, text: word }]);
            instance.pushUndoStop();
          }
          closeMenu(true);
        },
        save: () => saveWord(issue.word),
        editorMenu: () => {
          closeMenu(true);
          instance.trigger('spelling', 'editor.action.showContextMenu', {});
        },
      };
      setMenu(item);
      void client
        .request({ kind: 'suggest', word: issue.word, languages: prefs.languages })
        .then(reply => {
          if (reply.kind === 'suggest')
            setMenu(prev => (prev === item ? { ...item, suggestions: reply.suggestions } : prev));
        })
        .catch(() => setMenu(prev => (prev === item ? { ...item, failed: true } : prev)));
    }
    const add = monaco.editor.registerCommand(owner + '.add', (_, word: string) => saveWord(word));
    const corrections = monaco.editor.registerCommand(
      owner + '.offer',
      (_, issue: SpellingIssue) => {
        const rect = instance.getDomNode()?.getBoundingClientRect();
        const pos = instance.getScrolledVisiblePosition({
          lineNumber: issue.line,
          column: issue.start,
        });
        if (rect && pos) offer(issue, rect.left + pos.left, rect.top + pos.top + pos.height);
      },
    );
    const fixes = monaco.languages.registerCodeActionProvider(
      language,
      {
        provideCodeActions(model, range) {
          if (model !== marked || version !== model.getVersionId()) return;
          const issue = findings.find(
            i =>
              i.line === range.startLineNumber &&
              i.start <= range.startColumn &&
              i.end >= range.startColumn,
          );
          if (!issue) return;
          const title = t('writing.corrections');
          const addTitle = t('writing.add', { word: issue.word });
          const actions: languages.CodeAction[] = [
            {
              title,
              kind: 'quickfix',
              command: { id: owner + '.offer', title, arguments: [issue] },
            },
            {
              title: addTitle,
              kind: 'quickfix',
              command: { id: owner + '.add', title: addTitle, arguments: [issue.word] },
            },
          ];
          return { actions, dispose() {} };
        },
      },
      { providedCodeActionKinds: ['quickfix'] },
    );
    const node = instance.getDomNode();
    const contextMenu = (e: MouseEvent) => {
      if (
        e.shiftKey ||
        marked !== instance.getModel() ||
        !marked ||
        version !== marked.getVersionId()
      )
        return;
      const target = instance.getTargetAtClientPoint(e.clientX, e.clientY);
      if (!target?.position || target.type !== monaco.editor.MouseTargetType.CONTENT_TEXT) return;
      const { lineNumber, column } = target.position;
      const issue = findings.find(
        i => i.line === lineNumber && i.start <= column && i.end >= column,
      );
      if (!issue) return;
      const selection = instance.getSelection();
      if (
        selection &&
        !selection.isEmpty() &&
        selection.containsPosition(target.position) &&
        (selection.startLineNumber !== issue.line ||
          selection.endLineNumber !== issue.line ||
          selection.startColumn !== issue.start ||
          selection.endColumn !== issue.end)
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      instance.setPosition(target.position);
      offer(issue, e.clientX, e.clientY);
    };
    node?.addEventListener('contextmenu', contextMenu, true);
    const listeners = [
      instance.onDidChangeModelContent(e => {
        setMenu(null);
        for (const c of e.changes) fences.invalidate(c.range.startLineNumber);
        schedule();
      }),
      instance.onDidChangeModel(() => {
        setMenu(null);
        clear();
        fences.invalidate(1);
        schedule();
      }),
      instance.onDidScrollChange(e => {
        if (e.scrollTopChanged) schedule();
      }),
      instance.onDidLayoutChange(schedule),
    ];
    return () => {
      ++sequence;
      clearTimeout(timer);
      for (const l of listeners) l.dispose();
      fixes.dispose();
      add.dispose();
      clear();
      corrections.dispose();
      node?.removeEventListener('contextmenu', contextMenu, true);
      setMenu(null);
      client.release();
    };
  }, [
    enabled,
    instance,
    monaco,
    language,
    headerLines,
    prefs.languages,
    prefs.words,
    retry,
    t,
    closeMenu,
  ]);
  return (
    <>
      <Button
        size="xs"
        aria-label={t('writing.spelling')}
        variant="ghost"
        onClick={() => setOpen(true)}>
        {t('writing.spelling')}{' '}
        {prefs.spelling && (
          <span className="text-text-muted">{prefs.languages.join(' / ').toUpperCase()}</span>
        )}
      </Button>
      {menu && <SpellingMenu menu={menu} close={closeMenu} />}
      {enabled && status === 'loading' && (
        <span role="status" className="text-text-muted text-xs">
          {t('writing.loading')}
        </span>
      )}
      {enabled && status === 'failed' && (
        <span role="alert" className="text-xs">
          {t('writing.failed')}
        </span>
      )}
      {open && (
        <Dialog
          open
          title={t('writing.spelling')}
          closeLabel={t('common.close')}
          onClose={() => setOpen(false)}>
          <SpellingControls />
          {enabled && status === 'failed' && (
            <Button size="sm" onClick={() => setRetry(r => r + 1)}>
              {t('writing.retry')}
            </Button>
          )}
        </Dialog>
      )}
    </>
  );
}
