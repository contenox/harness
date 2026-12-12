import { Button, Checkbox, DiffView, IconButton, InlineNotice, Input, Span } from '@contenox/ui';
import { CaseSensitive, Regex, WholeWord } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UseWorkspaceFilesResult } from '../../../hooks/useWorkspaceFiles';
import { isDirty } from '../../../lib/editorBuffers';
import {
  applyReplace,
  findText,
  hunkLines,
  previewReplace,
  retryPreview,
  splitGlobs,
  type ReplaceApplied,
  type ReplacePreview,
  type SearchLocation,
  type SearchResults,
} from '../../../lib/workspaceReplace';
import { PaneNotice } from './PaneNotice';
import { SearchMatches } from './SearchMatches';

export interface SearchPaneProps {
  active: boolean;
  root: string | null;
  files: UseWorkspaceFilesResult;
  onOpenFile: (path: string, reveal?: SearchLocation) => void;
}

export function SearchPane({ active, root, files, onOpenFile }: SearchPaneProps) {
  const { t } = useTranslation();
  const field = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState(false);
  const [found, setFound] = useState<SearchResults | null>(null);
  useEffect(() => {
    if (active) field.current?.focus();
  }, [active]);
  const [pattern, setPattern] = useState('');
  const [replacement, setReplacement] = useState('');
  const [include, setInclude] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [regex, setRegex] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ReplacePreview | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<ReplaceApplied | null>(null);

  // Keep the result list and scroll position when revisiting a search, but
  // avoid inspecting buffers for each chat that has never used the pane.
  if (!active && !pattern && !replacing && !include) return null;

  const dirtyPaths = new Set(
    Object.values(files.editor.buffers)
      .filter(b => isDirty(b) || b.saving)
      .map(b => b.path),
  );

  function resetResults() {
    setPreview(null);
    setFound(null);
    setError(null);
    setResult(null);
    setChosen(new Set());
  }
  const runPreview = async () => {
    if (!root || pattern === '' || busy) return;
    setBusy(true);
    resetResults();
    const query = { pattern, regex, caseSensitive, wholeWord, include: splitGlobs(include) };
    try {
      if (!replacing) {
        const response = await findText(root, query);
        if (response.ok) setFound(response.value);
        else setError(response.message);
        return;
      }
      const response = await previewReplace(root, { ...query, replacement });
      if (!response.ok) {
        setError(response.message);
        return;
      }
      setPreview(response.value);
      // Removing text requires explicit selection of affected files.
      if (replacement)
        setChosen(
          new Set(response.value.files.map(f => f.path).filter(path => !dirtyPaths.has(path))),
        );
    } finally {
      setBusy(false);
    }
  };

  const allowed = preview?.files.filter(f => chosen.has(f.path) && !dirtyPaths.has(f.path)) ?? [];
  const chosenMatches = allowed.reduce((n, f) => n + f.matches, 0);
  const runApply = async () => {
    if (!root || !replacing || !preview?.id || !allowed.length || busy) return;
    if (
      !replacement &&
      !window.confirm(
        t('replace.confirm_remove', {
          summary: t('replace.summary', {
            matches: t('replace.matches', { count: chosenMatches }),
            count: allowed.length,
          }),
        }),
      )
    )
      return;
    setBusy(true);
    setError(null);
    const response = await applyReplace(
      root,
      preview.id,
      allowed.map(f => f.path),
    );
    setBusy(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setResult(response.value);
    const remaining = retryPreview(preview, response.value);
    setPreview(remaining);
    if (remaining) setChosen(new Set(remaining.files.map(f => f.path)));
  };

  const toggle = (path: string) =>
    setChosen(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  return (
    <>
      {!root ? (
        <PaneNotice>{t('panes.no_project')}</PaneNotice>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <form
            className="border-line flex shrink-0 flex-col gap-2 border-b p-3"
            onSubmit={e => {
              e.preventDefault();
              void runPreview();
            }}>
            <fieldset disabled={busy} className="flex min-w-0 flex-col gap-2">
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <Input
                    ref={field}
                    aria-label={t('replace.find')}
                    placeholder={t('replace.find')}
                    value={pattern}
                    onChange={e => {
                      setPattern(e.target.value);
                      resetResults();
                    }}
                    className="font-mono text-xs"
                  />
                </div>
                <IconButton
                  size="sm"
                  label={t('replace.case_sensitive')}
                  active={caseSensitive}
                  onClick={() => {
                    setCaseSensitive(v => !v);
                    resetResults();
                  }}>
                  <CaseSensitive className="size-4" />
                </IconButton>
                <IconButton
                  size="sm"
                  label={t('replace.whole_word')}
                  active={wholeWord}
                  onClick={() => {
                    setWholeWord(v => !v);
                    resetResults();
                  }}>
                  <WholeWord className="size-4" />
                </IconButton>
                <IconButton
                  size="sm"
                  label={t('replace.regex')}
                  active={regex}
                  onClick={() => {
                    setRegex(v => !v);
                    resetResults();
                  }}>
                  <Regex className="size-4" />
                </IconButton>
              </div>
              {replacing && (
                <Input
                  aria-label={t('replace.replace_with')}
                  placeholder={t('replace.replace_with')}
                  value={replacement}
                  onChange={e => {
                    setReplacement(e.target.value);
                    resetResults();
                  }}
                  className="font-mono text-xs"
                />
              )}
              <Input
                aria-label={t('replace.include')}
                placeholder={t('replace.include')}
                value={include}
                onChange={e => {
                  setInclude(e.target.value);
                  resetResults();
                }}
                className="font-mono text-xs"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={pattern === ''}
                  isLoading={busy && !preview}>
                  {replacing ? t('replace.preview') : t('replace.find')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-pressed={replacing}
                  onClick={() => {
                    setReplacing(v => !v);
                    resetResults();
                  }}>
                  {replacing ? t('replace.hide') : t('replace.show')}
                </Button>
                {replacing && preview && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={!allowed.length}
                    isLoading={busy}
                    onClick={() => void runApply()}>
                    {t(replacement ? 'replace.apply' : 'replace.remove', { count: chosenMatches })}
                  </Button>
                )}
              </div>
            </fieldset>
          </form>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {found && <SearchMatches results={found} onOpenFile={onOpenFile} />}
            {error && <InlineNotice variant="error">{error}</InlineNotice>}
            {result && (
              <InlineNotice
                variant={
                  result.failed.length > 0
                    ? 'error'
                    : result.conflicts.length > 0
                      ? 'warning'
                      : 'success'
                }
                title={t('replace.applied', { count: result.applied.length })}>
                {result.conflicts.length > 0 && (
                  <span className="block">
                    {t('replace.conflicts', {
                      files: result.conflicts.map(c => c.path).join(', '),
                    })}
                  </span>
                )}
                {result.failed.map(f => (
                  <span key={f.path} className="block">
                    {t('replace.failed', { path: f.path, message: f.message })}
                  </span>
                ))}
                {result.retry && <span className="block">{t('replace.retry_hint')}</span>}
              </InlineNotice>
            )}
            {preview && (
              <div className="flex flex-col gap-3">
                <Span variant="muted" className="text-xs">
                  {preview.files.length === 0
                    ? t('replace.no_matches')
                    : t('replace.summary', {
                        matches: t('replace.matches', { count: preview.totalMatches }),
                        count: preview.files.length,
                      })}
                  {preview.truncated ? ` ${t('replace.truncated')}` : ''}
                </Span>
                {preview.files.map(file => (
                  <div key={file.path} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        aria-label={t('replace.include_file', { path: file.path })}
                        disabled={busy || dirtyPaths.has(file.path)}
                        checked={chosen.has(file.path) && !dirtyPaths.has(file.path)}
                        onChange={() => toggle(file.path)}
                      />
                      <button
                        type="button"
                        className="text-text min-w-0 flex-1 truncate text-left font-mono text-xs hover:underline"
                        onClick={() => onOpenFile(file.path)}>
                        {file.path}
                      </button>
                      <Span variant="muted" className="shrink-0 text-[11px]">
                        {t('replace.matches', { count: file.matches })}
                      </Span>
                    </div>
                    {dirtyPaths.has(file.path) && (
                      <InlineNotice variant="warning">{t('replace.unsaved_file')}</InlineNotice>
                    )}
                    <DiffView filePath={file.path} lines={hunkLines(file)} />
                    {file.hunksTruncated && (
                      <Span variant="muted" className="text-[11px]">
                        {t('replace.more_hunks')}
                      </Span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
