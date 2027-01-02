import React, { useState } from 'react';
import { Bot, FlaskConical, Loader2, Palette, Play } from 'lucide-react';
import { GAME_REGISTRY, getGameMeta } from '../platform/gameRegistry';
import { APP_THEMES, type AppThemeId } from '../platform/theme';

interface AdminTestRoomCardProps {
  opening: boolean;
  defaultHostName: string;
  defaultTheme: AppThemeId;
  onOpenTestRoom: (options: {
    gameId: string;
    hostName: string;
    maxPlayers: number;
    botCount: number;
    theme: AppThemeId;
  }) => Promise<void>;
}

export const AdminTestRoomCard: React.FC<AdminTestRoomCardProps> = ({
  opening,
  defaultHostName,
  defaultTheme,
  onOpenTestRoom,
}) => {
  const [gameId, setGameId] = useState<string>('take-five');
  const [hostName, setHostName] = useState<string>(defaultHostName || '測試房主');
  const [botCount, setBotCount] = useState<number>(3);
  const [maxPlayers, setMaxPlayers] = useState<number>(8);
  const [themeOverride, setThemeOverride] = useState<AppThemeId | null>(null);
  const selectedTheme = themeOverride ?? defaultTheme;

  const meta = getGameMeta(gameId);
  const minForGame = Math.max(2, meta.minPlayers);
  const maxForGame = Math.min(30, meta.maxPlayers);
  const maxBots = Math.min(8, Math.max(0, maxForGame - 1));
  const clampedBots = Math.min(maxBots, Math.max(0, botCount));
  const clampedMax = Math.min(maxForGame, Math.max(minForGame, clampedBots + 1, maxPlayers));

  const handleSelectGame = (nextId: string) => {
    setGameId(nextId);
    const nextMeta = getGameMeta(nextId);
    const suggestedBots = Math.max(1, nextMeta.minPlayers - 1);
    setBotCount(Math.min(Math.max(0, nextMeta.maxPlayers - 1), suggestedBots));
    setMaxPlayers(Math.min(nextMeta.maxPlayers, Math.max(nextMeta.minPlayers, 8)));
  };

  return (
    <div className="rounded-3xl border border-indigo-500/40 bg-gradient-to-br from-indigo-950 via-slate-900 to-stone-900 p-5 text-white shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-400/20 px-2.5 py-0.5 text-[11px] font-black text-indigo-200 ring-1 ring-indigo-300/35">
            <FlaskConical className="h-3 w-3" />
            測試模式・自動準備與遊戲內 AI
          </div>
          <h2 className="mt-2 text-lg font-black">開啟測試房間（可加入測試機器人）</h2>
          <p className="mt-1 text-xs text-indigo-100/80">
            支援全部 7 款遊戲與獨立佈景主題選擇！加入的測試機器人會自動就座準備，進入遊戲後也會自動進行簡易操作。進房後仍可繼續點「投放模擬玩家」追加機器人。
          </p>
        </div>
        <div className="rounded-2xl bg-white/10 px-3 py-2 text-right">
          <div className="text-[10px] font-bold text-indigo-200">已選遊戲人數</div>
          <div className="text-lg font-black text-amber-300 tabular-nums">
            {meta.minPlayers}–{meta.maxPlayers} 人
          </div>
        </div>
      </div>

      {/* Game Picker */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {GAME_REGISTRY.filter((g) => g.status === 'available').map((g) => {
          const active = g.id === gameId;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => handleSelectGame(g.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                active
                  ? 'bg-indigo-400 text-stone-950 shadow-sm'
                  : 'bg-white/10 text-indigo-100 hover:bg-white/20'
              }`}
            >
              <span>{g.icon}</span>
              <span>{g.title}</span>
              {g.beta && (
                <span className="rounded bg-black/25 px-1 py-0.5 text-[9px] font-black uppercase">
                  Beta
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Room Theme Picker */}
      <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-2.5">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-indigo-100">
          <Palette className="h-3.5 w-3.5 text-amber-300" />
          <span>測試房間佈景主題（不影響全站目前主題）</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {APP_THEMES.map((t) => {
            const active = t.id === selectedTheme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeOverride(t.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? 'bg-amber-400 text-stone-950 shadow-sm'
                    : 'bg-white/10 text-indigo-100 hover:bg-white/20'
                }`}
              >
                <span>{t.emoji}</span>
                <span>{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-bold text-indigo-100">
            房主暱稱
          </label>
          <input
            type="text"
            maxLength={20}
            value={hostName}
            onChange={(e) => setHostName(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white outline-none focus:border-indigo-300"
            placeholder="測試房主"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-indigo-100">
            <span className="inline-flex items-center gap-1">
              <Bot className="h-3 w-3" /> 初始機器人
            </span>
            <span className="font-black text-amber-300 tabular-nums">
              {clampedBots} 位
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={maxBots}
            value={clampedBots}
            onChange={(e) => setBotCount(Number(e.target.value))}
            className="mt-2 w-full accent-indigo-400"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-indigo-100">
            <span>人數上限</span>
            <span className="font-black text-amber-300 tabular-nums">
              {clampedMax} 人
            </span>
          </div>
          <input
            type="range"
            min={Math.max(minForGame, clampedBots + 1)}
            max={maxForGame}
            value={clampedMax}
            onChange={(e) => setMaxPlayers(Number(e.target.value))}
            className="mt-2 w-full accent-amber-400"
          />
        </div>

        <div className="flex items-end">
          <button
            type="button"
            disabled={opening}
            onClick={() =>
              void onOpenTestRoom({
                gameId,
                hostName: hostName.trim() || defaultHostName || '測試房主',
                maxPlayers: clampedMax,
                botCount: clampedBots,
                theme: selectedTheme,
              })
            }
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-400 to-sky-400 px-4 py-2.5 text-sm font-black text-stone-950 shadow-md transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
          >
            {opening ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                建立中...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                開啟測試房間
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
