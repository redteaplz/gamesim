import React from 'react';
import { Clock, Moon, Timer } from 'lucide-react';
import { buildWerewolfDeck, WEREWOLF_PRESET_LABELS, WEREWOLF_ROLES } from './roles';
import type { WerewolfSettings } from './types';

interface WerewolfSettingsPanelProps {
  settings: WerewolfSettings;
  isHost: boolean;
  playerCount: number;
  onChange: (patch: Partial<WerewolfSettings>) => void;
}

const NIGHT_TIMES: Array<{ value: 30 | 45 | 60; label: string }> = [
  { value: 30, label: '30 秒' },
  { value: 45, label: '45 秒' },
  { value: 60, label: '60 秒' },
];

const DISCUSSION_TIMES: Array<{ value: 120 | 180 | 240 | 300; label: string }> = [
  { value: 120, label: '2 分鐘' },
  { value: 180, label: '3 分鐘' },
  { value: 240, label: '4 分鐘' },
  { value: 300, label: '5 分鐘' },
];

const VOTE_TIMES: Array<{ value: 20 | 30 | 45; label: string }> = [
  { value: 20, label: '20 秒' },
  { value: 30, label: '30 秒' },
  { value: 45, label: '45 秒' },
];

export const WerewolfSettingsPanel: React.FC<WerewolfSettingsPanelProps> = ({
  settings,
  isHost,
  playerCount,
  onChange,
}) => {
  const effectivePlayers = Math.max(3, Math.min(10, playerCount || 5));
  const previewDeck = buildWerewolfDeck(effectivePlayers, settings.presetId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
          <span>🐺</span> 一夜終極狼人設定
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-700">
            BETA
          </span>
        </h4>
        <span className="text-[11px] font-bold text-stone-500">
          3–10 人（含 3 張中央底牌）
        </span>
      </div>

      {/* Role Preset */}
      <div>
        <div className="mb-1.5 text-xs font-bold text-stone-700">身分牌組風格</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(['standard', 'chaos', 'tanner'] as const).map((id) => {
            const info = WEREWOLF_PRESET_LABELS[id];
            const active = settings.presetId === id;
            return (
              <button
                key={id}
                type="button"
                disabled={!isHost}
                onClick={() => onChange({ presetId: id })}
                className={`cursor-pointer rounded-2xl border p-2.5 text-left transition disabled:cursor-not-allowed ${
                  active
                    ? 'border-indigo-700 bg-indigo-950 text-white shadow-sm'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-indigo-300 disabled:opacity-55'
                }`}
              >
                <div className="text-xs font-black">{info.label}</div>
                <p
                  className={`mt-1 text-[10px] leading-snug ${
                    active ? 'text-indigo-200' : 'text-stone-500'
                  }`}
                >
                  {info.desc}
                </p>
              </button>
            );
          })}
        </div>
        {/* Deck preview chips */}
        <div className="mt-2.5 rounded-2xl border border-stone-200 bg-stone-50 p-2.5">
          <div className="mb-1.5 text-[10px] font-bold text-stone-500">
            牌組預覽（以 {effectivePlayers} 人局計，共 {previewDeck.length} 張）
          </div>
          <div className="flex flex-wrap gap-1.5">
            {previewDeck.map((rid, idx) => {
              const r = WEREWOLF_ROLES[rid];
              return (
                <span
                  key={`${rid}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-black text-stone-800"
                >
                  <span>{r.emoji}</span>
                  <span>{r.name}</span>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Night timer */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Moon className="h-3.5 w-3.5 text-indigo-500" /> 夜晚行動限時
          </span>
          <span className="font-black text-indigo-600">{settings.nightTimeSec} 秒</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {NIGHT_TIMES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ nightTimeSec: opt.value })}
              className={`cursor-pointer rounded-xl border px-2 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.nightTimeSec === opt.value
                  ? 'border-indigo-700 bg-indigo-700 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-indigo-300 disabled:opacity-55'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Discussion timer */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-500" /> 白天討論時間
          </span>
          <span className="font-black text-amber-600">
            {settings.discussionTimeSec / 60} 分鐘
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {DISCUSSION_TIMES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ discussionTimeSec: opt.value })}
              className={`cursor-pointer rounded-xl border px-2 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.discussionTimeSec === opt.value
                  ? 'border-amber-600 bg-amber-500 text-stone-950'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-300 disabled:opacity-55'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vote timer */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5 text-rose-500" /> 投票限時
          </span>
          <span className="font-black text-rose-600">{settings.voteTimeSec} 秒</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {VOTE_TIMES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ voteTimeSec: opt.value })}
              className={`cursor-pointer rounded-xl border px-2 py-2 text-xs font-black transition disabled:cursor-not-allowed ${
                settings.voteTimeSec === opt.value
                  ? 'border-rose-700 bg-rose-600 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-rose-300 disabled:opacity-55'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
