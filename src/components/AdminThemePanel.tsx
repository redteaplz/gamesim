import React, { useState } from 'react';
import { Check, ExternalLink, Gift, Loader2, Palette, Sparkles, Wrench } from 'lucide-react';
import { APP_THEMES, type AppThemeId } from '../platform/theme';
import type { MaintenanceConfig } from '../platform/maintenance';
import { CHRISTMAS_GIFTS } from './christmasDecorData';
import { NEWYEAR_FORTUNES } from './newYearDecorData';

interface AdminThemePanelProps {
  activeTheme: AppThemeId;
  maintenance: MaintenanceConfig;
  firebaseConfigured: boolean;
  saving: boolean;
  savedNotice: boolean;
  maintenanceSaving: boolean;
  maintenanceSavedNotice: boolean;
  maintenanceError: string;
  error: string;
  onSelectTheme: (theme: AppThemeId) => void;
  onSaveMaintenance: (enabled: boolean, message: string) => void;
}

export const AdminThemePanel: React.FC<AdminThemePanelProps> = ({
  activeTheme,
  maintenance,
  firebaseConfigured,
  saving,
  savedNotice,
  maintenanceSaving,
  maintenanceSavedNotice,
  maintenanceError,
  error,
  onSelectTheme,
  onSaveMaintenance,
}) => {
  const [draftMsg, setDraftMsg] = useState<string | null>(null);
  const shownMsg = draftMsg ?? maintenance.message;

  return (
    <div className="space-y-4">
      {/* Global Maintenance Mode Control */}
      <div
        className={`rounded-3xl border-2 p-4 shadow-sm sm:p-6 ${
          maintenance.enabled
            ? 'border-amber-400 bg-amber-50/70'
            : 'border-stone-200 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-black text-stone-900">
              <Wrench className="h-4.5 w-4.5 text-amber-600" />
              全站維修模式
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                  maintenance.enabled
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {maintenance.enabled ? '維修中' : '正常開放'}
              </span>
            </h2>
            <p className="mt-1 text-xs font-medium text-stone-600">
              開啟後，一般玩家從原本入口進入會看到「系統維修中」頁面；你仍可透過下方按鈕從管理員介面正常開啟遊戲（
              {firebaseConfigured
                ? '同步寫入 Firebase RTDB appConfig/maintenance'
                : '本機測試模式：儲存於 localStorage 並廣播給其他分頁'}
              ）。
            </p>
          </div>
          <div className="flex items-center gap-2">
            {maintenanceSaving && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                <Loader2 className="h-3 w-3 animate-spin" />
                套用中...
              </span>
            )}
            {maintenanceSavedNotice && !maintenanceSaving && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
                <Check className="h-3 w-3" />
                已更新
              </span>
            )}
          </div>
        </div>

        {maintenanceError && (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
            {maintenanceError}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1 block text-[11px] font-extrabold text-stone-700">
              維修公告訊息
            </label>
            <input
              type="text"
              value={shownMsg}
              onChange={(e) => setDraftMsg(e.target.value)}
              placeholder="我們正在進行系統更新與優化，請稍後再回來玩～"
              className="w-full rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-900 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={maintenanceSaving}
              onClick={() => {
                onSaveMaintenance(maintenance.enabled, shownMsg);
                setDraftMsg(null);
              }}
              className="cursor-pointer rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-black text-stone-700 transition hover:bg-stone-50 disabled:cursor-wait"
            >
              儲存公告
            </button>
            <button
              type="button"
              disabled={maintenanceSaving}
              onClick={() => {
                onSaveMaintenance(!maintenance.enabled, shownMsg);
                setDraftMsg(null);
              }}
              className={`cursor-pointer rounded-2xl px-4 py-2 text-xs font-black text-white shadow-sm transition active:scale-[0.98] disabled:cursor-wait ${
                maintenance.enabled
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {maintenance.enabled ? '關閉維修・恢復開放' : '開啟維修模式'}
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#/admin-play';
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-stone-900 px-4 py-2 text-xs font-black text-white shadow-sm transition hover:bg-stone-800 active:scale-[0.98]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              略過維修開啟遊戲
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-black text-stone-900">
              <Palette className="h-4.5 w-4.5 text-rose-500" />
              全站佈景主題設定
            </h2>
            <p className="mt-1 text-xs font-medium text-stone-500">
              切換後將即時套用至所有連線中的大廳與遊戲房間（
              {firebaseConfigured
                ? '同步寫入 Firebase RTDB appConfig/theme'
                : '本機測試模式：儲存於 localStorage 並廣播給其他分頁'}
              ）。
            </p>
          </div>

          <div className="flex items-center gap-2">
            {saving && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                <Loader2 className="h-3 w-3 animate-spin" />
                套用中...
              </span>
            )}
            {savedNotice && !saving && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
                <Check className="h-3 w-3" />
                已同步生效
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {APP_THEMES.map((t) => {
            const isSelected = activeTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={saving}
                onClick={() => onSelectTheme(t.id)}
                className={`group flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 text-left transition active:scale-[0.99] disabled:cursor-wait ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/40 shadow-md shadow-emerald-100'
                    : 'border-stone-200 bg-white hover:border-stone-300 hover:shadow-sm'
                }`}
              >
                {/* Mini Visual Preview Strip */}
                <div
                  className={`relative flex h-24 w-full items-center justify-between overflow-hidden bg-gradient-to-b px-5 ${t.previewClass}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/90 text-2xl shadow-sm ring-1 ring-black/5">
                      {t.emoji}
                    </span>
                    <div>
                      <div className="text-sm font-black text-white drop-shadow-xs">
                        {t.name}
                      </div>
                      <div className="font-mono text-[10px] font-bold text-white/80">
                        id: {t.id}
                      </div>
                    </div>
                  </div>
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-white shadow-sm">
                      <Check className="h-3.5 w-3.5" /> 使用中
                    </span>
                  ) : (
                    <span className="rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-bold text-stone-700 opacity-85 transition group-hover:opacity-100">
                      點選套用
                    </span>
                  )}
                </div>

                {/* Theme Details */}
                <div className="flex flex-1 flex-col gap-2.5 p-4">
                  <p className="text-xs leading-relaxed text-stone-600">
                    {t.description}
                  </p>
                  <ul className="space-y-1 text-[11px] font-semibold text-stone-700">
                    {t.highlights.map((h, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <Sparkles className="h-3 w-3 shrink-0 text-amber-500" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* New Year Fortune Pool Reference */}
      <div className="rounded-3xl border border-amber-300/80 bg-gradient-to-br from-amber-50/80 via-white to-rose-50/70 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-black text-rose-950">
          <span>🧧</span>
          跨年祈福籤筒一覽（{NEWYEAR_FORTUNES.length} 種）
        </div>
        <p className="mt-1 text-[11px] font-medium text-stone-600">
          啟用「跨年圍爐」主題後，大廳將移除中央大桌解放超大廣場（支援 30 人），並提供跨年倒數、放煙火、圍爐丟料、轉蛋商店與 2027 祈福抽籤：
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {NEWYEAR_FORTUNES.map((fortune) => (
            <div
              key={fortune.id}
              className={`rounded-2xl border px-3 py-2.5 ${fortune.badgeClass}`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-black">
                <span>{fortune.name}</span>
                <span className="rounded-md bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">
                  {Math.round(fortune.weight * 100)}%
                </span>
              </div>
              <div className="mt-1 text-[11px] font-medium opacity-85">
                {fortune.bubbleHint}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Christmas Tree Gift Pool Reference */}
      <div className="rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-rose-50/60 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-black text-emerald-950">
          <Gift className="h-4 w-4 text-rose-500" />
          聖誕樹下隨機禮物一覽（{CHRISTMAS_GIFTS.length} 種）
        </div>
        <p className="mt-1 text-[11px] font-medium text-stone-600">
          啟用「聖誕節慶」主題後，原本的點唱機將換成聖誕樹；點擊互動會先出現搖晃拆禮物動畫（0.95 秒），再隨機揭曉以下效果並持續 5 秒：
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {CHRISTMAS_GIFTS.map((gift) => (
            <div
              key={gift.id}
              className={`rounded-2xl border px-3 py-2.5 ${gift.badgeClass}`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-black">
                <span>{gift.name}</span>
                <span className="rounded-md bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">
                  {Math.round(gift.weight * 100)}%
                </span>
              </div>
              <div className="mt-1 text-[11px] font-medium opacity-85">
                {gift.bubbleHint}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
