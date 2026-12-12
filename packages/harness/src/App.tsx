import { ErrorBoundary, Spinner } from '@contenox/ui';
import { Suspense, lazy, useContext, type ReactNode } from 'react';
import { Route, HashRouter as Router, Routes } from 'react-router-dom';
import './app.css';
import { LaunchFolderHandler } from './components/LaunchFolderHandler';
import { Layout } from './components/Layout';
import { NavbarSlotProvider } from './components/NavbarSlot';
import { PaletteHost } from './components/palette/PaletteHost';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AcpSessionSidebar } from './components/sidebar/AcpSessionSidebar';
import { routes } from './config/routes';
import { AcpWorkspaceProvider } from './lib/acp/AcpWorkspaceProvider';
import { AdoptIntentProvider } from './lib/AdoptIntentProvider';
import { AuthContext } from './lib/authContext';
import { AuthProvider } from './lib/AuthProvider';
import { StagedAgentProvider } from './lib/StagedAgentProvider';
import { StagedRootProvider } from './lib/StagedRootProvider';
import { WorkbenchDraftsProvider } from './lib/WorkbenchDraftsProvider';

const AuthPage = lazy(() => import('./pages/public/login/AuthPage'));

function AuthGate({ children }: { children: ReactNode }) {
  const { isLoading, authRequired, authenticated } = useContext(AuthContext);
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (authRequired && !authenticated) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            <Spinner />
          </div>
        }>
        <AuthPage />
      </Suspense>
    );
  }
  return <>{children}</>;
}

function Workbench({ children }: { children: ReactNode }) {
  const { user } = useContext(AuthContext);
  const content = (
    <StagedAgentProvider>
      <StagedRootProvider>
        <AdoptIntentProvider>
          {user && <LaunchFolderHandler />}
          {user ? <PaletteHost>{children}</PaletteHost> : children}
        </AdoptIntentProvider>
      </StagedRootProvider>
    </StagedAgentProvider>
  );
  return (
    <WorkbenchDraftsProvider>
      {user ? <AcpWorkspaceProvider>{content}</AcpWorkspaceProvider> : content}
    </WorkbenchDraftsProvider>
  );
}

function WorkbenchRoutes() {
  return (
    <ErrorBoundary>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            <Spinner />
          </div>
        }>
        <Routes>
          {routes.map(({ element: Element, path, protected: guarded }) => (
            <Route
              key={path}
              path={path}
              element={
                guarded === false ? (
                  <Element />
                ) : (
                  <ProtectedRoute>
                    <Element />
                  </ProtectedRoute>
                )
              }
            />
          ))}
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AuthGate>
          <Workbench>
            <NavbarSlotProvider>
              <Layout
                sidebarContent={({ setIsOpen }) => <AcpSessionSidebar setIsOpen={setIsOpen} />}
                defaultOpen
                mainContent={<WorkbenchRoutes />}
              />
            </NavbarSlotProvider>
          </Workbench>
        </AuthGate>
      </AuthProvider>
    </Router>
  );
}
