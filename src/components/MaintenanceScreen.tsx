import React from 'react';
import { RefreshCw, Wrench } from 'lucide-react';
import { APP_VERSION } from '../platform/version';

interface MaintenanceScreenProps {
  message: string;
  onVersionTap?: () => void;
}

export const MaintenanceScreen: React.FC<MaintenanceScreenProps> = ({
  message,
  onVersionTap,
}) => {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-br from-amber-50 via-stone-50 to-rose-50 px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-amber-200/80 bg-white/95 p-7 text-center shadow-xl backdrop-blur sm:p-9">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-md">
          <Wrench className="h-8 w-8" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-black text-amber-900">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
          系統維護中
        </div>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-stone-900">
          暫時無法進入派對
        </h1>
        <p className="mt-2.5 text-sm font-semibold leading-relaxed text-stone-600">
          {message || '我們正在進行系統更新與優化，請稍後再回來玩～'}
        </p>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-stone-900 px-5 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-stone-800 active:scale-[0.98]"
        >
          <RefreshCw className="h-4 w-4" />
          重新整理檢查
        </button>

        <div className="mt-6 border-t border-stone-100 pt-3 text-xs font-semibold text-stone-400">
          派對遊戲{' '}
          <span
            onClick={onVersionTap}
            className="select-none font-mono text-[11px] font-bold"
          >
            {APP_VERSION}
          </span>
        </div>
      </div>
    </div>
  );
};
