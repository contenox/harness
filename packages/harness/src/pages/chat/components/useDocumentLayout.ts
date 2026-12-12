import type { DocumentView } from '@contenox/ui';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { documentCapabilities } from '../lib/documentCapabilities';
import type { PaneAction, PaneState } from '../lib/panes';

export type DocumentLayout = ReturnType<typeof useDocumentLayout>;

export function useDocumentLayout(
  state: PaneState,
  dispatch: (action: PaneAction) => void,
  editorFirst: boolean,
  wide: boolean,
) {
  const { activeFile } = state;
  const capabilities = documentCapabilities(activeFile);
  const outlineKind = editorFirst ? capabilities.outline : undefined;
  const preview = editorFirst ? capabilities.preview : undefined;
  const region = useRef<HTMLDivElement>(null);
  const [outlineHost, setOutlineHost] = useState<HTMLDivElement | null>(null);
  const [room, setRoom] = useState(false);
  const [preferredOutline, setPreferredOutline] = useState<boolean | undefined>(() => {
    try {
      const saved = localStorage.getItem('contenox.layout.outline.visible');
      return saved === null ? undefined : saved === 'true';
    } catch {
      return undefined;
    }
  });
  useLayoutEffect(() => {
    const node = region.current;
    if (!node || !wide || !editorFirst || typeof ResizeObserver === 'undefined') return;
    // Keep 400px each for source and rendered text before adding the
    // 240px dock. Structured data with no split needs just one column.
    const measure = () => setRoom(node.clientWidth >= (preview ? 1042 : 900));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [wide, editorFirst, preview]);
  const compact = !wide || !room;
  const outlineOpen =
    !!outlineKind && (compact ? state.navigation === 'outline' : (preferredOutline ?? true));
  const toggleOutline = useCallback(() => {
    if (compact) dispatch({ type: 'navigate', panel: outlineOpen ? undefined : 'outline' });
    else {
      if (state.maximized) dispatch({ type: 'maximize' });
      const open = state.maximized ? true : !outlineOpen;
      setPreferredOutline(open);
      try {
        localStorage.setItem('contenox.layout.outline.visible', String(open));
      } catch {
        /* session only */
      }
    }
  }, [dispatch, outlineOpen, compact, state.maximized]);
  const surface = useRef<HTMLDivElement>(null);
  const [canSplit, setCanSplit] = useState(false);
  const [preferred, setPreferred] = useState<
    Partial<Record<NonNullable<typeof preview>, DocumentView>>
  >({});
  const preferredView = preview ? (preferred[preview] ?? 'split') : undefined;
  const setView = useCallback(
    (value: DocumentView) => {
      if (preview) setPreferred(previous => ({ ...previous, [preview]: value }));
    },
    [preview],
  );
  const view = !preview
    ? undefined
    : preferredView === 'split' && !canSplit
      ? 'edit'
      : preferredView;
  const togglePreview = useCallback(() => {
    setView(view === 'edit' ? (canSplit ? 'split' : 'preview') : 'edit');
  }, [canSplit, view, setView]);

  useLayoutEffect(() => {
    const node = surface.current;
    if (!node || !preview) return;
    // Match the two 320px minimum columns and 1px divider in DocumentSurface.
    const measure = () => setCanSplit(node.clientWidth >= 641);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [preview, activeFile, outlineOpen, wide]);

  return {
    surface,
    reveal: state.pane === 'files' && state.reveal?.path === activeFile ? state.reveal : undefined,
    onRevealed: () => dispatch({ type: 'revealed' }),
    editorFirst,
    region,
    outlineHost,
    setOutlineHost,
    compact,
    canSplit,
    view,
    setView,
    capabilities,
    outlineKind,
    outlineOpen,
    toggleOutline,
    togglePreview,
  };
}
