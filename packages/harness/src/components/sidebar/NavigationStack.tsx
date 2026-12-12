import { PaneFrame, Tabs } from '@contenox/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkbenchNavigation } from '../shell/workbenchNavigation';

export function NavigationTabs() {
  const { t } = useTranslation();
  const nav = useWorkbenchNavigation();
  if (!nav) return null;
  return (
    <Tabs
      tabs={[
        { id: 'workspace', label: t('acp_sidebar.workspace') },
        { id: 'sessions', label: t('panes.sessions') },
      ]}
      activeTab={nav.selected}
      onTabChange={view => {
        if (view === nav.selected) return;
        nav.select(view);
        const stack = nav.host?.parentElement;
        requestAnimationFrame(() =>
          stack?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus(),
        );
      }}
    />
  );
}

// The active session supplies one explorer to this slot. Sessions, project
// actions and the shell destinations remain reachable with no active editor.
export function NavigationStack({ children }: { children: ReactNode }) {
  const nav = useWorkbenchNavigation();
  if (!nav?.wide) return <>{children}</>;
  const explorer = nav.project !== null && nav.selected === 'workspace';
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={nav.setHost} className={explorer ? 'min-h-0 flex-1' : 'hidden'} />
      {!explorer &&
        (nav.project !== null ? (
          <PaneFrame
            flush
            className="bg-sidebar border-l-0"
            tabs={<NavigationTabs />}
            bodyClassName="flex flex-col overflow-hidden">
            {children}
          </PaneFrame>
        ) : (
          children
        ))}
    </div>
  );
}
