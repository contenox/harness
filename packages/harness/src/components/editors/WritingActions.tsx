import { Button } from '@contenox/ui';
import type { Monaco } from '@monaco-editor/react';
import { useQuery } from '@tanstack/react-query';
import { diffWordsWithSpace } from 'diff';
import type { editor, IRange } from 'monaco-editor';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/fetch';
import { cwdApiFetch } from '../../lib/projectRuntime';
import './writingReview.css';

const endpoint = '/api/editor/rewrite';
const actions = ['grammar', 'phrasing'] as const;
type Action = (typeof actions)[number];
const actionKey = { grammar: 'writing.grammar', phrasing: 'writing.phrasing' } as const;
type Route = { name: string; local: boolean; model: string; revision: string };
type Draft = {
  action: Action;
  model: editor.ITextModel;
  version: number;
  range: IRange;
  original: string;
  destination: string;
  controller: AbortController;
};
type Review = { draft: Draft; replacement?: string; error?: string };

// A view zone sits between document lines without changing the model or undo history.
function ReviewZone({
  instance,
  line,
  children,
}: {
  instance: editor.IStandaloneCodeEditor;
  line: number;
  children: ReactNode;
}) {
  const [host] = useState(() => document.createElement('div'));
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Monaco hides view-zone DOM from assistive technology. Reserve space
    // there, and host the interactive review in an accessible overlay widget.
    const widget: editor.IOverlayWidget = {
      getId: () => 'contenox.writing.review',
      getDomNode: () => host,
      getPosition: () => null,
    };
    const layout = () => {
      const info = instance.getLayoutInfo();
      host.style.left = info.contentLeft + 'px';
      host.style.width = info.contentWidth + 'px';
    };
    layout();
    host.style.zIndex = '10';
    instance.addOverlayWidget(widget);
    const resized = instance.onDidLayoutChange(layout);
    const zone: editor.IViewZone = {
      afterLineNumber: line,
      heightInPx: 64,
      domNode: document.createElement('div'),
      onDomNodeTop: top => {
        host.style.top = top + 'px';
      },
    };
    let id = '';
    instance.changeViewZones(accessor => {
      id = accessor.addZone(zone);
    });
    const resize = () => {
      const height = body.current?.offsetHeight;
      if (height && height !== zone.heightInPx) {
        zone.heightInPx = height;
        instance.changeViewZones(accessor => accessor.layoutZone(id));
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    if (body.current) observer.observe(body.current);
    instance.revealLineInCenter(line);
    body.current?.querySelector('section')?.focus({ preventScroll: true });
    return () => {
      observer.disconnect();
      resized.dispose();
      instance.removeOverlayWidget(widget);
      instance.changeViewZones(accessor => accessor.removeZone(id));
    };
  }, [instance, line, host]);
  return createPortal(
    <div ref={body} className="text-text max-w-2xl py-2 pr-3 font-sans text-sm">
      {children}
    </div>,
    host,
  );
}

function Changes({ before, after }: { before: string; after: string }) {
  const parts = useMemo(
    () =>
      diffWordsWithSpace(before, after, { timeout: 60 }) ?? [
        { value: before, removed: true, added: false },
        { value: after, added: true, removed: false },
      ],
    [before, after],
  );
  return (
    <div className="my-2 max-h-40 overflow-auto font-serif text-base leading-relaxed break-words whitespace-pre-wrap">
      {parts.map((p, i) =>
        p.removed ? (
          <del className="bg-error/15 decoration-error mx-px rounded-sm px-0.5" key={i}>
            {p.value}
          </del>
        ) : p.added ? (
          <ins className="bg-success/20 decoration-success mx-px rounded-sm px-0.5" key={i}>
            {p.value}
          </ins>
        ) : (
          p.value
        ),
      )}
    </div>
  );
}

export function WritingActions({
  instance,
  monaco,
  cwd,
}: {
  instance: editor.IStandaloneCodeEditor;
  monaco: Monaco;
  cwd?: string | null;
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(() => instance.getSelection()?.isEmpty() === false);
  const [review, setReview] = useState<Review | null>(null);
  const active = useRef<Draft | null>(null);
  const clear = useCallback(() => {
    active.current?.controller.abort();
    active.current = null;
    setReview(null);
  }, []);
  useEffect(() => {
    const selection = instance.onDidChangeCursorSelection(e => setSelected(!e.selection.isEmpty()));
    const edited = instance.onDidChangeModelContent(() => {
      if (active.current) clear();
    });
    const switched = instance.onDidChangeModel(clear);
    return () => {
      selection.dispose();
      edited.dispose();
      switched.dispose();
      active.current?.controller.abort();
      active.current = null;
    };
  }, [instance, clear]);

  const route = useQuery({
    queryKey: ['writing-route', cwd ?? ''],
    queryFn: ({ signal }) => cwdApiFetch<Route | null>(cwd, endpoint, { signal }),
    retry: false,
    staleTime: 30_000,
  });
  const destination = route.data
    ? t(route.data.local ? 'writing.onDevice' : 'writing.via', route.data)
    : '';
  const refetch = route.refetch;
  const start = useCallback(
    async (action: Action) => {
      const model = instance.getModel();
      const range = instance.getSelection();
      if (
        !model ||
        !range ||
        range.isEmpty() ||
        !route.data ||
        instance.getOption(monaco.editor.EditorOption.readOnly)
      )
        return;
      clear();
      const tooLong = model.getValueLengthInRange(range) > 12000;
      const original = tooLong ? '' : model.getValueInRange(range);
      const draft: Draft = {
        action,
        model,
        range,
        original,
        destination,
        version: model.getVersionId(),
        controller: new AbortController(),
      };
      active.current = draft;
      if (tooLong || Array.from(original).length > 6000) {
        setReview({ draft, error: t('writing.selectionLimit') });
        return;
      }
      if (!original.trim()) {
        clear();
        return;
      }
      setReview({ draft });
      try {
        const result = await cwdApiFetch<{ replacement: string }>(cwd, endpoint, {
          method: 'POST',
          signal: draft.controller.signal,
          body: JSON.stringify({ action, text: original, revision: route.data.revision }),
        });
        if (
          active.current === draft &&
          instance.getModel() === model &&
          model.getVersionId() === draft.version
        ) {
          setReview({ draft, replacement: result.replacement });
        }
      } catch (error) {
        if (active.current !== draft) return;
        if (error instanceof ApiError && error.status === 409) void refetch();
        setReview({ draft, error: error instanceof Error ? error.message : String(error) });
      }
    },
    [instance, monaco, route.data, destination, clear, cwd, refetch, t],
  );

  useEffect(() => {
    if (!route.data || route.isError) return;
    const registered = actions.map((action, index) =>
      instance.addAction({
        id: 'contenox.writing.' + action,
        label: t(actionKey[action]) + ' · ' + destination,
        precondition: 'editorHasSelection && !editorReadonly',
        contextMenuGroupId: '1_modification',
        contextMenuOrder: 3 + index,
        run: () => start(action),
      }),
    );
    return () => registered.forEach(action => action.dispose());
  }, [instance, route.data, route.isError, destination, start, t]);

  const dismiss = () => {
    clear();
    instance.focus();
  };
  const apply = () => {
    if (!review?.replacement) return;
    const { draft, replacement } = review;
    if (
      active.current === draft &&
      instance.getModel() === draft.model &&
      !instance.getOption(monaco.editor.EditorOption.readOnly) &&
      draft.model.getVersionId() === draft.version &&
      draft.model.getValueInRange(draft.range) === draft.original
    ) {
      instance.pushUndoStop();
      instance.executeEdits('contenox.writing', [
        { range: draft.range, text: replacement, forceMoveMarkers: true },
      ]);
      instance.pushUndoStop();
    }
    dismiss();
  };
  if (!selected && !review) return null;
  return (
    <>
      {selected && !review && (
        <div className="flex flex-wrap items-center gap-1 px-1 text-xs">
          {route.data && !route.isError ? (
            <>
              <span className="text-text-muted">{destination}</span>
              {actions.map(action => (
                <Button
                  key={action}
                  size="xs"
                  variant="ghost"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => void start(action)}>
                  {t(actionKey[action])}
                </Button>
              ))}
            </>
          ) : route.isLoading ? (
            <span>{t('writing.checkingModel')}</span>
          ) : (
            <>
              {route.error && <span role="alert">{route.error.message}</span>}
              <a className="text-link underline" href="#/backends?tab=providers">
                {t('writing.chooseChat')}
              </a>
              <Button size="xs" variant="ghost" onClick={() => void refetch()}>
                {t('writing.retry')}
              </Button>
            </>
          )}
        </div>
      )}
      {review && (
        <ReviewZone instance={instance} line={review.draft.range.endLineNumber}>
          <section
            className="contenox-review border-line-strong border-l-2 py-1 pl-3"
            tabIndex={-1}
            role="region"
            aria-label={t(actionKey[review.draft.action])}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                dismiss();
              }
            }}>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <strong>{t(actionKey[review.draft.action])}</strong>
              <span className="text-text-muted text-xs">{review.draft.destination}</span>
            </div>
            {review.error ? (
              <p role="alert">{review.error}</p>
            ) : review.replacement === undefined ? (
              <p role="status">{t('writing.reviewing')}</p>
            ) : review.replacement === review.draft.original ? (
              <p role="status">{t('writing.noEdit')}</p>
            ) : (
              <Changes before={review.draft.original} after={review.replacement} />
            )}
            <div className="mt-1 flex gap-2">
              {review.replacement && review.replacement !== review.draft.original && (
                <Button size="xs" onClick={apply}>
                  {t('writing.applyEdit')}
                </Button>
              )}
              <Button size="xs" variant="ghost" onClick={dismiss}>
                {t('writing.dismissEdit')}
              </Button>
            </div>
          </section>
        </ReviewZone>
      )}
    </>
  );
}
