import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Trash2,
  Tv,
} from 'lucide-react';
import {
  buildYouTubeWatchUrl,
  extractYouTubeVideoId,
  NY_STREAM_CITY_PRESETS,
  type NyStreamChannel,
  type NyStreamEmbedHost,
  type NyStreamsConfig,
} from '../platform/nyStreams';
import { generateId } from '../platform/utils';

interface AdminNyStreamsPanelProps {
  config: NyStreamsConfig;
  firebaseConfigured: boolean;
  saving: boolean;
  savedNotice: boolean;
  error: string;
  onSave: (channels: NyStreamChannel[], embedHost: NyStreamEmbedHost) => void;
}

interface DraftChannelRow {
  id: string;
  name: string;
  urlInput: string;
  enabled: boolean;
}

function toDraftRows(channels: NyStreamChannel[]): DraftChannelRow[] {
  return channels.map((ch) => ({
    id: ch.id,
    name: ch.name,
    urlInput: ch.videoId ? buildYouTubeWatchUrl(ch.videoId) : '',
    enabled: ch.enabled,
  }));
}

export const AdminNyStreamsPanel: React.FC<AdminNyStreamsPanelProps> = ({
  config,
  firebaseConfigured,
  saving,
  savedNotice,
  error,
  onSave,
}) => {
  const [rows, setRows] = useState<DraftChannelRow[]>(() => toDraftRows(config.channels));
  const [embedHost, setEmbedHost] = useState<NyStreamEmbedHost>(
    () => config.embedHost ?? 'nocookie'
  );
  const [syncedUpdatedAt, setSyncedUpdatedAt] = useState<number>(config.updatedAt);
  const [dirty, setDirty] = useState(false);

  if (config.updatedAt !== syncedUpdatedAt) {
    setSyncedUpdatedAt(config.updatedAt);
    if (!dirty) {
      setRows(toDraftRows(config.channels));
      setEmbedHost(config.embedHost ?? 'nocookie');
    }
  }

  const updateRow = (id: string, patch: Partial<DraftChannelRow>) => {
    setDirty(true);
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRow = (name = '') => {
    setDirty(true);
    setRows((prev) => [
      ...prev,
      {
        id: generateId('nys'),
        name,
        urlInput: '',
        enabled: true,
      },
    ]);
  };

  const moveRow = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= rows.length) return;
    setDirty(true);
    setRows((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const removeRow = (id: string) => {
    setDirty(true);
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSave = () => {
    const payload: NyStreamChannel[] = rows
      .map((r, i) => ({
        id: r.id,
        name: r.name.trim() || `頻道 ${i + 1}`,
        videoId: extractYouTubeVideoId(r.urlInput) ?? '',
        enabled: r.enabled,
      }))
      .filter((ch) => ch.name || ch.videoId);
    setDirty(false);
    onSave(payload, embedHost);
  };

  const existingNames = new Set(rows.map((r) => r.name.trim()));

  return (
    <div className="rounded-3xl border-2 border-purple-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-black text-stone-900">
            <Tv className="h-4.5 w-4.5 text-purple-600" />
            跨年直播頻道管理
            <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-black text-purple-800">
              {rows.filter((r) => r.enabled && extractYouTubeVideoId(r.urlInput)).length} 台啟用中
            </span>
          </h2>
          <p className="mt-1 text-xs font-medium text-stone-600">
            可動態新增、改名、排序、啟停與刪除各縣市跨年 YouTube 直播頻道（支援貼上完整網址、`youtu.be`、`/live/` 或 11 碼影片 ID）。
            {firebaseConfigured
              ? '（同步寫入 Firebase RTDB appConfig/nyStreams）'
              : '（本機測試模式：儲存於 localStorage）'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {saving && (
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-1 text-[11px] font-bold text-purple-800">
              <Loader2 className="h-3 w-3 animate-spin" />
              儲存中...
            </span>
          )}
          {savedNotice && !saving && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
              <Check className="h-3 w-3" />
              已同步
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {/* YouTube embed host toggle */}
      <div className="mt-4 rounded-2xl border border-purple-100 bg-purple-50/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black text-stone-800">嵌入播放網域</div>
            <p className="mt-0.5 text-[11px] font-medium text-stone-500">
              切換後需點擊下方「儲存頻道清單」才會同步生效。
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-purple-200 bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setDirty(true);
                setEmbedHost('nocookie');
              }}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                embedHost === 'nocookie'
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:bg-purple-50'
              }`}
            >
              youtube-nocookie.com
            </button>
            <button
              type="button"
              onClick={() => {
                setDirty(true);
                setEmbedHost('standard');
              }}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                embedHost === 'standard'
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:bg-purple-50'
              }`}
            >
              www.youtube.com
            </button>
          </div>
        </div>
        <p className="mt-1.5 text-[10.5px] font-semibold text-purple-800/80">
          {embedHost === 'nocookie'
            ? '隱私強化模式：減少追蹤 Cookie，但不會讀取 Google 登入狀態（Premium 使用者可能仍會看到廣告）。'
            : '標準嵌入模式：允許瀏覽器帶入已登入的 YouTube Premium 身分（是否免廣告仍視各瀏覽器第三方 Cookie 設定而定）。'}
        </p>
      </div>

      {/* Quick-add city buttons */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-extrabold text-stone-500">快速新增：</span>
        {NY_STREAM_CITY_PRESETS.map((city) => {
          const added = existingNames.has(city);
          return (
            <button
              key={city}
              type="button"
              disabled={added}
              onClick={() => addRow(city)}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                added
                  ? 'cursor-default bg-stone-100 text-stone-400'
                  : 'cursor-pointer bg-purple-50 text-purple-700 ring-1 ring-purple-200 hover:bg-purple-100'
              }`}
            >
              ＋ {city}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => addRow('')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-stone-900 px-3 py-0.5 text-[11px] font-black text-white transition hover:bg-stone-800"
        >
          <Plus className="h-3 w-3" />
          自訂頻道
        </button>
      </div>

      {/* Channel list */}
      <div className="mt-4 space-y-2.5">
        {rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-xs font-semibold text-stone-500">
            尚未設定任何跨年直播頻道。點擊上方「＋ 彰化」或「＋ 自訂頻道」即可新增！
          </div>
        )}

        {rows.map((row, idx) => {
          const parsedId = extractYouTubeVideoId(row.urlInput);
          const hasInput = row.urlInput.trim().length > 0;
          return (
            <div
              key={row.id}
              className={`flex flex-col gap-2 rounded-2xl border p-3 sm:flex-row sm:items-center ${
                row.enabled ? 'border-purple-200 bg-purple-50/30' : 'border-stone-200 bg-stone-50 opacity-75'
              }`}
            >
              <div className="flex items-center gap-1 sm:flex-col">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveRow(idx, -1)}
                  title="上移"
                  className="cursor-pointer rounded-lg p-1 text-stone-500 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === rows.length - 1}
                  onClick={() => moveRow(idx, 1)}
                  title="下移"
                  className="cursor-pointer rounded-lg p-1 text-stone-500 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid flex-1 gap-2 sm:grid-cols-[140px_1fr]">
                <input
                  type="text"
                  maxLength={24}
                  value={row.name}
                  onChange={(e) => updateRow(row.id, { name: e.target.value })}
                  placeholder="頻道名稱（如：彰化）"
                  className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-900 outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200"
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={row.urlInput}
                      onChange={(e) => updateRow(row.id, { urlInput: e.target.value })}
                      placeholder="貼上 YouTube 直播網址或 11 碼影片 ID"
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 font-mono text-xs font-medium text-stone-900 outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200"
                    />
                    {parsedId && (
                      <a
                        href={buildYouTubeWatchUrl(parsedId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="在新分頁開啟測試"
                        className="inline-flex shrink-0 items-center rounded-xl border border-stone-200 bg-white p-1.5 text-stone-600 transition hover:bg-stone-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  {hasInput && (
                    <p
                      className={`text-[10px] font-bold ${
                        parsedId ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {parsedId ? `✅ 已解析 ID：${parsedId}` : '⚠️ 無法辨識為 YouTube 影片連結或 ID'}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => updateRow(row.id, { enabled: !row.enabled })}
                  className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-black transition ${
                    row.enabled
                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                      : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                  }`}
                >
                  {row.enabled ? '啟用中' : '已停用'}
                </button>
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  title="刪除頻道"
                  className="cursor-pointer rounded-xl p-1.5 text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
        <span className="text-[11px] font-semibold text-stone-500">
          {dirty ? '有尚未儲存的變更' : '提示：切換頻道後需點儲存才會同步給全站玩家'}
        </span>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-purple-600 px-4 py-2 text-xs font-black text-white shadow-sm transition hover:bg-purple-700 active:scale-[0.98] disabled:cursor-wait"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          儲存頻道清單
        </button>
      </div>
    </div>
  );
};
