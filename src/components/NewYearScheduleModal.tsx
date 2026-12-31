import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Play, Search, Table2, Clock, X } from 'lucide-react';
import type { NyStreamChannel } from '../platform/nyStreams';
import {
  findMatchingStreamChannelId,
  getTaiwanHourAndSlot,
  NY_SCHEDULE_SLOTS,
  NY_SCHEDULE_STAGES,
  type NyScheduleSlotKey,
} from './hotpot/newYearScheduleData';

interface NewYearScheduleModalProps {
  open: boolean;
  onClose: () => void;
  liveChannels: NyStreamChannel[];
  activeChannelId?: string | null;
  onSwitchChannel?: (channelId: string) => void;
}

type ViewMode = 'now' | 'grid';

export const NewYearScheduleModal: React.FC<NewYearScheduleModalProps> = ({
  open,
  onClose,
  liveChannels,
  activeChannelId = null,
  onSwitchChannel,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('now');
  const [nowInfo, setNowInfo] = useState(() => getTaiwanHourAndSlot());
  const [selectedSlot, setSelectedSlot] = useState<NyScheduleSlotKey>(
    () => getTaiwanHourAndSlot().slotKey
  );
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const latest = getTaiwanHourAndSlot();
    setNowInfo(latest);
    setSelectedSlot(latest.slotKey);
    const id = window.setInterval(() => {
      setNowInfo(getTaiwanHourAndSlot());
    }, 30_000);
    return () => window.clearInterval(id);
  }, [open]);

  const trimmedQuery = query.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    const hits: Array<{
      stageId: string;
      stageName: string;
      tv: string;
      channelNo?: string;
      slotKey: NyScheduleSlotKey;
      slotLabel: string;
      acts: Array<{ name: string; highlight?: boolean; matched: boolean }>;
      streamChannelId: string | null;
    }> = [];
    for (const stage of NY_SCHEDULE_STAGES) {
      const stageMatched =
        stage.name.toLowerCase().includes(trimmedQuery) ||
        stage.tv.toLowerCase().includes(trimmedQuery) ||
        (stage.channelNo ?? '').toLowerCase().includes(trimmedQuery);
      const streamChannelId = findMatchingStreamChannelId(stage, liveChannels);
      for (const slot of NY_SCHEDULE_SLOTS) {
        const acts = stage.slots[slot.key];
        if (!acts || acts.length === 0) continue;
        const anyActMatched = acts.some((a) => a.name.toLowerCase().includes(trimmedQuery));
        if (!stageMatched && !anyActMatched) continue;
        hits.push({
          stageId: stage.id,
          stageName: stage.name,
          tv: stage.tv,
          channelNo: stage.channelNo,
          slotKey: slot.key,
          slotLabel: slot.label,
          acts: acts.map((a) => ({
            ...a,
            matched: a.name.toLowerCase().includes(trimmedQuery),
          })),
          streamChannelId,
        });
      }
    }
    return hits;
  }, [trimmedQuery, liveChannels]);

  const activeSlotCards = useMemo(() => {
    return NY_SCHEDULE_STAGES.map((stage) => ({
      stage,
      acts: stage.slots[selectedSlot] ?? [],
      streamChannelId: findMatchingStreamChannelId(stage, liveChannels),
    })).filter((item) => item.acts.length > 0);
  }, [selectedSlot, liveChannels]);

  const twTimeText = `${String(nowInfo.hour).padStart(2, '0')}:${String(nowInfo.minute).padStart(2, '0')}`;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-amber-300/50 bg-gradient-to-b from-[#1e1129] via-[#170e22] to-[#120b1b] text-amber-50 shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
          >
            {/* Header */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-300/20 bg-gradient-to-r from-red-950/90 via-purple-950/85 to-amber-950/85 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <CalendarDays className="h-5 w-5 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-black tracking-wide text-amber-100 sm:text-base">
                    跨年晚會節目表
                  </h2>
                  <p className="text-[10.5px] font-bold text-amber-200/75">
                    台灣時間 {twTimeText}・
                    {nowInfo.isLiveWindow
                      ? `目前落在「${NY_SCHEDULE_SLOTS.find((s) => s.key === nowInfo.slotKey)?.label ?? ''}」`
                      : '尚未進入 19:00 晚會主時段'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-xl border border-white/15 bg-black/30 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('now')}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                      viewMode === 'now'
                        ? 'bg-amber-400 text-stone-950 shadow-2xs'
                        : 'text-amber-100/80 hover:bg-white/10'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    時段卡
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                      viewMode === 'grid'
                        ? 'bg-amber-400 text-stone-950 shadow-2xs'
                        : 'text-amber-100/80 hover:bg-white/10'
                    }`}
                  >
                    <Table2 className="h-3 w-3" />
                    完整表
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="關閉節目表"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-amber-100 transition hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Search bar + Time slot tabs */}
            <div className="shrink-0 space-y-2 border-b border-white/10 bg-black/25 px-3 py-2.5 sm:px-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-200/60" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜尋藝人、樂團、場地或頻道（例：八三夭、5566、A-Lin、告五人、溫流）"
                  className="w-full rounded-xl border border-amber-200/20 bg-white/10 py-1.5 pl-8 pr-8 text-xs font-bold text-white placeholder:text-amber-100/40 outline-none focus:border-amber-300/70 focus:bg-white/15"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-amber-100/60 hover:bg-white/15 hover:text-white"
                    aria-label="清除搜尋"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {!trimmedQuery && viewMode === 'now' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {NY_SCHEDULE_SLOTS.map((slot) => {
                    const active = selectedSlot === slot.key;
                    const isNow = nowInfo.isLiveWindow && nowInfo.slotKey === slot.key;
                    return (
                      <button
                        key={slot.key}
                        type="button"
                        onClick={() => setSelectedSlot(slot.key)}
                        className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black transition ${
                          active
                            ? 'bg-amber-400 text-stone-950 shadow-xs'
                            : 'bg-white/10 text-amber-100/90 hover:bg-white/20'
                        }`}
                      >
                        {isNow && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              active ? 'bg-rose-600' : 'bg-rose-400 animate-pulse'
                            }`}
                          />
                        )}
                        {slot.shortLabel}
                        {isNow && <span className="text-[9.5px] opacity-85">現在</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-auto p-3 sm:p-4">
              {trimmedQuery ? (
                searchResults.length === 0 ? (
                  <div className="py-12 text-center text-xs font-bold text-amber-100/55">
                    找不到符合「{query.trim()}」的演出場次或藝人。
                  </div>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {searchResults.map((hit) => {
                      const isCurrentCh = Boolean(
                        hit.streamChannelId && hit.streamChannelId === activeChannelId
                      );
                      return (
                        <div
                          key={`${hit.stageId}-${hit.slotKey}`}
                          className="flex flex-col justify-between gap-2 rounded-2xl border border-amber-300/25 bg-white/[0.06] p-3"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-xs font-black text-amber-200">
                                  {hit.stageName}
                                </div>
                                <div className="text-[10px] font-semibold text-amber-100/65">
                                  {hit.tv}
                                  {hit.channelNo ? `（${hit.channelNo} 台）` : ''}
                                </div>
                              </div>
                              <span className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-200 ring-1 ring-amber-300/35">
                                {hit.slotLabel}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {hit.acts.map((act) => (
                                <span
                                  key={act.name}
                                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                                    act.matched
                                      ? 'bg-amber-400 text-stone-950 ring-2 ring-amber-200'
                                      : act.highlight
                                        ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-300/45'
                                        : 'bg-white/10 text-stone-100'
                                  }`}
                                >
                                  {act.highlight ? '★ ' : ''}
                                  {act.name}
                                </span>
                              ))}
                            </div>
                          </div>
                          {hit.streamChannelId && onSwitchChannel && (
                            <button
                              type="button"
                              onClick={() => {
                                onSwitchChannel(hit.streamChannelId!);
                                onClose();
                              }}
                              className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-black transition ${
                                isCurrentCh
                                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                                  : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                              }`}
                            >
                              <Play className="h-3 w-3 fill-current" />
                              {isCurrentCh ? '目前播放中' : '切到這台'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : viewMode === 'now' ? (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {activeSlotCards.map(({ stage, acts, streamChannelId }) => {
                    const isCurrentCh = Boolean(
                      streamChannelId && streamChannelId === activeChannelId
                    );
                    return (
                      <div
                        key={stage.id}
                        className={`flex flex-col justify-between gap-2 rounded-2xl border p-3 transition ${
                          isCurrentCh
                            ? 'border-amber-300/80 bg-amber-500/12 shadow-[0_0_20px_rgba(251,191,36,0.12)]'
                            : 'border-white/12 bg-white/[0.05]'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-black text-amber-200">
                                {stage.name}
                              </h3>
                              <p className="text-[10.5px] font-semibold text-amber-100/65">
                                {stage.tv}
                              </p>
                            </div>
                            {stage.channelNo && (
                              <span className="shrink-0 rounded-lg bg-white/10 px-2 py-0.5 font-mono text-[10px] font-black text-amber-200">
                                {stage.channelNo}台
                              </span>
                            )}
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {acts.map((act) => (
                              <span
                                key={act.name}
                                className={`rounded-lg px-2 py-0.5 text-[11.5px] font-bold ${
                                  act.highlight
                                    ? 'bg-rose-500/30 text-rose-100 ring-1 ring-rose-300/60'
                                    : 'bg-white/10 text-stone-100'
                                }`}
                              >
                                {act.highlight ? '★ ' : ''}
                                {act.name}
                              </span>
                            ))}
                          </div>
                        </div>

                        {streamChannelId && onSwitchChannel && (
                          <button
                            type="button"
                            onClick={() => {
                              onSwitchChannel(streamChannelId);
                              onClose();
                            }}
                            className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-black transition ${
                              isCurrentCh
                                ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                                : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                            }`}
                          >
                            <Play className="h-3 w-3 fill-current" />
                            {isCurrentCh ? '目前播放中' : '切到這台'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-white/15">
                  <table className="min-w-[980px] w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="bg-purple-950/90 text-amber-200">
                        <th className="sticky left-0 z-20 min-w-[70px] border-b border-r border-white/15 bg-purple-950 px-2.5 py-2 font-black">
                          時段
                        </th>
                        {NY_SCHEDULE_STAGES.map((stage) => {
                          const streamChannelId = findMatchingStreamChannelId(stage, liveChannels);
                          return (
                            <th
                              key={stage.id}
                              className="min-w-[108px] border-b border-r border-white/10 px-2 py-2 align-top"
                            >
                              <div className="font-black text-amber-100">{stage.name}</div>
                              <div className="mt-0.5 text-[9.5px] font-semibold leading-tight text-amber-100/65">
                                {stage.tv}
                              </div>
                              {stage.channelNo && (
                                <div className="mt-0.5 font-mono text-[9.5px] font-black text-amber-300">
                                  {stage.channelNo} 台
                                </div>
                              )}
                              {streamChannelId && onSwitchChannel && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSwitchChannel(streamChannelId);
                                    onClose();
                                  }}
                                  className="mt-1 inline-flex cursor-pointer items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[9.5px] font-black text-stone-950 hover:bg-amber-300"
                                >
                                  <Play className="h-2.5 w-2.5 fill-current" />
                                  看這台
                                </button>
                              )}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {NY_SCHEDULE_SLOTS.map((slot) => {
                        const isNow = nowInfo.isLiveWindow && nowInfo.slotKey === slot.key;
                        return (
                          <tr
                            key={slot.key}
                            className={isNow ? 'bg-amber-400/12' : 'odd:bg-white/[0.02]'}
                          >
                            <td
                              className={`sticky left-0 z-10 border-b border-r border-white/15 px-2.5 py-2 align-top font-black whitespace-nowrap ${
                                isNow
                                  ? 'bg-amber-500/25 text-amber-200'
                                  : 'bg-[#1a1026] text-amber-100/80'
                              }`}
                            >
                              {slot.shortLabel}
                              {isNow && (
                                <div className="mt-0.5 text-[9px] font-black text-rose-300">
                                  ● 現在
                                </div>
                              )}
                            </td>
                            {NY_SCHEDULE_STAGES.map((stage) => {
                              const acts = stage.slots[slot.key] ?? [];
                              return (
                                <td
                                  key={stage.id}
                                  className="border-b border-r border-white/10 px-2 py-1.5 align-top"
                                >
                                  {acts.length === 0 ? (
                                    <span className="text-white/20">—</span>
                                  ) : (
                                    <div className="space-y-0.5">
                                      {acts.map((act) => (
                                        <div
                                          key={act.name}
                                          className={`leading-snug ${
                                            act.highlight
                                              ? 'font-black text-rose-300'
                                              : 'font-semibold text-stone-100'
                                          }`}
                                        >
                                          {act.highlight ? '★' : ''}
                                          {act.name}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer legend */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/30 px-4 py-2 text-[10px] font-semibold text-amber-100/60">
              <span>★ 標記為原表紅字焦點／壓軸藝人；演出順序與實際時間仍以各場現場轉播為準。</span>
              <span>資料依整理表建置（12 場晚會）</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
