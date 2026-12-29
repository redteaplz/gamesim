import React from 'react';
import { Check, Loader2, Play } from 'lucide-react';
import { sfx } from '../../platform/utils';

interface NewYearPlazaBarProps {
  plazaNotice: string | null;
  points: number;
  allReadyDone: boolean;
  readyCount: number;
  totalReady: number;
  isCurrentHost: boolean;
  canStartGame: boolean;
  hostStarting: boolean;
  startBlockedReason?: string | null;
  gameTitle?: string;
  isCurrentReady: boolean;
  onStartGame?: () => void;
  onToggleReady?: () => void;
}

export const NewYearPlazaBar: React.FC<NewYearPlazaBarProps> = ({
  plazaNotice,
  points,
  allReadyDone,
  readyCount,
  totalReady,
  isCurrentHost,
  canStartGame,
  hostStarting,
  startBlockedReason,
  gameTitle,
  isCurrentReady,
  onStartGame,
  onToggleReady,
}) => (
  <div className="space-y-1.5">
    {plazaNotice && (
      <div className="rounded-xl border border-amber-300/60 bg-stone-950/90 px-3 py-1.5 text-center text-xs font-black text-amber-200 shadow-sm">
        {plazaNotice}
      </div>
    )}
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#241634] via-[#3a1938] to-[#241634] px-3 py-2.5 text-amber-50 shadow-md">
      {/* Points Display Only */}
      <div className="flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/55 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-black text-amber-200 tabular-nums">
          🪙 {points} 積分
        </span>
      </div>

      {/* Ready / Start Game Controls */}
      <div className="ml-auto flex items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-black tabular-nums ${
            allReadyDone
              ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-300/50'
              : 'bg-white/10 text-amber-200'
          }`}
        >
          已準備 {readyCount}/{totalReady}
        </span>
        {isCurrentHost ? (
          <button
            type="button"
            disabled={!canStartGame || hostStarting}
            onClick={() => {
              if (canStartGame && !hostStarting) onStartGame?.();
            }}
            title={startBlockedReason || '開始遊戲'}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-black shadow-md transition active:scale-95 ${
              hostStarting
                ? 'bg-amber-400 text-stone-950'
                : canStartGame
                  ? 'cursor-pointer bg-gradient-to-r from-emerald-400 to-teal-500 text-stone-950 hover:brightness-110'
                  : 'cursor-not-allowed bg-white/15 text-stone-300'
            }`}
          >
            {hostStarting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                開始中...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                開始{gameTitle ? `「${gameTitle}」` : '遊戲'}
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            disabled={hostStarting || !onToggleReady}
            onClick={() => {
              if (!onToggleReady) return;
              sfx.ready();
              onToggleReady();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-black shadow-md transition active:scale-95 ${
              !onToggleReady
                ? 'cursor-not-allowed bg-white/15 text-stone-300'
                : isCurrentReady
                  ? 'cursor-pointer bg-emerald-500 text-white hover:bg-emerald-600'
                  : 'cursor-pointer bg-gradient-to-r from-amber-400 to-rose-500 text-stone-950 hover:brightness-110'
            }`}
          >
            {!onToggleReady ? (
              <>🎮 遊戲進行中</>
            ) : isCurrentReady ? (
              <>
                <Check className="h-3.5 w-3.5 stroke-[3]" />
                已準備（取消）
              </>
            ) : (
              <>⚡ 準備開戰</>
            )}
          </button>
        )}
      </div>
    </div>
  </div>
);
