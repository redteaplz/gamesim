export type PwaUpdateCallback = (applyUpdate: () => void) => void;

export function registerServiceWorker(onUpdateReady: PwaUpdateCallback): () => void {
  if (
    typeof window === 'undefined' ||
    !import.meta.env.PROD ||
    !('serviceWorker' in navigator)
  ) {
    return () => {};
  }

  let disposed = false;
  let reloading = false;
  let lastCheckAt = Date.now();
  let registration: ServiceWorkerRegistration | null = null;

  const notifyWaiting = (reg: ServiceWorkerRegistration) => {
    if (disposed || !reg.waiting || !navigator.serviceWorker.controller) return;
    onUpdateReady(() => {
      reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
    });
  };

  const handleControllerChange = () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState !== 'visible' || !registration) return;
    const now = Date.now();
    if (now - lastCheckAt < 5 * 60 * 1000) return;
    lastCheckAt = now;
    void registration.update().catch(() => {});
  };

  navigator.serviceWorker.addEventListener(
    'controllerchange',
    handleControllerChange
  );
  document.addEventListener('visibilitychange', handleVisibilityChange);

  const handleLoad = () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        if (disposed) return;
        registration = reg;
        if (reg.waiting) {
          notifyWaiting(reg);
        }
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed') {
              notifyWaiting(reg);
            }
          });
        });
      })
      .catch(() => {
        // Ignore registration failures (e.g. restricted in-app webviews)
      });
  };

  if (document.readyState === 'complete') {
    handleLoad();
  } else {
    window.addEventListener('load', handleLoad, { once: true });
  }

  return () => {
    disposed = true;
    window.removeEventListener('load', handleLoad);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    navigator.serviceWorker.removeEventListener(
      'controllerchange',
      handleControllerChange
    );
  };
}
