import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Download,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  loadPresetPlaylist,
  PRESET_PLAYLISTS,
  searchItunesTracks,
} from './itunesApi';
import { getTrackSignature } from './matching';
import type { MusicTrack } from './types';

interface PlaylistEditorModalProps {
  open: boolean;
  playlistName?: string;
  tracks: MusicTrack[];
  onClose: () => void;
  onSave: (tracks: MusicTrack[]) => void;
}

export const PlaylistEditorModal: React.FC<PlaylistEditorModalProps> = ({
  open,
  playlistName,
  tracks,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<MusicTrack[]>(tracks);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MusicTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingPresetId, setLoadingPresetId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'search' | 'list'>('search');

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
  };

  useEffect(() => {
    if (open) {
      setDraft(tracks.map((t) => ({ ...t, aliases: t.aliases ? [...t.aliases] : [] })));
      setError('');
      setTab(tracks.length === 0 ? 'search' : 'list');
    } else {
      stopPreview();
    }
  }, [open, tracks]);

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, []);

  const togglePreview = (track: MusicTrack) => {
    if (playingId === track.id) {
      stopPreview();
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.volume = 0.7;
      audioRef.current.onended = () => setPlayingId(null);
    }
    audioRef.current.src = track.previewUrl;
    audioRef.current.play().catch(() => {
      setError('瀏覽器無法播放此預覽音檔');
      setPlayingId(null);
    });
    setPlayingId(track.id);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setError('');
    setSearching(true);
    try {
      const found = await searchItunesTracks(query.trim(), 16);
      setResults(found);
      if (found.length === 0) {
        setError(`找不到「${query.trim()}」的試聽歌曲，請換個關鍵字試試`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '搜尋歌曲失敗');
    } finally {
      setSearching(false);
    }
  };

  const handleLoadPreset = async (presetId: string) => {
    setError('');
    setLoadingPresetId(presetId);
    try {
      const presetTracks = await loadPresetPlaylist(presetId);
      if (presetTracks.length === 0) {
        setError('載入預設歌單失敗，請檢查網路連線');
      } else {
        setDraft(presetTracks);
        setTab('list');
      }
    } catch {
      setError('載入預設歌單失敗');
    } finally {
      setLoadingPresetId(null);
    }
  };

  const draftIds = new Set(draft.map((t) => t.id));
  const draftSigs = new Set(draft.map((t) => getTrackSignature(t)));

  const isTrackInDraft = (track: MusicTrack) =>
    draftIds.has(track.id) || draftSigs.has(getTrackSignature(track));

  const addTrack = (track: MusicTrack) => {
    if (isTrackInDraft(track)) return;
    setDraft((prev) => [...prev, { ...track, aliases: track.aliases || [] }]);
  };

  const removeTrack = (id: string) => {
    setDraft((prev) => prev.filter((t) => t.id !== id));
    if (playingId === id) stopPreview();
  };

  const updateAliases = (id: string, raw: string) => {
    const aliases = raw
      .split(/[,，、]/)
      .map((s) => s.trim())
      .filter(Boolean);
    setDraft((prev) =>
      prev.map((t) => (t.id === id ? { ...t, aliases } : t))
    );
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'music-quiz-playlist.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      setError('匯入檔案過大（上限 500 KB）');
      e.target.value = '';
      return;
    }
    const isSafeHttpsUrl = (url: string): boolean => {
      try {
        const parsed = new URL(url);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    };
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new Error('JSON 必須是非空的歌曲陣列');
        }
        if (parsed.length > 200) {
          throw new Error('單次匯入歌曲數量不可超過 200 首');
        }
        const normalized: MusicTrack[] = parsed.map((item, idx) => {
          if (
            !item ||
            typeof item.trackName !== 'string' ||
            typeof item.artistName !== 'string' ||
            typeof item.previewUrl !== 'string'
          ) {
            throw new Error(
              `第 ${idx + 1} 首格式不正確（需包含 trackName、artistName、previewUrl）`
            );
          }
          if (!isSafeHttpsUrl(item.previewUrl)) {
            throw new Error(`第 ${idx + 1} 首的試聽網址必須為安全的 https:// 連結`);
          }
          const safeArtwork =
            typeof item.artworkUrl === 'string' && isSafeHttpsUrl(item.artworkUrl)
              ? item.artworkUrl
              : undefined;
          return {
            id: (typeof item.id === 'string' ? item.id : `imp_${idx}_${Date.now()}`).slice(0, 64),
            trackName: item.trackName.trim().slice(0, 120),
            artistName: item.artistName.trim().slice(0, 120),
            previewUrl: item.previewUrl.trim(),
            ...(safeArtwork ? { artworkUrl: safeArtwork } : {}),
            aliases: Array.isArray(item.aliases)
              ? item.aliases.map((a: unknown) => String(a).trim().slice(0, 60)).filter(Boolean).slice(0, 12)
              : [],
          };
        });
        setDraft(normalized);
        setTab('list');
        setError('');
      } catch (err) {
        setError(err instanceof Error ? err.message : '匯入失敗');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSave = () => {
    if (draft.length === 0) {
      setError('歌單至少需要加入 1 首歌曲');
      return;
    }
    stopPreview();
    onSave(draft);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-stone-900/55 p-3 backdrop-blur-sm sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
                  <Music className="h-5 w-5 text-violet-500" />
                  線上搜歌與自訂歌單{playlistName ? `｜${playlistName}` : ''}
                </h2>
                <p className="text-xs text-stone-500">
                  使用 iTunes 免費 30 秒試聽音源，可搜尋任何歌手或歌名加入歌單
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopPreview();
                  onClose();
                }}
                className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs + Preset Quick Loaders */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50/80 px-5 py-2.5 sm:px-6">
              <div className="inline-flex rounded-xl bg-stone-200/80 p-1">
                <button
                  type="button"
                  onClick={() => setTab('search')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    tab === 'search'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  🔍 線上搜歌
                </button>
                <button
                  type="button"
                  onClick={() => setTab('list')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    tab === 'list'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  🎵 已選歌單（{draft.length} 首）
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_PLAYLISTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={loadingPresetId !== null}
                    onClick={() => void handleLoadPreset(p.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-600 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-50"
                  >
                    {loadingPresetId === p.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <span>{p.icon}</span>
                    )}
                    載入{p.name}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="mx-5 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 sm:mx-6">
                {error}
              </div>
            )}

            {/* Main Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {tab === 'search' ? (
                <div className="space-y-4">
                  <form onSubmit={(e) => void handleSearch(e)} className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="輸入歌手或歌名（例：周杰倫、YOASOBI、Taylor Swift、告五人）"
                        className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-4 text-sm font-semibold text-stone-900 outline-none focus:border-violet-400 focus:bg-white focus:ring-2 focus:ring-violet-100"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={searching || !query.trim()}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                    >
                      {searching ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      搜尋
                    </button>
                  </form>

                  {/* Search Quick Chips */}
                  {results.length === 0 && !searching && (
                    <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 p-6 text-center">
                      <p className="text-xs font-bold text-stone-500">
                        試試看搜尋熱門歌手快速挑歌：
                      </p>
                      <div className="mt-3 flex flex-wrap justify-center gap-2">
                        {[
                          '周杰倫',
                          '五月天',
                          'YOASOBI',
                          '告五人',
                          'Taylor Swift',
                          'NewJeans',
                          '米津玄師',
                        ].map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => {
                              setQuery(kw);
                              setSearching(true);
                              setError('');
                              void searchItunesTracks(kw, 16)
                                .then(setResults)
                                .catch(() => setError('搜尋失敗'))
                                .finally(() => setSearching(false));
                            }}
                            className="rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-bold text-stone-700 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                          >
                            {kw}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Search Results */}
                  <div className="space-y-2">
                    {results.map((track) => {
                      const isAdded = isTrackInDraft(track);
                      const isPlaying = playingId === track.id;
                      return (
                        <div
                          key={track.id}
                          className="flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-white p-2.5 transition hover:border-violet-200"
                        >
                          {track.artworkUrl ? (
                            <img
                              src={track.artworkUrl}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-xs"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-lg">
                              🎵
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-extrabold text-stone-900">
                              {track.trackName}
                            </div>
                            <div className="truncate text-xs font-medium text-stone-500">
                              {track.artistName}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => togglePreview(track)}
                            title={isPlaying ? '停止試聽' : '試聽 30 秒'}
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                              isPlaying
                                ? 'border-violet-500 bg-violet-500 text-white'
                                : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-violet-50 hover:text-violet-700'
                            }`}
                          >
                            {isPlaying ? (
                              <Pause className="h-4 w-4" />
                            ) : (
                              <Play className="h-4 w-4 fill-current" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isAdded}
                            onClick={() => addTrack(track)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                              isAdded
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-stone-900 text-white hover:bg-stone-800'
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="h-3.5 w-3.5" /> 已加入
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" /> 加入
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50">
                      <Upload className="h-3.5 w-3.5" /> 匯入 JSON
                      <input
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={handleImport}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={draft.length === 0}
                      onClick={handleExport}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" /> 匯出 JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('search')}
                      className="ml-auto inline-flex items-center gap-1 rounded-xl bg-violet-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-violet-600"
                    >
                      <Plus className="h-3.5 w-3.5" /> 繼續搜歌新增
                    </button>
                  </div>

                  {draft.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50/70 p-8 text-center text-xs font-semibold text-stone-500">
                      目前歌單是空的，請切換到「線上搜歌」或點擊上方載入預設歌單！
                    </div>
                  ) : (
                    draft.map((track, idx) => {
                      const isPlaying = playingId === track.id;
                      return (
                        <div
                          key={track.id}
                          className="rounded-2xl border border-stone-200/80 bg-stone-50/50 p-3"
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-xs font-black text-violet-700">
                              {idx + 1}
                            </span>
                            {track.artworkUrl ? (
                              <img
                                src={track.artworkUrl}
                                alt=""
                                className="h-10 w-10 shrink-0 rounded-xl object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100">
                                🎵
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-extrabold text-stone-900">
                                {track.trackName}
                              </div>
                              <div className="truncate text-xs font-medium text-stone-500">
                                {track.artistName}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => togglePreview(track)}
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition ${
                                isPlaying
                                  ? 'border-violet-500 bg-violet-500 text-white'
                                  : 'border-stone-200 bg-white text-stone-700 hover:bg-violet-50'
                              }`}
                            >
                              {isPlaying ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5 fill-current" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeTrack(track.id)}
                              className="rounded-xl p-2 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                              title="移除歌曲"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <input
                            type="text"
                            defaultValue={(track.aliases || []).join(', ')}
                            onBlur={(e) => updateAliases(track.id, e.target.value)}
                            placeholder="選填：額外可接受別名，以逗號分隔（例：Idol, 偶像）"
                            className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-700 outline-none focus:border-violet-400"
                          />
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-stone-100 bg-stone-50/70 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => {
                  stopPreview();
                  onClose();
                }}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-stone-600 transition hover:bg-stone-200/70"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-105"
              >
                儲存並套用歌單（{draft.length} 首）
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
