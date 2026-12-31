import { useEffect, useState } from 'react';

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
};

export function isWakeLockSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  return typeof (navigator as NavigatorWithWakeLock).wakeLock?.request === 'function';
}

/**
 * Requests a Screen Wake Lock while `enabled` is true and the page is visible.
 * Automatically re-acquires the lock when returning to the foreground (`visibilitychange`).
 */
export function useWakeLock(enabled: boolean): { supported: boolean; active: boolean } {
  const supported = isWakeLockSupported();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!enabled || !supported) {
      setActive(false);
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const handleRelease = () => {
      if (!cancelled) {
        setActive(false);
      }
      sentinel = null;
    };

    const requestLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (sentinel && !sentinel.released) return;
      try {
        const nav = navigator as NavigatorWithWakeLock;
        if (!nav.wakeLock) return;
        const acquired = await nav.wakeLock.request('screen');
        if (cancelled) {
          await acquired.release().catch(() => {});
          return;
        }
        sentinel = acquired;
        sentinel.addEventListener?.('release', handleRelease);
        setActive(true);
      } catch {
        // Low-power mode, browser policy, or denied permission — fail silently
        if (!cancelled) setActive(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };

    void requestLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel) {
        sentinel.removeEventListener?.('release', handleRelease);
        void sentinel.release().catch(() => {});
        sentinel = null;
      }
      setActive(false);
    };
  }, [enabled, supported]);

  return { supported, active };
}
