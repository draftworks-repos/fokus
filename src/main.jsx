import { lazy, StrictMode, Suspense, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { LockSimpleIcon } from '@phosphor-icons/react/dist/icons/LockSimple';
import './styles/reset.css';
import './styles/tokens.css';
import './styles/global.css';

const DesktopApp = lazy(() => import('./App.jsx'));
const desktopViewport = window.matchMedia('(min-width: 768px)');

function subscribeToViewport(onChange) {
  desktopViewport.addEventListener('change', onChange);
  return () => desktopViewport.removeEventListener('change', onChange);
}

function isDesktopViewport() {
  return desktopViewport.matches;
}

function AppEntry() {
  const isDesktop = useSyncExternalStore(subscribeToViewport, isDesktopViewport);

  if (!isDesktop) {
    return (
      <main className="desktop-notice">
        <div className="desktop-notice__content">
          <LockSimpleIcon size={32} weight="bold" aria-hidden="true" />
          <h1>View on desktop</h1>
          <p>The mobile version of FOKUS is under development.</p>
        </div>
      </main>
    );
  }

  return (
    <Suspense fallback={null}>
      <DesktopApp />
    </Suspense>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppEntry />
  </StrictMode>
);
