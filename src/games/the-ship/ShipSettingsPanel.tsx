import React from 'react';
import { Clock, Eye, Map as MapIcon, Bot, Coins } from 'lucide-react';
import type { ShipMapMode, ShipSettings, WitnessMode } from './types';

interface ShipSettingsPanelProps {
  settings: ShipSettings;
  isHost: boolean;
  playerCount: number;
  onChange: (patch: Partial<ShipSettings>) => void;
}

const DURATIONS: Array<5 | 6 | 8 | 10> = [5, 6, 8, 10];
const TARGET_AMOUNTS = [3000, 5000, 7000];

export const ShipSettingsPanel: React.FC<ShipSettingsPanelProps> = ({
  settings,
  isHost,
  playerCount,
  onChange,
}) => {
  const effectiveMap =
    settings.mapMode === 'auto'
      ? playerCount <= 4
        ? '5 房精簡（關閉廁所/浴室）'
        : '7 房完整'
      : settings.mapMode === '5'
        ? '5 房精簡（停用如廁/清潔需求）'
        : '7 房完整（啟用全部 6 項需求）';

  return (
    <div className="space-y-4">
      <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
        <span>🚢</span> 幽靈郵輪設定
      </h4>

      {/* Duration */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-sky-600" /> 單局時長
          </span>
          <span className="font-black text-sky-700">{settings.durationMin} 分鐘</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ durationMin: d })}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.durationMin === d
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-sky-300 disabled:opacity-55'
              }`}
            >
              {d} 分
            </button>
          ))}
        </div>
      </div>

      {/* Target Money */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Coins className="h-3.5 w-3.5 text-amber-500" /> 提早獲勝金額
          </span>
          <span className="font-black text-amber-600">
            ${settings.targetMoney.toLocaleString()}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {TARGET_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ targetMoney: amt })}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.targetMoney === amt
                  ? 'border-amber-600 bg-amber-500 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-300 disabled:opacity-55'
              }`}
            >
              ${amt.toLocaleString()}
            </button>
          ))}
        </div>
      </div>

      {/* Map Mode */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <MapIcon className="h-3.5 w-3.5 text-teal-600" /> 地圖規模
          </span>
          <span className="rounded-lg bg-teal-50 px-2 py-0.5 text-[10px] font-extrabold text-teal-700">
            {effectiveMap}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['auto', '自動（依人數）'],
              ['5', '5 房精簡'],
              ['7', '7 房完整'],
            ] as Array<[ShipMapMode, string]>
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ mapMode: val })}
              className={`cursor-pointer rounded-xl border px-2.5 py-2 text-[11px] font-black transition disabled:cursor-not-allowed ${
                settings.mapMode === val
                  ? 'border-teal-700 bg-teal-600 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-teal-300 disabled:opacity-55'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Witness Mode */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 text-rose-500" /> 目擊與逮捕規則
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['camera+witness', '監視器＋扇形目擊', '隔間與朝向皆會遮蔽視線'],
              ['camera', '僅監視器判定', '適合 2–3 人小局遊玩'],
            ] as Array<[WitnessMode, string, string]>
          ).map(([val, title, desc]) => (
            <button
              key={val}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ witnessMode: val })}
              className={`flex cursor-pointer flex-col items-start gap-0.5 rounded-2xl border p-2.5 text-left transition disabled:cursor-not-allowed ${
                settings.witnessMode === val
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-rose-300 disabled:opacity-55'
              }`}
            >
              <span className="text-xs font-black">{title}</span>
              <span
                className={`text-[10px] font-semibold ${
                  settings.witnessMode === val ? 'text-stone-300' : 'text-stone-400'
                }`}
              >
                {desc}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Bot helper info */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] font-semibold text-slate-600">
        <div className="flex items-center gap-1.5 font-black text-slate-800">
          <Bot className="h-3.5 w-3.5 text-sky-600" /> 測試提示
        </div>
        <p className="mt-1 leading-relaxed">
          人數少時可在大廳右上角「投放模擬玩家」加入 NPC，方便單人或雙人體驗暗殺、監視器與扇形視野遮蔽。
        </p>
      </div>
    </div>
  );
};
