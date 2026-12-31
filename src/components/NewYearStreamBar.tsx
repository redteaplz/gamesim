import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Minimize2,
  Sun,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeWatchUrl,
  loadPreferredNyChannelId,
  savePreferredNyChannelId,
  subscribeNyStreams,
  type NyStreamsConfig,
} from '../platform/nyStreams';
import { sfx } from '../platform/utils';
import { NewYearScheduleModal } from './NewYearScheduleModal';

type PlayerMode = 'closed' | 'open' | 'mini';

interface WakeLockControl {
  supported: boolean;
  enabled: boolean;
  active: boolean;
  onToggle: () => void;
}

interface NewYearStreamBarProps {
  /** Hint banner shown when player is inside an active Music Quiz match */
  isMusicQuizPlaying?: boolean;
  /** Optional Screen Wake Lock status/toggle rendered cleanly beside schedule button */
  wakeLockControl?: WakeLockControl;
}

/**
 * Collapsible, closable, multi-channel YouTube livestream bar for the New Year theme.
 * Mounted in RoomStageShell outside individual game views so switching games never cuts the stream.
 * - Default mode is `closed` (zero iframe bandwidth until user clicks to open).
 * - `open` shows horizontal channel switcher chips + 16:9 embed capped for mobile harmony.
 * - `mini` docks a slim corner-style mini player so users can keep watching countdowns while playing.
 * - `closed` fully unmounts the iframe to save battery and data.
 */
export const NewYearStreamBar: React.FC<NewYearStreamBarProps> = ({
  isMusicQuizPlaying = false,
  wakeLockControl,
}) => {
  const [config, setConfig] = useState<NyStreamsConfig>({ channels: [], updatedAt: 0 });
  const [mode, setMode] = useState<PlayerMode>('closed');
  const [muted, setMuted] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    loadPreferredNyChannelId()
  );
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const wakeLockBtn = wakeLockControl?.supported ? (
    <button
      type="button"
      onClick={() => {
        sfx.click();
        wakeLockControl.onToggle();
      }}
      title={
        wakeLockControl.enabled
          ? wakeLockControl.active
            ? '螢幕防休眠已啟用（點擊關閉）'
            : '已開啟螢幕防休眠，等待瀏覽器前景授權（點擊關閉）'
          : '點擊開啟螢幕防休眠（避免平板自動休眠斷線）'
      }
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-black transition active:scale-95 sm:text-[10.5px] ${
        wakeLockControl.enabled
          ? wakeLockControl.active
            ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50 hover:bg-emerald-500/35'
            : 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40 hover:bg-amber-500/30'
          : 'bg-white/10 text-amber-100/75 hover:bg-white/20'
      }`}
    >
      <Sun className={`h-3 w-3 ${wakeLockControl.active ? 'text-emerald-300' : ''}`} />
      <span className="hidden sm:inline">{wakeLockControl.enabled ? '常亮中' : '防休眠'}</span>
    </button>
  ) : null;

  useEffect(() => subscribeNyStreams(setConfig), []);

  const liveChannels = useMemo(
    () => config.channels.filter((ch) => ch.enabled && ch.videoId),
    [config.channels]
  );

  const activeChannel = useMemo(() => {
    if (liveChannels.length === 0) return null;
    return liveChannels.find((ch) => ch.id === selectedId) ?? liveChannels[0];
  }, [liveChannels, selectedId]);

  const handleSelectChannel = (id: string, openPlayer = false) => {
    sfx.click();
    setSelectedId(id);
    savePreferredNyChannelId(id);
    if (openPlayer) {
      setMode((m) => (m === 'closed' ? 'open' : m));
    }
  };

  if (liveChannels.length === 0 || !activeChannel) {
    return (
      <>
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#241634] via-[#3a1938] to-[#241634] px-3 py-1.5 text-amber-50 shadow-sm">
          <div className="flex min-w-0 items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="truncate text-[11px] font-black tracking-wide sm:text-xs">
              跨年晚會節目表
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {wakeLockBtn}
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setScheduleOpen(true);
              }}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[11px] font-black text-stone-950 shadow-xs transition hover:bg-amber-300 active:scale-95"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              查看節目表
            </button>
          </div>
        </div>
        <NewYearScheduleModal
          open={scheduleOpen}
          onClose={() => setScheduleOpen(false)}
          liveChannels={[]}
        />
      </>
    );
  }

  const embedUrl =
    mode === 'closed'
      ? ''
      : buildYouTubeEmbedUrl(activeChannel.videoId, muted, config.embedHost ?? 'nocookie');
  const watchUrl = buildYouTubeWatchUrl(activeChannel.videoId);

  if (mode === 'closed') {
    return (
      <>
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#241634] via-[#3a1938] to-[#241634] px-3 py-1.5 text-amber-50 shadow-sm">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-400" />
            <Tv className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="truncate text-[11px] font-black tracking-wide sm:text-xs">
              跨年直播
            </span>
            <span className="hidden truncate rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 sm:inline">
              {activeChannel.name}（共 {liveChannels.length} 台）
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {wakeLockBtn}
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setScheduleOpen(true);
              }}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-amber-300/45 bg-white/10 px-2.5 py-1 text-[11px] font-black text-amber-100 shadow-xs transition hover:bg-white/20 active:scale-95"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              節目表
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setMode('open');
              }}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[11px] font-black text-stone-950 shadow-xs transition hover:bg-amber-300 active:scale-95"
            >
              <ChevronDown className="h-3.5 w-3.5" />
              開啟直播
            </button>
          </div>
        </div>
        <NewYearScheduleModal
          open={scheduleOpen}
          onClose={() => setScheduleOpen(false)}
          liveChannels={liveChannels}
          activeChannelId={activeChannel.id}
          onSwitchChannel={(id) => handleSelectChannel(id, true)}
        />
      </>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-amber-400/55 bg-gradient-to-b from-[#1c1029] to-[#2b1530] text-amber-50 shadow-lg">
      {/* Header & controls */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-2.5 py-1.5 sm:px-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-500" />
          <span className="truncate text-[11px] font-black text-amber-200 sm:text-xs">
            📺 {activeChannel.name}
          </span>
          {isMusicQuizPlaying && (
            <span className="hidden shrink-0 rounded-full bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/40 md:inline">
              猜歌中，建議先靜音或關閉
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {wakeLockBtn}
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setScheduleOpen(true);
            }}
            title="查看跨年晚會節目表"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300/40 bg-amber-400/15 px-2 py-1 text-[10px] font-black text-amber-200 transition hover:bg-amber-400/25"
          >
            <CalendarDays className="h-3 w-3" />
            <span className="hidden sm:inline">節目表</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setMuted((m) => !m);
            }}
            title={muted ? '切換為有聲播放（會重新載入播放器）' : '靜音播放'}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-black transition ${
              muted
                ? 'bg-white/10 text-amber-100 hover:bg-white/20'
                : 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-500/35'
            }`}
          >
            {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
            <span className="hidden sm:inline">{muted ? '靜音' : '有聲'}</span>
          </button>

          {watchUrl && (
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="在 YouTube 開啟（若頻道禁止嵌入可使用）"
              className="inline-flex items-center rounded-lg bg-white/10 p-1 text-amber-100 transition hover:bg-white/20"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setMode((m) => (m === 'mini' ? 'open' : 'mini'));
            }}
            title={mode === 'mini' ? '展開畫面' : '縮小播放'}
            className="inline-flex cursor-pointer items-center gap-0.5 rounded-lg bg-white/10 px-1.5 py-1 text-[10px] font-black text-amber-100 transition hover:bg-white/20"
          >
            {mode === 'mini' ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <Minimize2 className="h-3 w-3" />
            )}
            <span className="hidden sm:inline">{mode === 'mini' ? '展開' : '縮小'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setMode('closed');
            }}
            title="關閉直播（停止載入與流量消耗）"
            className="inline-flex cursor-pointer items-center gap-0.5 rounded-lg bg-rose-500/25 px-1.5 py-1 text-[10px] font-black text-rose-100 transition hover:bg-rose-500/40"
          >
            <X className="h-3 w-3" />
            <span className="hidden sm:inline">關閉</span>
          </button>
        </div>
      </div>

      {/* Horizontal channel switcher chips */}
      {liveChannels.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 px-2.5 py-1.5 sm:px-3">
          {liveChannels.map((ch) => {
            const active = ch.id === activeChannel.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSelectChannel(ch.id)}
                className={`shrink-0 cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-black transition ${
                  active
                    ? 'bg-amber-400 text-stone-950 shadow-xs'
                    : 'bg-white/10 text-amber-100 hover:bg-white/20'
                }`}
              >
                {ch.name}
              </button>
            );
          })}
        </div>
      )}

      {isMusicQuizPlaying && (
        <div className="bg-amber-500/20 px-3 py-1 text-center text-[10px] font-bold text-amber-200 md:hidden">
          🎵 猜歌進行中，建議先靜音或關閉直播以免音訊衝突
        </div>
      )}

      {/* Embedded YouTube iframe (stays mounted across open <-> mini so stream does not stop) */}
      <div
        className={`relative mx-auto w-full bg-black transition-[max-width,height] duration-300 ${
          mode === 'mini'
            ? 'h-[112px] max-w-[210px] sm:h-[124px] sm:max-w-[230px]'
            : 'aspect-video max-h-[34vh] sm:max-h-[320px]'
        }`}
      >
        <iframe
          key={`${activeChannel.videoId}_${muted ? 'm' : 'u'}`}
          src={embedUrl}
          title={activeChannel.name}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full border-0"
        />
      </div>

      {/* Tiny collapse hint when open */}
      {mode === 'open' && (
        <div className="flex items-center justify-between px-3 py-1 text-[10px] font-semibold text-amber-100/70">
          <span>若頻道顯示無法嵌入，可點右上角外開按鈕直接前往 YouTube 觀看</span>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setMode('mini');
            }}
            className="ml-2 inline-flex shrink-0 cursor-pointer items-center gap-0.5 font-black text-amber-300 hover:text-amber-200"
          >
            <ChevronUp className="h-3 w-3" />
            收合
          </button>
        </div>
      )}
      <NewYearScheduleModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        liveChannels={liveChannels}
        activeChannelId={activeChannel.id}
        onSwitchChannel={(id) => handleSelectChannel(id, true)}
      />
    </div>
  );
};
