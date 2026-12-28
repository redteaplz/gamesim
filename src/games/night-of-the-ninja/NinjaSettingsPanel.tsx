import React from 'react';
import { RefreshCw, Timer, Trophy } from 'lucide-react';
import type { NinjaSettings } from './types';

interface NinjaSettingsPanelProps {
  settings: NinjaSettings;
  isHost: boolean;
  playerCount: number;
  onChange: (patch: Partial<NinjaSettings>) => void;
}

const TARGET_SCORES: Array<8 | 10 | 12> = [8, 10, 12];
const ACTION_TIMES: Array<15 | 25 | 35> = [15, 25, 35];

export const NinjaSettingsPanel: React.FC<NinjaSettingsPanelProps> = ({
  settings,
  isHost,
  playerCount,
  onChange,
}) => {
  return (
    <div className="space-y-4">
      <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
        <span>🥷</span> 忍者之夜設定
      </h4>

      {/* Target honor points */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 text-amber-500" /> 獲勝榮譽分數
          </span>
          <span className="font-black text-amber-600">{settings.targetScore} 分</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {TARGET_SCORES.map((score) => (
            <button
              key={score}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ targetScore: score })}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.targetScore === score
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-300 disabled:opacity-55'
              }`}
            >
              先得 {score} 分
            </button>
          ))}
        </div>
      </div>

      {/* Action timer */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5 text-indigo-600" /> 每階段行動限時
          </span>
          <span className="font-black text-indigo-700">{settings.actionTimeSec} 秒</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {ACTION_TIMES.map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ actionTimeSec: sec })}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.actionTimeSec === sec
                  ? 'border-indigo-700 bg-indigo-600 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-indigo-300 disabled:opacity-55'
              }`}
            >
              {sec} 秒
            </button>
          ))}
        </div>
      </div>

      {/* Auto next round */}
      <button
        type="button"
        disabled={!isHost}
        onClick={() => onChange({ autoNextRound: !settings.autoNextRound })}
        className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed ${
          settings.autoNextRound
            ? 'border-emerald-300 bg-emerald-50/70'
            : 'border-stone-200 bg-stone-50'
        }`}
      >
        <div className="pr-3">
          <div className="flex items-center gap-1.5 text-xs font-black text-stone-900">
            <RefreshCw className="h-4 w-4 text-emerald-600" />
            揭示後自動進入下一夜
          </div>
          <p className="mt-0.5 text-[11px] font-semibold text-stone-500">
            每夜結算榮譽標記後停留 5.5 秒，無人達標即自動開始下一輪輪抽。
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ${
            settings.autoNextRound
              ? 'bg-emerald-600 text-white'
              : 'bg-stone-300 text-stone-700'
          }`}
        >
          {settings.autoNextRound ? '開啟' : '手動'}
        </span>
      </button>

      <div
        className={`rounded-2xl border px-3.5 py-2.5 text-[11px] font-semibold ${
          playerCount < 4 || playerCount > 11
            ? 'border-rose-200 bg-rose-50 text-rose-800'
            : 'border-indigo-200 bg-indigo-50/80 text-indigo-900'
        }`}
      >
        目前房間 <strong>{playerCount} 人</strong>（支援 4–11 人，奇數人會自動加入「浪人」
        {playerCount < 4
          ? '，目前人數不足無法開局'
          : playerCount > 11
            ? '，目前人數超過上限無法開局'
            : ''}
        ）。
      </div>
    </div>
  );
};
