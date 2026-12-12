import { Search } from 'lucide-react';
import { Fragment, useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkspaceFindState } from '../../hooks/useWorkspaceFind';
import type { TranslationKey } from '../../i18n';
import type { RankedItem } from '../../lib/palette/paletteState';
import type { PaletteItem, PaletteItemType } from '../../lib/palette/types';
import { cn } from '../../lib/utils';

const TYPE_LABEL_KEY: Record<PaletteItemType, TranslationKey> = {
  file: 'palette.type_file',
  action: 'palette.type_action',
  mission: 'palette.type_mission',
  agent: 'palette.type_agent',
  session: 'palette.type_session',
  fleet: 'palette.type_fleet',
  workspace: 'palette.type_workspace',
  inbox: 'palette.type_inbox',
};

export type PaletteScope = 'all' | 'files' | 'commands';

export interface PaletteOverlayProps {
  scope?: PaletteScope;
  hasWorkspace?: boolean;
  onScopeChange?: (scope: PaletteScope) => void;
  find?: WorkspaceFindState;
  query: string;
  results: RankedItem[];
  selected: number;
  onQueryChange: (query: string) => void;
  onArrow: (delta: number) => void;
  onEnter: () => void;
  onEscape: () => void;
  onHover: (index: number) => void;
  onExecute: (item: PaletteItem) => void;
  onClose: () => void;
}

export function PaletteOverlay(props: PaletteOverlayProps) {
  const {
    scope = 'all',
    hasWorkspace,
    onScopeChange,
    find,
    query,
    results,
    selected,
    onQueryChange,
    onArrow,
    onEnter,
    onEscape,
    onHover,
    onExecute,
    onClose,
  } = props;
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`#palette-opt-${selected}`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && e.repeat) {
      e.preventDefault();
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        onArrow(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        onArrow(-1);
        break;
      case 'Enter':
        e.preventDefault();
        onEnter();
        break;
      case 'Escape':
        e.preventDefault();
        onEscape();
        break;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-center bg-black/10 sm:items-start sm:pt-[10vh]"
      role="presentation"
      onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('palette.aria_label')}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => {
          if (e.key === 'Escape' && !e.nativeEvent.isComposing && !e.defaultPrevented) onEscape();
          if (e.key !== 'Tab') return;
          const controls = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>('input,button'),
          );
          const first = controls[0],
            last = controls[controls.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }}
        className={cn(
          'border-surface-300 dark:border-dark-surface-700 bg-surface-50 dark:bg-dark-surface-100 flex h-full w-full flex-col overflow-hidden text-inherit shadow-lg',
          'sm:h-auto sm:max-h-[70vh] sm:w-[36rem] sm:max-w-[90vw] sm:rounded-lg sm:border',
        )}>
        <div className="border-surface-300 dark:border-dark-surface-700 flex shrink-0 items-center gap-2 border-b px-4 py-3">
          <Search
            className="text-text-muted dark:text-dark-text-muted h-4 w-4 shrink-0"
            aria-hidden
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => onQueryChange(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder={t(
              scope === 'files'
                ? 'palette.find_file'
                : scope === 'commands'
                  ? 'palette.find_command'
                  : 'palette.placeholder',
            )}
            aria-label={t('palette.placeholder')}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-listbox"
            aria-activedescendant={results[selected] ? `palette-opt-${selected}` : undefined}
            autoComplete="off"
            spellCheck={false}
            className="text-text dark:text-dark-text placeholder:text-text-muted min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
          <kbd className="border-surface-300 text-text-muted dark:border-dark-surface-600 hidden rounded border px-1.5 py-0.5 text-[10px] sm:inline-block">
            Esc
          </kbd>
        </div>

        {onScopeChange && (
          <div className="border-line flex shrink-0 items-center gap-1 border-b px-3 py-1.5">
            {(['all', 'files', 'commands'] as const).map(mode =>
              mode === 'files' && !hasWorkspace ? null : (
                <button
                  type="button"
                  key={mode}
                  aria-pressed={scope === mode}
                  onClick={() => {
                    onScopeChange(mode);
                    inputRef.current?.focus();
                  }}
                  className={cn(
                    'rounded px-2 py-1 text-xs',
                    scope === mode
                      ? 'bg-selected text-text font-medium'
                      : 'text-text-muted hover:bg-hover',
                  )}>
                  {t(`palette.${mode}`)}
                </button>
              ),
            )}
            <span className="text-text-muted ml-auto truncate text-xs" role="status">
              {find?.status === 'searching'
                ? t('workspace.loading')
                : find?.truncated
                  ? t('palette.more_files')
                  : (find?.refusalMessage ?? find?.errorMessage)}
            </span>
          </div>
        )}
        <ul
          ref={listRef}
          id="palette-listbox"
          role="listbox"
          aria-label={t('palette.aria_label')}
          className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <li className="text-text-muted dark:text-dark-text-muted px-3 py-8 text-center text-sm">
              {find?.status === 'searching' ? t('workspace.loading') : t('palette.empty')}
            </li>
          ) : (
            results.map((row, index) => (
              <li
                key={row.item.id}
                id={`palette-opt-${index}`}
                role="option"
                aria-selected={index === selected}
                onMouseMove={e => {
                  if (e.movementX || e.movementY) onHover(index);
                }}
                onClick={() => onExecute(row.item)}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded px-2.5 py-1.5',
                  index === selected ? 'bg-selected' : 'hover:bg-hover',
                )}>
                <span className="text-text-muted dark:text-dark-text-muted shrink-0">
                  {row.item.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-text dark:text-dark-text truncate text-sm">
                    <Highlighted text={row.item.title} indexes={row.matchIndexes} />
                  </div>
                  {row.item.subtitle && (
                    <div className="text-text-muted dark:text-dark-text-muted truncate text-xs">
                      {row.item.subtitle}
                    </div>
                  )}
                </div>
                <span className="text-text-muted shrink-0 text-xs">
                  {t(TYPE_LABEL_KEY[row.item.type])}
                </span>
              </li>
            ))
          )}
        </ul>

        <div className="border-surface-300 text-text-muted dark:border-dark-surface-700 hidden shrink-0 items-center gap-4 border-t px-4 py-2 text-[11px] sm:flex">
          <span>{t('palette.hint_navigate')}</span>
          <span>{t('palette.hint_open')}</span>
          <span>{t('palette.hint_close')}</span>
        </div>
      </div>
    </div>
  );
}

export function Highlighted({ text, indexes }: { text: string; indexes: number[] }): ReactNode {
  if (indexes.length === 0) return text;
  const set = new Set(indexes);
  const segments: { text: string; hi: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const hi = set.has(i);
    const last = segments[segments.length - 1];
    if (last && last.hi === hi) last.text += text[i];
    else segments.push({ text: text[i], hi });
  }
  return (
    <>
      {segments.map((seg, i) =>
        seg.hi ? (
          <mark key={i} className="text-text bg-transparent font-semibold">
            {seg.text}
          </mark>
        ) : (
          <Fragment key={i}>{seg.text}</Fragment>
        ),
      )}
    </>
  );
}
