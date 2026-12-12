import { cn, DockablePanel, ResizablePanelHandle } from '@contenox/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { updateWritingPreferences, useWritingPreferences } from '../../../lib/writingPreferences';
import type { PaneKind } from '../lib/panes';
import styles from './RightPaneRegion.module.css';

export interface RightPaneRegionProps {
  editorFirst?: boolean;
  showingAssistant?: boolean;
  onMinimize: () => void;
  pane: PaneKind | null;
  paneContent: ReactNode;
  children: ReactNode;
  className?: string;
}

export function RightPaneRegion({
  pane,
  paneContent,
  children,
  className,
  editorFirst = false,
  showingAssistant = false,
  onMinimize,
}: RightPaneRegionProps) {
  const { t } = useTranslation();
  // The native Browser view is composited above the renderer. Dock chat
  // alongside that view without overwriting the user's floating preference.
  const { floatingChat } = useWritingPreferences();
  const floating = editorFirst && floatingChat && pane !== 'browser';
  const conversation = (
    <DockablePanel
      key="conversation"
      visible={!editorFirst || showingAssistant}
      placement={!editorFirst ? 'primary' : floating ? 'floating' : 'docked'}
      labels={{
        title: t('writing.chatPanel'),
        move: t('writing.moveChat'),
        dock: t('writing.dockChat'),
        float: t('writing.floatChat'),
        minimize: t('writing.minimizeChat'),
      }}
      onFloatChange={value => updateWritingPreferences({ floatingChat: value })}
      allowFloat={pane !== 'browser'}
      onMinimize={onMinimize}
      className={floating ? undefined : styles.conversation}>
      {children}
    </DockablePanel>
  );
  const work = paneContent && (
    <div key="work" className={styles.pane} hidden={!pane}>
      {paneContent}
    </div>
  );
  const handle = pane && (!editorFirst || (showingAssistant && !floating)) && (
    <ResizablePanelHandle
      key={editorFirst ? 'chat' : 'editor'}
      orientation="horizontal"
      className={styles.handle}
      storageKey={editorFirst ? 'contenox.layout.assistant' : 'contenox.layout.sideEditor'}
      minimum={editorFirst ? 280 : 320}
      maximum={editorFirst ? 680 : 960}
      reserve={360}
      aria-label={t(editorFirst ? 'panes.resize_chat' : 'panes.resize_editor')}
    />
  );
  return (
    <div className={cn(styles.region, className)}>
      <div
        className={styles.split}
        data-layout={editorFirst ? 'editor' : 'chat'}
        data-assistant={(showingAssistant && !floating) || undefined}
        data-pane={pane ?? undefined}>
        {/* Keep the mounted editor in the same React slot across layout changes.
            The divider resizes its next sibling. CSS places the main pane first. */}
        {!editorFirst && handle}
        {work}
        {editorFirst && handle}
        {conversation}
      </div>
    </div>
  );
}
