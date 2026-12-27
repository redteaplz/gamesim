import React from 'react';
import { BookOpen, Palette, RefreshCw, Sparkles, Timer } from 'lucide-react';
import type { DrawGuessSettings } from './types';
import {
  countDrawWords,
  DRAW_WORD_BANKS,
  formatDrawBankLabel,
  resolveDrawBankIds,
} from './wordBanks';

interface DrawGuessSettingsPanelProps {
  settings: DrawGuessSettings;
  isHost: boolean;
  playerCount: number;
  onChange: (patch: Partial<DrawGuessSettings>) => void;
}

const ROUNDS_OPTIONS: Array<1 | 2 | 3> = [1, 2, 3];
const DRAW_TIME_OPTIONS: Array<60 | 80 | 100 | 120> = [60, 80, 100, 120];

export const DrawGuessSettingsPanel: React.FC<DrawGuessSettingsPanelProps> = ({
  settings,
  isHost,
  playerCount,
  onChange,
}) => {
  const selectedIds = resolveDrawBankIds(settings.bankIds);
  const totalWords = countDrawWords(selectedIds);
  const totalRounds = Math.max(1, playerCount) * (settings.roundsPerPlayer || 2);

  const toggleBank = (bankId: string) => {
    if (!isHost) return;
    const exists = selectedIds.includes(bankId);
    const next = exists
      ? selectedIds.filter((id) => id !== bankId)
      : [...selectedIds, bankId];
    if (next.length === 0) return;
    onChange({ bankIds: next });
  };

  const selectAll = () => {
    if (!isHost) return;
    onChange({ bankIds: DRAW_WORD_BANKS.map((b) => b.id) });
  };

  return (
    <div className="space-y-4">
      <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
        <Palette className="h-4 w-4 text-sky-500" /> 你畫我猜設定
      </h4>

      {/* Word banks */}
      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5 text-sky-500" /> 題庫範圍（可複選）
          </span>
          <div className="flex items-center gap-1.5">
            {isHost && (
              <button
                type="button"
                onClick={selectAll}
                className="cursor-pointer rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-extrabold text-stone-600 transition hover:bg-stone-200"
              >
                全選
              </button>
            )}
            <span className="rounded-lg bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-800">
              {formatDrawBankLabel(selectedIds)}（{totalWords} 題）
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {DRAW_WORD_BANKS.map((bank) => {
            const isSelected = selectedIds.includes(bank.id);
            const isOnlyOneLeft = isSelected && selectedIds.length === 1;
            return (
              <button
                key={bank.id}
                type="button"
                disabled={!isHost || isOnlyOneLeft}
                onClick={() => toggleBank(bank.id)}
                className={`flex min-w-0 cursor-pointer items-center justify-between gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold transition disabled:cursor-not-allowed sm:px-3 sm:text-xs ${
                  isSelected
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-sky-300 hover:bg-sky-50/40 disabled:opacity-55'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-1 sm:gap-1.5">
                  <span
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[9px] font-black sm:h-4 sm:w-4 sm:text-[10px] ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500 text-white'
                        : 'border-stone-300 bg-white text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span className="shrink-0">{bank.icon}</span>
                  <span className="truncate whitespace-nowrap">{bank.name}</span>
                </span>
                <span
                  className={`shrink-0 text-[10px] whitespace-nowrap tabular-nums ${
                    isSelected ? 'text-stone-300' : 'text-stone-400'
                  }`}
                >
                  {bank.words.length}題
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rounds per player */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5 text-emerald-500" /> 每人作畫次數
          </span>
          <span className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-black text-emerald-800">
            每人 {settings.roundsPerPlayer} 次（共 {totalRounds} 回合）
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {ROUNDS_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ roundsPerPlayer: r })}
              className={`cursor-pointer rounded-xl py-2 text-xs font-extrabold transition disabled:cursor-not-allowed ${
                settings.roundsPerPlayer === r
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:opacity-50'
              }`}
            >
              {r} 回合
            </button>
          ))}
        </div>
      </div>

      {/* Draw time */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5 text-amber-500" /> 每回合繪圖時間
          </span>
          <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800 tabular-nums">
            {settings.drawTimeSec} 秒
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {DRAW_TIME_OPTIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ drawTimeSec: sec })}
              className={`cursor-pointer rounded-xl py-2 text-xs font-extrabold transition disabled:cursor-not-allowed ${
                settings.drawTimeSec === sec
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:opacity-50'
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      {/* Progressive hints */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!isHost}
          onClick={() => onChange({ hintEnabled: !settings.hintEnabled })}
          className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed ${
            settings.hintEnabled
              ? 'border-sky-400 bg-sky-50 text-sky-900'
              : 'border-stone-200 bg-stone-50 text-stone-500 disabled:opacity-55'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> 漸進提示
          </span>
          <span>{settings.hintEnabled ? '開' : '關'}</span>
        </button>

        <button
          type="button"
          disabled={!isHost}
          onClick={() => onChange({ autoNextRound: !settings.autoNextRound })}
          className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed ${
            settings.autoNextRound
              ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
              : 'border-stone-200 bg-stone-50 text-stone-500 disabled:opacity-55'
          }`}
        >
          <span>自動下一輪</span>
          <span>{settings.autoNextRound ? '3 秒' : '手動'}</span>
        </button>
      </div>

      <div className="rounded-2xl border border-sky-100 bg-sky-50/70 p-3 text-xs leading-relaxed text-stone-600">
        <strong className="text-stone-900">🎨 玩法簡介：</strong>
        輪流擔任畫家從 <strong>3 個題目</strong>中選 1 題作畫，其他玩家在右側聊天區打字猜題；越早猜中得分越高，畫家也能獲得對應加分！
      </div>
    </div>
  );
};
