import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { applyUiScheme, loadUiScheme } from './platform/uiScheme';

applyUiScheme(loadUiScheme());

const AdminView = lazy(() =>
  import('./components/AdminView.tsx').then((m) => ({ default: m.AdminView }))
);

function isAdminHash(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash.replace(/\/+$/, '') === '#/admin';
}

function isAdminPlayHash(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash.replace(/\/+$/, '') === '#/admin-play';
}

export function RootRouter() {
  const [adminMode, setAdminMode] = useState<boolean>(isAdminHash);
  const [adminPlayMode, setAdminPlayMode] = useState<boolean>(isAdminPlayHash);

  useEffect(() => {
    const onHashChange = () => {
      setAdminMode(isAdminHash());
      setAdminPlayMode(isAdminPlayHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (adminMode) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-stone-50 text-sm font-bold text-stone-500">
            載入管理介面中...
          </div>
        }
      >
        <AdminView />
      </Suspense>
    );
  }

  return <App adminBypass={adminPlayMode} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <RootRouter />
    </ErrorBoundary>
  </StrictMode>
);
