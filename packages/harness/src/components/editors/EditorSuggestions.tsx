import { Button } from '@contenox/ui';
import type { Monaco } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { registerEditorSuggestions, type SuggestionPreference } from '../../lib/editorSuggestions';
import { SuggestionSetup } from './SuggestionSetup';

export function EditorSuggestions({
  instance,
  monaco,
  cwd,
}: {
  instance: editor.IStandaloneCodeEditor;
  monaco: Monaco;
  cwd: string;
}) {
  const { t } = useTranslation();
  const key = 'contenox.editor.suggestions.' + cwd;
  const read = useCallback((): SuggestionPreference | null => {
    try {
      const p = JSON.parse(localStorage.getItem(key) ?? 'null');
      return (p?.mode === 'automatic' || p?.mode === 'manual') && p.fingerprint && p.revision
        ? p
        : null;
    } catch {
      return null;
    }
  }, [key]);
  const [preference, setPreference] = useState(read);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const sync = () => {
      setPreference(read());
      setError('');
    };
    const storage = (e: StorageEvent) => {
      if (!e.key || e.key === key) sync();
    };
    window.addEventListener(key, sync);
    window.addEventListener('storage', storage);
    return () => {
      window.removeEventListener(key, sync);
      window.removeEventListener('storage', storage);
    };
  }, [key, read]);
  useEffect(() => {
    if (!preference || open || error) return;
    return registerEditorSuggestions(instance, monaco, cwd, preference, setError);
  }, [instance, monaco, cwd, preference, open, error]);
  const suggest = useCallback(() => {
    instance.focus();
    instance.trigger('contenox', 'editor.action.inlineSuggest.trigger', null);
  }, [instance]);
  useEffect(() => {
    if (!preference || open || error) return;
    const action = instance.addAction({
      id: 'contenox.suggest',
      label: t('suggestions.suggest'),
      keybindings: [monaco.KeyMod.Alt | monaco.KeyCode.Backslash],
      run: suggest,
    });
    return () => action.dispose();
  }, [instance, monaco, preference, open, error, t, suggest]);
  const save = (p: SuggestionPreference | null) => {
    if (p) localStorage.setItem(key, JSON.stringify(p));
    else localStorage.removeItem(key);
    window.dispatchEvent(new Event(key));
    setOpen(false);
  };
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 px-1 py-1 text-xs">
      <Button size="xs" variant="ghost" onClick={() => setOpen(true)}>
        {t('suggestions.title')}
      </Button>
      {preference && !error && (
        <Button size="xs" variant="ghost" onMouseDown={e => e.preventDefault()} onClick={suggest}>
          {t('suggestions.suggest')}
        </Button>
      )}
      {error && (
        <span role="alert" className="text-text-muted">
          {t('suggestions.paused')}
        </span>
      )}
      {open && (
        <SuggestionSetup
          cwd={cwd}
          preference={preference}
          error={error}
          onSave={save}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
