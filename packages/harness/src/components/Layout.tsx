import { LoadingState, ResizablePanelHandle, WorkspaceShell } from '@contenox/ui';
import { useContext, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useDesktopTitleBarTheme } from '../hooks/useDesktopTitleBarTheme';
import { AuthContext } from '../lib/authContext';
import { SignInScreen } from './setup/SignInScreen';
import { AppTitleBar } from './shell/AppTitleBar';
import { useSetupGate } from './shell/useSetupGate';
import { useShellSidebar } from './shell/useShellSidebar';
import { WorkbenchNavigation, useNavigationStack } from './shell/workbenchNavigation';

type Props = {
  defaultOpen?: boolean;
  mainContent: ReactNode;
  sidebarContent:
    | ReactNode
    | ((props: { isOpen: boolean; setIsOpen: (open: boolean) => void }) => ReactNode);
  className?: string;
};

export function Layout({ defaultOpen = true, mainContent, sidebarContent, className }: Props) {
  const sidebar = useShellSidebar(defaultOpen);
  const { t } = useTranslation();
  const navigation = useNavigationStack(sidebar.isOpen, sidebar.setIsOpen);
  const { user } = useContext(AuthContext);
  const { pathname } = useLocation();
  const gate = useSetupGate(!!user);
  useDesktopTitleBarTheme();

  const inApp = !!user && !gate.loading && !gate.showSignIn;
  const titleBar = (
    <AppTitleBar
      signedIn={!!user}
      showSidebarToggle={inApp}
      sidebarOpen={sidebar.isOpen}
      onToggleSidebar={sidebar.toggle}
      showLogin={!user && pathname !== '/login'}
    />
  );

  if (!inApp) {
    return (
      <WorkspaceShell titleBar={titleBar} scroll={false} className={className}>
        {gate.loading ? (
          <LoadingState className="h-full" />
        ) : gate.showSignIn ? (
          <SignInScreen data={gate.data} />
        ) : (
          mainContent
        )}
      </WorkspaceShell>
    );
  }

  return (
    <WorkbenchNavigation.Provider value={navigation}>
      <WorkspaceShell
        titleBar={titleBar}
        scroll={false}
        className={className}
        sidebarDivider={
          navigation.wide && (
            <ResizablePanelHandle
              target="previous"
              className="z-10"
              minimum={220}
              maximum={420}
              reserve={600}
              storageKey="contenox.layout.navigation"
              aria-label={t('panes.resize_tree')}
            />
          )
        }
        sidebarOpen={sidebar.isOpen}
        onSidebarClose={() => sidebar.setIsOpen(false)}
        sidebar={
          typeof sidebarContent === 'function'
            ? sidebarContent({ isOpen: sidebar.isOpen, setIsOpen: sidebar.setIsOpen })
            : sidebarContent
        }>
        {mainContent}
      </WorkspaceShell>
    </WorkbenchNavigation.Provider>
  );
}
