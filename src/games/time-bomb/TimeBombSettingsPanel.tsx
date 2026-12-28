import React from 'react';
import { Clock, RefreshCw, ShieldQuestion, Timer } from 'lucide-react';
import type { TimeBombSettings } from './types';

interface TimeBombSettingsPanelProps {
  settings: TimeBombSettings;
  isHost: boolean;
  playerCount: number;
  onChange: (patch: Partial<TimeBombSettings>) => void;
}

const TURN_TIMES: Array<{ value: 0 | 30 | 45 | 60; label: string }> = [
  { value: 30, label: '30 秒' },
  { value: 45, label: '45 秒' },
  { value: 60, label: '60 秒' },
  { value: 0, label: '不限時' },
];

const BRIEF_TIMES: Array<{ value: 0 | 8 | 12; label: string }> = [
  { value: 0, label: '直接剪' },
  { value: 8, label: '8 秒' },
  { value: 12, label: '12 秒' },
];

export const TimeBombSettingsPanel: React.FC<TimeBombSettingsPanelProps> = ({
  settings,
  isHost,
  playerCount,
  onChange,
}) => {
  return (
    <div className="space-y-4">
      <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
        <span>🧨</span> 拆彈危機（驚爆倫敦風格）設定
      </h4>

      {/* Turn cut timer */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5 text-amber-500" /> 每刀限時
          </span>
          <span className="font-black text-amber-600">
            {settings.turnTimeSec === 0 ? '不限時' : `${settings.turnTimeSec} 秒（逾時自動亂剪）`}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {TURN_TIMES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ turnTimeSec: opt.value })}
              className={`cursor-pointer rounded-xl border px-2 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.turnTimeSec === opt.value
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-300 disabled:opacity-55'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Round brief claim timer */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-sky-600" /> 每輪報牌準備時間
          </span>
          <span className="font-black text-sky-700">
            {settings.roundBriefSec === 0 ? '發牌即開剪' : `${settings.roundBriefSec} 秒`}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {BRIEF_TIMES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ roundBriefSec: opt.value })}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.roundBriefSec === opt.value
                  ? 'border-sky-700 bg-sky-600 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-sky-300 disabled:opacity-55'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Classic uncertain role pool toggle */}
      <button
        type="button"
        disabled={!isHost}
        onClick={() =>
          onChange({ uncertainRolePool: !settings.uncertainRolePool })
        }
        className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed ${
          settings.uncertainRolePool
            ? 'border-indigo-300 bg-indigo-50/70'
            : 'border-stone-200 bg-stone-50'
        }`}
      >
        <div className="pr-3">
          <div className="flex items-center gap-1.5 text-xs font-black text-stone-900">
            <ShieldQuestion className="h-4 w-4 text-indigo-600" />
            隱藏額外身分牌（經典不確定模式）
          </div>
          <p className="mt-0.5 text-[11px] font-semibold text-stone-500">
            4 人／7 人局多放 1 張身分牌面朝下不發出，增加推理刺激度。
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ${
            settings.uncertainRolePool
              ? 'bg-indigo-600 text-white'
              : 'bg-stone-300 text-stone-700'
          }`}
        >
          {settings.uncertainRolePool ? '開啟' : '關閉'}
        </span>
      </button>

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
            換輪自動重新洗牌發牌
          </div>
          <p className="mt-0.5 text-[11px] font-semibold text-stone-500">
            每輪剪完後停留 3.6 秒，自動進入下一輪（手牌張數 5→4→3→2）。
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

      {/* Player count note */}
      <div
        className={`rounded-2xl border px-3.5 py-2.5 text-[11px] font-semibold ${
          playerCount < 4 || playerCount > 8
            ? 'border-rose-200 bg-rose-50 text-rose-800'
            : 'border-amber-200 bg-amber-50/80 text-amber-900'
        }`}
      >
        目前房間 <strong>{playerCount} 人</strong>（支援 4–8 人遊玩
        {playerCount < 4
          ? '，目前人數不足無法開局'
          : playerCount > 8
            ? '，目前人數超過上限無法開局'
            : ''}
        ）。
      </div>
    </div>
  );
};
