import React from 'react';
import { Clock, Layers, ShieldAlert } from 'lucide-react';
import type { TakeFiveMode, TakeFiveSettings } from './types';

interface TakeFiveSettingsPanelProps {
  settings: TakeFiveSettings;
  isHost: boolean;
  playerCount: number;
  onChange: (patch: Partial<TakeFiveSettings>) => void;
}

const MODES: Array<{ id: TakeFiveMode; label: string; desc: string }> = [
  {
    id: 'single',
    label: '經典單局（10 回合）',
    desc: '每人發 10 張牌，打完立即結算，牛頭最少獲勝，適合快節奏聚會！',
  },
  {
    id: 'classic66',
    label: '標準多局（達標結束）',
    desc: '打完一局若有人累積牛頭達門檻即結束，否則重新發 10 張續戰！',
  },
];

const TARGET_PENALTIES: Array<{ value: 33 | 66 | 100; label: string }> = [
  { value: 33, label: '33 牛頭' },
  { value: 66, label: '66 牛頭（經典）' },
  { value: 100, label: '100 牛頭' },
];

const TURN_TIMES: Array<{ value: 20 | 30 | 45; label: string }> = [
  { value: 20, label: '20 秒' },
  { value: 30, label: '30 秒' },
  { value: 45, label: '45 秒' },
];

export const TakeFiveSettingsPanel: React.FC<TakeFiveSettingsPanelProps> = ({
  settings,
  isHost,
  playerCount,
  onChange,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
          <span>🐮</span> 誰是牛頭王設定
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
            BETA
          </span>
        </h4>
        <span className="text-[11px] font-bold text-stone-500">
          2–10 人（目前 {playerCount} 人）
        </span>
      </div>

      {/* Mode Selection */}
      <div>
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700">
          <Layers className="h-3.5 w-3.5 text-amber-600" /> 賽制模式
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {MODES.map((m) => {
            const active = settings.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={!isHost}
                onClick={() => onChange({ mode: m.id })}
                className={`cursor-pointer rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed ${
                  active
                    ? 'border-amber-600 bg-amber-500 text-stone-950 shadow-sm'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-300 disabled:opacity-55'
                }`}
              >
                <div className="text-xs font-black">{m.label}</div>
                <p
                  className={`mt-1 text-[10px] leading-snug ${
                    active ? 'text-stone-900/80' : 'text-stone-500'
                  }`}
                >
                  {m.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Target Penalty for Classic Multi-Hand Mode */}
      {settings.mode === 'classic66' && (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-rose-500" /> 終局牛頭門檻
            </span>
            <span className="font-black text-rose-600">{settings.targetPenalty} 顆</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {TARGET_PENALTIES.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={!isHost}
                onClick={() => onChange({ targetPenalty: opt.value })}
                className={`cursor-pointer rounded-xl border px-2 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                  settings.targetPenalty === opt.value
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-rose-300 disabled:opacity-55'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Turn Time Limit */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-sky-500" /> 每回合選牌限時
          </span>
          <span className="font-black text-sky-600">{settings.turnTimeSec} 秒</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {TURN_TIMES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ turnTimeSec: opt.value })}
              className={`cursor-pointer rounded-xl border px-2 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.turnTimeSec === opt.value
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-sky-300 disabled:opacity-55'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Bullhead Legend */}
      <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-2.5 text-[11px] font-bold text-amber-950">
        <div className="mb-1 text-[10px] font-black text-amber-800">牛頭扣分表（共 104 張牌）</div>
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <span className="rounded-full bg-red-600 px-2 py-0.5 text-white">55 → 7 牛頭</span>
          <span className="rounded-full bg-rose-200 px-2 py-0.5 text-rose-950">11 倍數 → 5</span>
          <span className="rounded-full bg-amber-200 px-2 py-0.5 text-amber-950">10 倍數 → 3</span>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900">5 倍數 → 2</span>
          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-900">其他 → 1</span>
        </div>
      </div>
    </div>
  );
};
