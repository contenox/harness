import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

export interface CorrectionMenu {
  word: string;
  x: number;
  y: number;
  suggestions?: string[];
  failed?: boolean;
  replace: (word: string) => void;
  save: () => void;
  editorMenu: () => void;
}

export function SpellingMenu({
  menu,
  close,
}: {
  menu: CorrectionMenu;
  close: (focus: boolean) => void;
}) {
  const { t } = useTranslation();
  const element = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    node.style.left = Math.max(4, Math.min(menu.x, window.innerWidth - rect.width - 4)) + 'px';
    node.style.top = Math.max(4, Math.min(menu.y, window.innerHeight - rect.height - 4)) + 'px';
  }, [menu]);
  useEffect(() => {
    element.current?.focus();
    const outside = (e: PointerEvent) => {
      if (!element.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [close]);
  const button = 'block w-full px-3 py-1 text-left hover:bg-hover focus:bg-hover';
  return createPortal(
    <div
      ref={element}
      role="menu"
      aria-label={t('writing.spelling')}
      tabIndex={-1}
      className="bg-raised border-line fixed z-50 max-w-xs min-w-48 overflow-auto rounded-lg border py-1 text-sm shadow-lg"
      style={{ left: menu.x, top: menu.y, maxHeight: 'min(60vh, 24rem)' }}
      onBlur={e => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) close(false);
      }}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close(true);
          return;
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const items = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=menuitem]'),
          );
          const i = items.indexOf(document.activeElement as HTMLButtonElement);
          const next =
            e.key === 'ArrowDown' ? (i + 1) % items.length : i <= 0 ? items.length - 1 : i - 1;
          items[next]?.focus();
        }
      }}>
      <div className="text-text-muted px-3 py-1 text-xs">{menu.word}</div>
      {!menu.suggestions?.length && (
        <div role="status" className="text-text-muted px-3 py-1 text-xs">
          {t(
            menu.failed
              ? 'writing.correctionError'
              : menu.suggestions
                ? 'writing.none'
                : 'writing.lookingUp',
          )}
        </div>
      )}
      {menu.suggestions?.map(word => (
        <button
          type="button"
          className={button}
          key={word}
          role="menuitem"
          aria-label={t('writing.replace', { word })}
          onClick={() => menu.replace(word)}>
          {word}
        </button>
      ))}
      <div className="border-line mt-1 border-t pt-1">
        <button type="button" role="menuitem" className={button} onClick={menu.save}>
          {t('writing.add', { word: menu.word })}
        </button>
        <button type="button" role="menuitem" className={button} onClick={menu.editorMenu}>
          {t('writing.moreActions')}
        </button>
      </div>
    </div>,
    document.body,
  );
}
