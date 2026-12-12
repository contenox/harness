import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  loadFrecency,
  recordUsage,
  saveFrecency,
  type FrecencyStore,
} from '../../lib/palette/frecency';
import {
  computeResults,
  createPaletteSearcher,
  INITIAL_PALETTE_STATE,
  paletteReducer,
} from '../../lib/palette/paletteState';
import type { PaletteItem } from '../../lib/palette/types';
import { PaletteOverlay, type PaletteScope } from './PaletteOverlay';
import type { PaletteWorkspace } from './paletteWorkspace';
import { usePaletteFiles } from './usePaletteFiles';
import { usePaletteSources } from './usePaletteSources';

export function CommandPalette({
  workspace,
  request,
}: {
  workspace: PaletteWorkspace | null;
  request: number;
}) {
  const [scope, setScope] = useState<PaletteScope>('all');
  const [pinned, setPinned] = useState<string | null>(null);
  const lastRequest = useRef(request);
  const [state, dispatch] = useReducer(paletteReducer, INITIAL_PALETTE_STATE);
  const [frecency, setFrecency] = useState<FrecencyStore>(() => loadFrecency());

  const returnFocus = useRef<HTMLElement | null>(null);
  const close = useCallback(() => {
    dispatch({ type: 'close' });
    if (returnFocus.current?.isConnected) returnFocus.current.focus({ preventScroll: true });
    returnFocus.current = null;
  }, []);

  const show = useCallback((mode: PaletteScope) => {
    returnFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setScope(mode);
    setPinned(null);
    dispatch({ type: 'open' });
  }, []);
  useEffect(() => {
    if (lastRequest.current === request) return;
    lastRequest.current = request;
    show('all');
  }, [request, show]);
  const sources = usePaletteSources(state.open);
  const commandsOnly = scope === 'commands' || (scope === 'all' && state.query.startsWith('>'));
  const term = commandsOnly ? state.query.replace(/^>\s*/, '') : state.query;
  const { files, commands, find } = usePaletteFiles(
    workspace,
    term,
    state.open && !commandsOnly && (scope === 'files' || !!term.trim()),
  );
  const items = useMemo(() => {
    if (scope === 'files') return files;
    const base = [...sources, ...commands];
    return commandsOnly ? base.filter(i => i.type === 'action') : [...base, ...files];
  }, [sources, scope, commandsOnly, files, commands]);
  const searcher = useMemo(() => createPaletteSearcher(items), [items]);
  const results = useMemo(
    () => computeResults(searcher, items, term, frecency, Date.now()),
    [searcher, items, term, frecency],
  );

  const selected = pinned === null ? state.selected : results.findIndex(r => r.item.id === pinned);
  function highlight(index: number) {
    const row = results[index];
    if (row) setPinned(row.item.id);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        !e.repeat &&
        ((!e.shiftKey && e.key.toLowerCase() === 'k') ||
          (window.contenoxDesktop && e.key.toLowerCase() === 'p' && (e.shiftKey || workspace))) &&
        !e.isComposing
      ) {
        if (
          !state.open &&
          e.target instanceof Element &&
          e.target.closest('.xterm, [role="dialog"], dialog')
        )
          return;
        // Keep Monaco's editing chords and native command list in source editors.
        if (
          (e.key.toLowerCase() === 'k' || e.shiftKey) &&
          e.target instanceof Element &&
          e.target.closest('.monaco-editor') &&
          !e.target.closest('[data-writing-editor]')
        )
          return;
        e.preventDefault();
        e.stopPropagation();
        if (state.open) close();
        else show(e.key.toLowerCase() === 'k' ? 'all' : e.shiftKey ? 'commands' : 'files');
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [state.open, close, show, workspace]);

  useEffect(() => {
    if (!state.open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [state.open]);

  const execute = useCallback(
    (item: PaletteItem) => {
      // File paths stay out of persisted command history.
      if (item.type !== 'file') {
        const next = recordUsage(frecency, item.id, Date.now());
        setFrecency(next);
        saveFrecency(next);
      }
      dispatch({ type: 'close' });
      item.action();
    },
    [frecency],
  );

  const onEnter = useCallback(() => {
    const item = results[selected]?.item;
    if (item) execute(item);
  }, [results, selected, execute]);

  if (!state.open) return null;

  return createPortal(
    <PaletteOverlay
      query={state.query}
      results={results}
      selected={selected}
      scope={scope}
      hasWorkspace={!!workspace}
      onScopeChange={next => {
        setPinned(null);
        setScope(next);
        dispatch({ type: 'setQuery', query: term });
      }}
      find={find}
      onQueryChange={query => {
        setPinned(null);
        dispatch({ type: 'setQuery', query });
      }}
      onArrow={delta =>
        highlight(selected < 0 ? 0 : (selected + delta + results.length) % results.length)
      }
      onEnter={onEnter}
      onEscape={close}
      onHover={highlight}
      onExecute={execute}
      onClose={close}
    />,
    document.body,
  );
}
