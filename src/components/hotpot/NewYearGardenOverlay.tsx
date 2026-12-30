import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { estimateWalkWaitMs } from '../../platform/roomGeometry';
import type { GardenPlotActionResult, GardenPlotRecord, NyBuffState, PlayerState } from '../../platform/types';
import { sfx } from '../../platform/utils';
import { GARDEN_PLOT_COUNT, getGardenBedRect, getGardenCampfirePos, getGardenPlotRects, getGardenPondMetrics, getGardenTrashPos } from '../../stage/pixi/drawGarden';
import type { GardenVisualState } from '../../stage/pixi/types';
import { getIngredientById, pickIngredientBySource, type HotpotIngredientDef } from './hotpotData';

const GARDEN_GROW_MS = 4000;
const GARDEN_WATER_BOOST_MS = 650;

interface NewYearGardenOverlayProps {
  playersInGarden: PlayerState[];
  currentUserId: string;
  carriedIngredient: HotpotIngredientDef | null;
  collectedDreamIds?: string[];
  nyBuff?: NyBuffState | null;
  gardenPlots?: Record<string, GardenPlotRecord | null> | null;
  getNow?: () => number;
  onGardenPlotAction?: (
    plotIndex: number,
    action: 'plant' | 'water' | 'harvest',
    options?: { cropId?: string; growMs?: number; waterBoostMs?: number }
  ) => Promise<GardenPlotActionResult>;
  onAcquireIngredient: (
    ingredient: HotpotIngredientDef,
    pos?: { x: number; y: number }
  ) => void;
  onDiscardIngredient?: (standPos?: { x: number; y: number }) => void;
  onReturnToPlaza: () => void;
  onWalkTo?: (xPct: number, yPct: number) => void;
  getLivePlayerPos?: () => { x: number; y: number } | null;
  walkCancelTick?: number;
  interactionLocked?: boolean;
  onLockedInteract?: () => void;
  onFishStateChange?: (fish: 'waiting' | 'bite' | null, standPos?: { x: number; y: number }) => void;
  onGardenStateChange?: (state: GardenVisualState) => void;
  onGardenBurst?: (xPct: number, yPct: number, kind: 'plant' | 'harvest' | 'fish' | 'box') => void;
  onGardenPlotAnim?: (
    plotIdx: number,
    kind: 'plant' | 'water' | 'harvest',
    cropId?: string | null
  ) => void;
  onCampfireDance?: (pos: { x: number; y: number }) => void;
}

export const NewYearGardenOverlay: React.FC<NewYearGardenOverlayProps> = ({
  playersInGarden,
  currentUserId,
  carriedIngredient,
  collectedDreamIds = [],
  nyBuff = null,
  gardenPlots = null,
  getNow,
  onGardenPlotAction,
  onAcquireIngredient,
  onDiscardIngredient,
  onReturnToPlaza: _onReturnToPlaza,
  onWalkTo,
  getLivePlayerPos,
  walkCancelTick = 0,
  interactionLocked = false,
  onLockedInteract,
  onFishStateChange,
  onGardenStateChange,
  onGardenBurst,
  onGardenPlotAnim,
  onCampfireDance,
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 800, h: 520 });
  const [fishState, setFishState] = useState<'idle' | 'waiting' | 'bite'>('idle');
  const [notice, setNotice] = useState<string>('');
  const [nowMs, setNowMs] = useState(() => (getNow ? getNow() : Date.now()));
  const [pendingPlotIdx, setPendingPlotIdx] = useState<number | null>(null);
  const fishTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const pendingActionTimerRef = useRef<number | null>(null);
  const prevPlotsRef = useRef<Array<GardenPlotRecord | null>>(
    Array.from({ length: GARDEN_PLOT_COUNT }, () => null)
  );
  const initializedPlotsRef = useRef(false);
  const getNowRef = useRef<() => number>(getNow ?? Date.now);
  const collectedDreamIdsRef = useRef<string[]>(collectedDreamIds);
  const carriedIngredientRef = useRef<HotpotIngredientDef | null>(carriedIngredient);
  const nyBuffRef = useRef(nyBuff);
  const fishStateRef = useRef<'idle' | 'waiting' | 'bite'>('idle');
  const localHarvestedPlotRef = useRef<Set<number>>(new Set());
  const lastGardenEmitKeyRef = useRef<string>('');
  const prevWalkCancelTickRef = useRef<number>(walkCancelTick);
  const onFishStateChangeRef = useRef(onFishStateChange);
  const onGardenBurstRef = useRef(onGardenBurst);
  const onGardenPlotAnimRef = useRef(onGardenPlotAnim);
  useEffect(() => {
    getNowRef.current = getNow ?? Date.now;
  }, [getNow]);
  useEffect(() => {
    collectedDreamIdsRef.current = collectedDreamIds;
  }, [collectedDreamIds]);
  useEffect(() => {
    carriedIngredientRef.current = carriedIngredient;
  }, [carriedIngredient]);
  useEffect(() => {
    nyBuffRef.current = nyBuff;
  }, [nyBuff]);
  useEffect(() => {
    fishStateRef.current = fishState;
  }, [fishState]);
  useEffect(() => {
    onFishStateChangeRef.current = onFishStateChange;
  }, [onFishStateChange]);
  useEffect(() => {
    onGardenBurstRef.current = onGardenBurst;
  }, [onGardenBurst]);
  useEffect(() => {
    onGardenPlotAnimRef.current = onGardenPlotAnim;
  }, [onGardenPlotAnim]);

  const setFishStateSynced = (next: 'idle' | 'waiting' | 'bite') => {
    fishStateRef.current = next;
    setFishState(next);
  };

  const cancelFishingLocal = () => {
    if (fishTimerRef.current !== null) {
      window.clearTimeout(fishTimerRef.current);
      fishTimerRef.current = null;
    }
    if (fishStateRef.current !== 'idle') {
      setFishStateSynced('idle');
    }
  };

  const cancelPendingWalkAction = () => {
    if (pendingActionTimerRef.current !== null) {
      window.clearTimeout(pendingActionTimerRef.current);
      pendingActionTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (walkCancelTick > prevWalkCancelTickRef.current) {
      prevWalkCancelTickRef.current = walkCancelTick;
      cancelPendingWalkAction();
      // Only clear local fishing timers/UI; the caller's move pose already carries fish: null
      // so emitting onFishStateChange here would overwrite the new walk destination with stale coords.
      cancelFishingLocal();
    } else {
      prevWalkCancelTickRef.current = walkCancelTick;
    }
  }, [walkCancelTick]);

  const plots = useMemo(() => {
    return Array.from({ length: GARDEN_PLOT_COUNT }, (_, idx) => {
      const rec = gardenPlots?.[String(idx)] ?? null;
      if (!rec || rec.status === 'empty' || !rec.cropId) {
        return {
          status: 'empty' as const,
          readyAt: 0,
          crop: null as HotpotIngredientDef | null,
          t: rec?.t ?? 0,
        };
      }
      const crop = getIngredientById(rec.cropId);
      const readyAt = typeof rec.readyAt === 'number' ? rec.readyAt : 0;
      const isMature = rec.status === 'ready' || (rec.status === 'growing' && nowMs >= readyAt);
      return {
        status: (isMature ? 'ready' : 'growing') as 'growing' | 'ready',
        readyAt,
        crop,
        t: rec.t ?? 0,
      };
    });
  }, [gardenPlots, nowMs]);
  const plotsRef = useRef(plots);
  useEffect(() => {
    plotsRef.current = plots;
  }, [plots]);

  const pondMetrics = useMemo(
    () => getGardenPondMetrics(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );
  const bedRect = useMemo(
    () => getGardenBedRect(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );
  const trashPos = useMemo(
    () => getGardenTrashPos(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );
  const plotRects = useMemo(
    () => getGardenPlotRects(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );

  useEffect(() => {
    if (!initializedPlotsRef.current) {
      for (let idx = 0; idx < GARDEN_PLOT_COUNT; idx++) {
        prevPlotsRef.current[idx] = gardenPlots?.[String(idx)] ?? null;
      }
      initializedPlotsRef.current = true;
      return;
    }

    for (let idx = 0; idx < GARDEN_PLOT_COUNT; idx++) {
      const prev = prevPlotsRef.current[idx];
      const cur = gardenPlots?.[String(idx)] ?? null;
      if (!cur || cur.t === prev?.t) continue;

      const r = plotRects[idx];
      const plotXPct = r ? (r.cx / stageSize.w) * 100 : (bedRect.cx / stageSize.w) * 100;
      const plotYPct = r ? (r.cy / stageSize.h) * 100 : (bedRect.cy / stageSize.h) * 100;

      if ((!prev || prev.status === 'empty') && cur.status === 'growing') {
        onGardenBurstRef.current?.(plotXPct, plotYPct, 'plant');
        onGardenPlotAnimRef.current?.(idx, 'plant', cur.cropId);
      } else if (
        prev?.status === 'growing' &&
        cur.status === 'growing' &&
        typeof prev.readyAt === 'number' &&
        typeof cur.readyAt === 'number' &&
        cur.readyAt < prev.readyAt - 100
      ) {
        onGardenPlotAnimRef.current?.(idx, 'water', cur.cropId);
      } else if (prev && prev.status !== 'empty' && cur.status === 'empty') {
        if (localHarvestedPlotRef.current.has(idx) || cur.harvestedBy === currentUserId) {
          localHarvestedPlotRef.current.delete(idx);
          onGardenBurstRef.current?.(plotXPct, plotYPct, 'harvest');
        } else {
          onGardenBurstRef.current?.(plotXPct, plotYPct, 'harvest');
          onGardenPlotAnimRef.current?.(idx, 'harvest', prev.cropId);
        }
      }
      prevPlotsRef.current[idx] = cur;
    }
  }, [gardenPlots, plotRects, bedRect, stageSize.w, stageSize.h, currentUserId]);

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      setStageSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 2400);
  };

  const getLivePlayerPosRef = useRef(getLivePlayerPos);
  useEffect(() => {
    getLivePlayerPosRef.current = getLivePlayerPos;
  }, [getLivePlayerPos]);

  const runAfterWalk = (
    targetX: number,
    targetY: number,
    action: () => void | Promise<void>,
    walkHint?: string,
    options?: { arrivalRadius?: number; minMaxWaitMs?: number }
  ) => {
    const arrivalRadius = options?.arrivalRadius ?? 4.5;
    cancelPendingWalkAction();
    const livePos = getLivePlayerPosRef.current?.();
    const me = playersInGarden.find((p) => p.id === currentUserId);
    const curX = livePos?.x ?? me?.pos?.x ?? null;
    const curY = livePos?.y ?? me?.pos?.y ?? null;
    const dist =
      curX !== null && curY !== null ? Math.hypot(targetX - curX, targetY - curY) : Infinity;

    if (!onWalkTo || dist <= arrivalRadius) {
      void action();
      return;
    }

    onWalkTo(targetX, targetY);
    if (walkHint) showNotice(walkHint);

    // Poll actual rendered PixiJS position so fishing/trash/plot/campfire never trigger prematurely
    const walkStartedAt = Date.now();
    const fallbackWait =
      curX !== null && curY !== null
        ? estimateWalkWaitMs(curX, curY, targetX, targetY, { openPlaza: true, maxMs: 7500 })
        : 2200;
    const maxWaitMs = Math.max(options?.minMaxWaitMs ?? 4000, fallbackWait + 3200);

    const checkArrival = () => {
      const pos = getLivePlayerPosRef.current?.();
      if (pos) {
        const d = Math.hypot(targetX - pos.x, targetY - pos.y);
        if (d <= arrivalRadius) {
          pendingActionTimerRef.current = null;
          void action();
          return;
        }
        if (Date.now() - walkStartedAt >= maxWaitMs) {
          pendingActionTimerRef.current = null;
          if (d <= Math.max(10, arrivalRadius + 4)) {
            void action();
          }
          return;
        }
        pendingActionTimerRef.current = window.setTimeout(checkArrival, 80);
        return;
      }
      if (Date.now() - walkStartedAt >= fallbackWait) {
        pendingActionTimerRef.current = null;
        void action();
        return;
      }
      pendingActionTimerRef.current = window.setTimeout(checkArrival, 80);
    };
    pendingActionTimerRef.current = window.setTimeout(checkArrival, 120);
  };

  useEffect(() => {
    if (!onGardenStateChange) return;
    const visualPlots = plots.map((p) => {
      if (p.status === 'growing') {
        const elapsed = GARDEN_GROW_MS - Math.max(0, p.readyAt - nowMs);
        return {
          status: 'growing' as const,
          progress: Math.max(0.05, Math.min(0.99, elapsed / GARDEN_GROW_MS)),
          cropId: p.crop?.id ?? null,
        };
      }
      return {
        status: p.status,
        progress: p.status === 'ready' ? 1 : 0,
        cropId: p.crop?.id ?? null,
      };
    });
    const pondFallbackX = Math.min(92, ((pondMetrics.cx + pondMetrics.rx * 0.92 + 12) / stageSize.w) * 100);
    const pondFallbackY = Math.min(88, (pondMetrics.cy / stageSize.h) * 100 + 4);
    const activeFishers: Array<{
      id: string;
      xPct: number;
      yPct: number;
      state: 'waiting' | 'bite';
    }> = [];
    for (const p of playersInGarden) {
      const fState = p.id === currentUserId ? (fishState === 'idle' ? null : fishState) : (p.pos?.fish ?? null);
      if (fState === 'waiting' || fState === 'bite') {
        activeFishers.push({
          id: p.id,
          xPct: typeof p.pos?.x === 'number' ? p.pos.x : pondFallbackX,
          yPct: typeof p.pos?.y === 'number' ? p.pos.y : pondFallbackY,
          state: fState,
        });
      }
    }
    if (
      (fishState === 'waiting' || fishState === 'bite') &&
      !activeFishers.some((f) => f.id === currentUserId)
    ) {
      activeFishers.push({
        id: currentUserId,
        xPct: pondFallbackX,
        yPct: pondFallbackY,
        state: fishState,
      });
    }
    const fisherKey = activeFishers
      .map((f) => `${f.id}:${f.state}:${Math.round(f.xPct)}:${Math.round(f.yPct)}`)
      .join('|');
    const emitKey = `${fishState}#${fisherKey}#${visualPlots
      .map((vp) => `${vp.status}:${vp.cropId ?? ''}:${Math.round(vp.progress * 10)}`)
      .join(',')}`;
    if (emitKey === lastGardenEmitKeyRef.current) return;
    lastGardenEmitKeyRef.current = emitKey;
    onGardenStateChange({
      plots: visualPlots,
      fishState,
      activeFishers,
      boxCooldownPct: 0,
    });
  }, [
    plots,
    fishState,
    playersInGarden,
    currentUserId,
    pondMetrics.cx,
    pondMetrics.cy,
    pondMetrics.rx,
    stageSize.w,
    stageSize.h,
    nowMs,
    onGardenStateChange,
  ]);

  useEffect(() => {
    if (interactionLocked && fishState !== 'idle') {
      cancelFishingLocal();
      onFishStateChangeRef.current?.(null);
    }
  }, [interactionLocked, fishState]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(getNowRef.current());
    }, 250);
    return () => {
      window.clearInterval(id);
      if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      cancelPendingWalkAction();
    };
  }, []);

  const handlePlotClick = (idx: number) => {
    if (interactionLocked) {
      onLockedInteract?.();
      return;
    }
    if (pendingPlotIdx === idx) return;
    const plot = plots[idx];
    if (!onGardenPlotAction) return;
    const wasFishing = fishStateRef.current !== 'idle';
    if (wasFishing) {
      cancelFishingLocal();
      onFishStateChangeRef.current?.(null);
    }

    if (plot.status === 'ready' && plot.crop && carriedIngredient) {
      sfx.wrong();
      showNotice(`手上已拿著「${carriedIngredient.name}」，先回廣場下鍋吧！`);
      return;
    }

    const rect = plotRects[idx];
    const targetX = rect
      ? Math.max(6, Math.min(94, ((rect.x + rect.w / 2) / stageSize.w) * 100))
      : Math.max(6, Math.min(94, (bedRect.cx / stageSize.w) * 100 + (idx % 2 === 0 ? -8 : 8)));
    const targetY = rect
      ? Math.max(24, Math.min(90, ((rect.y + rect.h) / stageSize.h) * 100 + 4))
      : Math.max(24, Math.min(90, (bedRect.cy / stageSize.h) * 100 + (idx < 2 ? -6 : 6)));

    const walkHint =
      plot.status === 'empty'
        ? '🚶 走去菜圃播種...'
        : plot.status === 'growing'
          ? '🚶 走去菜圃澆水...'
          : '🚶 走去菜圃採收...';

    const executePlotAction = async () => {
      const livePlot = plotsRef.current[idx];
      const liveCarry = carriedIngredientRef.current;
      const liveBuff = nyBuffRef.current;
      const curBuff = liveBuff && liveBuff.until > getNowRef.current() ? liveBuff : null;

      if (livePlot.status === 'empty') {
        const nextCrop = pickIngredientBySource(
          'garden',
          curBuff?.kind ?? null,
          collectedDreamIdsRef.current
        );
        setPendingPlotIdx(idx);
        try {
          const res = await onGardenPlotAction(idx, 'plant', {
            cropId: nextCrop.id,
            growMs: GARDEN_GROW_MS,
          });
          if (!res.ok) {
            sfx.wrong();
            showNotice('這塊地剛剛已經有人先種囉！');
            return;
          }
          sfx.click();
          showNotice('🌱 已播種！成熟後採收才會揭曉是什麼食材喔～');
        } finally {
          setPendingPlotIdx(null);
        }
        return;
      }

      if (livePlot.status === 'growing') {
        setPendingPlotIdx(idx);
        try {
          const res = await onGardenPlotAction(idx, 'water', {
            waterBoostMs: GARDEN_WATER_BOOST_MS,
          });
          if (!res.ok) return;
          sfx.click();
          const nextReadyAt = res.plot?.readyAt ?? livePlot.readyAt;
          const remain = Math.max(1, Math.ceil((nextReadyAt - getNowRef.current()) / 1000));
          showNotice(`💧 澆水啦！再 ${remain} 秒就可以採收～`);
        } finally {
          setPendingPlotIdx(null);
        }
        return;
      }

      if (livePlot.status === 'ready') {
        if (liveCarry) {
          sfx.wrong();
          showNotice(`手上已拿著「${liveCarry.name}」，先回廣場下鍋吧！`);
          return;
        }
        setPendingPlotIdx(idx);
        try {
          localHarvestedPlotRef.current.add(idx);
          const res = await onGardenPlotAction(idx, 'harvest');
          if (!res.ok) {
            localHarvestedPlotRef.current.delete(idx);
            sfx.wrong();
            showNotice(
              res.reason === 'already_harvested'
                ? '😢 晚了一步，被別人先採走了！'
                : '作物還不能採收喔！'
            );
            return;
          }
          // Roll crop at harvest time using the harvester's current buff/debuff
          const wonCrop = pickIngredientBySource(
            'garden',
            curBuff?.kind ?? null,
            collectedDreamIdsRef.current
          );
          sfx.powerup();
          onAcquireIngredient(wonCrop, { x: targetX, y: targetY });
          onGardenPlotAnim?.(idx, 'harvest', wonCrop.id);
          showNotice(
            wonCrop.id === 'taro'
              ? '火鍋會加芋頭嗎'
              : curBuff?.kind === 'bad' && wonCrop.tier === 'dream'
                ? `😈 大凶意外收穫！採到了 ${wonCrop.emoji} ${wonCrop.name}！`
                : `採收了 ${wonCrop.emoji} ${wonCrop.name}！快回廣場下鍋吧`
          );
        } finally {
          setPendingPlotIdx(null);
        }
      }
    };

    runAfterWalk(targetX, targetY, executePlotAction, walkHint);
  };

  const pondCenterXPct = (pondMetrics.cx / stageSize.w) * 100;
  const pondCenterYPct = (pondMetrics.cy / stageSize.h) * 100;
  const pondStandXPct = Math.min(92, ((pondMetrics.cx + pondMetrics.rx * 0.92 + 12) / stageSize.w) * 100);
  const pondStandYPct = Math.min(88, pondCenterYPct + 4);
  const trashCenterXPct = (trashPos.cx / stageSize.w) * 100;
  const trashCenterYPct = (trashPos.cy / stageSize.h) * 100;

  const handleFishClick = () => {
    if (interactionLocked) {
      onLockedInteract?.();
      return;
    }
    if (fishStateRef.current === 'idle') {
      if (carriedIngredient) {
        sfx.wrong();
        showNotice(`手上已拿著「${carriedIngredient.name}」，先回廣場下鍋吧！`);
        return;
      }
      runAfterWalk(
        pondStandXPct,
        pondStandYPct,
        () => {
          if (carriedIngredientRef.current) {
            sfx.wrong();
            showNotice(`手上已拿著「${carriedIngredientRef.current.name}」，先回廣場下鍋吧！`);
            return;
          }
          sfx.click();
          onGardenBurst?.(pondCenterXPct, pondCenterYPct, 'fish');
          setFishStateSynced('waiting');
          onFishStateChangeRef.current?.('waiting', { x: pondStandXPct, y: pondStandYPct });
          showNotice('🎣 拋竿中... 看到驚嘆號就點一下收竿！');
          const delay = 1400 + Math.random() * 1400;
          fishTimerRef.current = window.setTimeout(() => {
            fishTimerRef.current = null;
            setFishStateSynced('bite');
            onFishStateChangeRef.current?.('bite', { x: pondStandXPct, y: pondStandYPct });
            sfx.ready();
          }, delay);
        },
        '🚶 走去魚池釣魚...'
      );
      return;
    }
    cancelPendingWalkAction();
    if (fishStateRef.current === 'waiting') {
      cancelFishingLocal();
      onFishStateChangeRef.current?.(null, { x: pondStandXPct, y: pondStandYPct });
      showNotice('再等一下魚才上鉤喔～');
      return;
    }
    if (fishStateRef.current === 'bite') {
      const liveCarry = carriedIngredientRef.current;
      if (liveCarry) {
        cancelFishingLocal();
        onFishStateChangeRef.current?.(null, { x: pondStandXPct, y: pondStandYPct });
        sfx.wrong();
        showNotice(`手上已拿著「${liveCarry.name}」，先回廣場下鍋吧！`);
        return;
      }
      const liveBuff = nyBuffRef.current;
      const curBuff = liveBuff && liveBuff.until > getNowRef.current() ? liveBuff : null;
      if (curBuff?.kind === 'bad') {
        cancelFishingLocal();
        onFishStateChangeRef.current?.(null, { x: pondStandXPct, y: pondStandYPct });
        sfx.wrong();
        onGardenBurst?.(pondCenterXPct, pondCenterYPct, 'fish');
        showNotice('😈 大凶小惡魔作祟！釣不到好東西，快去菜圃採收試試吧！');
        return;
      }
      const catchItem = pickIngredientBySource(
        'fish',
        curBuff?.kind ?? null,
        collectedDreamIdsRef.current
      );
      cancelFishingLocal();
      sfx.powerup();
      onGardenBurst?.(pondCenterXPct, pondCenterYPct, 'fish');
      // onAcquireIngredient writes carry + fish: null atomically in a single pose update
      onAcquireIngredient(catchItem, { x: pondStandXPct, y: pondStandYPct });
      showNotice(
        curBuff?.kind === 'good' && catchItem.tier === 'dream'
          ? `✨ 福神庇佑！釣到了稀有 ${catchItem.emoji} ${catchItem.name}！`
          : `🎣 釣到了 ${catchItem.emoji} ${catchItem.name}！快回廣場下鍋吧`
      );
    }
  };

  const handleTrashClick = () => {
    if (interactionLocked) {
      onLockedInteract?.();
      return;
    }
    if (fishStateRef.current !== 'idle') {
      cancelFishingLocal();
      onFishStateChangeRef.current?.(null);
    }
    if (!carriedIngredient) {
      sfx.click();
      showNotice('🗑️ 垃圾桶：手上拿著不要的食材時點我就能丟棄喔！');
      return;
    }
    const trashX = Math.max(6, Math.min(94, trashCenterXPct - (trashPos.isCompact ? 9 : 4.5)));
    const trashY = Math.max(24, Math.min(90, trashCenterYPct + 4));
    const discarded = carriedIngredient;
    runAfterWalk(
      trashX,
      trashY,
      () => {
        sfx.click();
        onGardenBurst?.(trashCenterXPct, trashCenterYPct, 'box');
        onDiscardIngredient?.({ x: trashX, y: trashY });
        showNotice(`🗑️ 已丟棄 ${discarded.emoji} ${discarded.name}`);
      },
      '🚶 走去垃圾桶丟棄食材...'
    );
  };

  const activeBuff = nyBuff && nyBuff.until > nowMs ? nyBuff : null;
  void activeBuff;

  return (
    <div
      ref={overlayRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: 25 }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-[20%] flex justify-center px-3">
        <AnimatePresence mode="wait">
          {notice && (
            <motion.span
              key={notice}
              initial={{ opacity: 0, y: -6, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.94 }}
              className="rounded-full border border-amber-300/70 bg-stone-950/85 px-3.5 py-1 text-[11px] font-black text-amber-200 shadow-lg backdrop-blur-xs"
            >
              {notice}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* 1. Fish Pond Hitbox (pixel-aligned to drawGarden.ts getGardenPondMetrics) */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          handleFishClick();
        }}
        style={{
          left: `${pondMetrics.cx}px`,
          top: `${pondMetrics.cy}px`,
          width: `${pondMetrics.rx * 2 + (pondMetrics.isCompact ? 12 : 18)}px`,
          height: `${pondMetrics.ry * 2 + (pondMetrics.isCompact ? 10 : 14)}px`,
        }}
        className={`pointer-events-auto group absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-end rounded-[50%] pb-1 transition-shadow ${
          fishState === 'bite' ? 'ring-2 ring-amber-300/80' : 'hover:ring-2 hover:ring-sky-200/50'
        }`}
        title="點擊後院魚池釣魚"
      >
        {fishState === 'bite' && (
          <motion.span
            initial={{ scale: 0.5, y: 6 }}
            animate={{ scale: [1, 1.18, 1], y: [0, -6, 0] }}
            transition={{ repeat: Infinity, duration: 0.45 }}
            className="mb-auto mt-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-stone-950 shadow-lg sm:mt-3 sm:px-2.5 sm:text-[11px]"
          >
            ❗️ 快收竿！
          </motion.span>
        )}
        <span className="rounded-full bg-stone-950/65 px-2 py-0.5 text-[9.5px] font-black text-sky-100 shadow-xs backdrop-blur-[2px] transition group-hover:bg-stone-950/85 sm:px-2.5 sm:text-[10px]">
          {fishState === 'bite'
            ? '點擊拉起！'
            : fishState === 'waiting'
              ? '等魚上鉤...'
              : '🎣 魚池・釣魚'}
        </span>
      </button>

      {/* 2. 6 Shared Garden Plot Hitboxes */}
      {plotRects.map((rect, idx) => {
        const plot = plots[idx];
        const remain = Math.max(1, Math.ceil((plot.readyAt - nowMs) / 1000));
        return (
          <button
            key={idx}
            type="button"
            disabled={pendingPlotIdx === idx}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              void handlePlotClick(idx);
            }}
            style={{
              left: `${rect.x}px`,
              top: `${rect.y}px`,
              width: `${rect.w}px`,
              height: `${rect.h}px`,
            }}
            className={`pointer-events-auto group absolute flex cursor-pointer items-end justify-center rounded-[7px] pb-0.5 transition-shadow disabled:cursor-wait ${
              plot.status === 'ready'
                ? 'hover:ring-2 hover:ring-amber-300/80'
                : plot.status === 'growing'
                  ? 'hover:ring-2 hover:ring-sky-300/80'
                  : 'hover:ring-2 hover:ring-emerald-200/60'
            }`}
            title={
              plot.status === 'ready'
                ? '搶先採收神秘作物'
                : plot.status === 'growing'
                  ? `點擊澆水加速（剩 ${remain} 秒）`
                  : '點擊播種'
            }
          >
            <span
              className={`rounded-full px-1.5 py-[1px] text-[8.5px] font-black leading-tight shadow-xs backdrop-blur-[2px] sm:text-[9.5px] ${
                plot.status === 'ready'
                  ? 'bg-amber-400/95 text-stone-950'
                  : plot.status === 'growing'
                    ? 'bg-stone-950/65 text-sky-100'
                    : 'bg-stone-950/45 text-amber-100/90 opacity-85 group-hover:opacity-100'
              }`}
            >
              {plot.status === 'ready'
                ? '❓ 採收'
                : plot.status === 'growing'
                  ? `💧 ${remain}s`
                  : '播種'}
            </span>
          </button>
        );
      })}
      <span
        style={{
          left: `${bedRect.cx}px`,
          top: `${Math.max(4, bedRect.y - (bedRect.isCompact ? 22 : 30))}px`,
        }}
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-stone-950/70 px-2.5 py-0.5 text-[9.5px] font-black text-amber-200 shadow-xs backdrop-blur-[2px] sm:text-[10px]"
      >
        🌱 跨年共用菜圃（採收揭曉）
      </span>

      {/* 3. Garden Trash Can Hitbox (stationary, covers full lid-to-base art & stops pointerdown) */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          handleTrashClick();
        }}
        style={{
          left: `${trashPos.cx}px`,
          top: `${trashPos.cy - (trashPos.isCompact ? 2 : 3)}px`,
        }}
        className={`pointer-events-auto group absolute h-16 w-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-2xl transition-shadow sm:h-[70px] sm:w-[62px] ${
          carriedIngredient
            ? 'hover:ring-2 hover:ring-rose-300/80'
            : 'hover:ring-2 hover:ring-stone-300/50'
        }`}
        aria-label={
          carriedIngredient
            ? `丟棄「${carriedIngredient.name}」`
            : '垃圾桶'
        }
        title={
          carriedIngredient
            ? `丟棄「${carriedIngredient.name}」`
            : '垃圾桶：手上拿著不要的食材時點我丟棄'
        }
      />
      <span
        style={{
          left: `${trashPos.cx}px`,
          top: `${trashPos.cy + (trashPos.isCompact ? 27 : 31)}px`,
        }}
        className={`pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-black shadow-xs backdrop-blur-[2px] sm:px-2 sm:text-[10px] ${
          carriedIngredient
            ? 'bg-rose-600/90 text-white'
            : 'bg-stone-950/65 text-stone-200'
        }`}
      >
        {carriedIngredient ? '🗑️ 丟棄' : '🗑️ 垃圾桶'}
      </span>

      {/* 4. Interactive Campfire Hitbox (walk to circle spot & dance!) */}
      {(() => {
        const firePos = getGardenCampfirePos(stageSize.w, stageSize.h);
        const fireCenterXPct = (firePos.cx / stageSize.w) * 100;
        const fireCenterYPct = (firePos.cy / stageSize.h) * 100;
        const handleCampfireClick = () => {
          if (interactionLocked) {
            onLockedInteract?.();
            return;
          }
          if (fishStateRef.current !== 'idle') {
            cancelFishingLocal();
            onFishStateChangeRef.current?.(null);
          }
          // Pick a cozy ring spot around the campfire so multiple players form a circle without stepping in flames
          let hash = 0;
          for (let i = 0; i < currentUserId.length; i++) {
            hash = (hash * 31 + currentUserId.charCodeAt(i)) | 0;
          }
          const ang =
            ((Math.abs(hash) % 8) / 8) * Math.PI * 2 +
            (Math.random() - 0.5) * 0.45;
          const rxPct = firePos.isCompact ? 15 : 10.5;
          const ryPct = firePos.isCompact ? 9 : 8;
          const danceX = Math.max(8, Math.min(92, fireCenterXPct + Math.cos(ang) * rxPct));
          const danceY = Math.max(25, Math.min(82, fireCenterYPct + Math.sin(ang) * ryPct));
          runAfterWalk(
            danceX,
            danceY,
            () => {
              sfx.click();
              onCampfireDance?.({ x: danceX, y: danceY });
              showNotice('💃 在營火旁開心跳舞中！點其他地方即可停止');
            },
            '🚶 走去營火旁準備跳舞...',
            { arrivalRadius: 8.5, minMaxWaitMs: 6500 }
          );
        };
        return (
          <>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleCampfireClick();
              }}
              style={{
                left: `${firePos.cx}px`,
                top: `${firePos.cy - (firePos.isCompact ? 2 : 4)}px`,
              }}
              className="pointer-events-auto absolute h-14 w-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full transition-shadow hover:ring-2 hover:ring-amber-300/75 sm:h-16 sm:w-24"
              aria-label="點擊營火在旁邊跳舞"
              title="點擊營火在旁邊跳舞"
            />
            <span
              style={{
                left: `${firePos.cx}px`,
                top: `${firePos.cy + (firePos.isCompact ? 22 : 28)}px`,
              }}
              className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-stone-950/65 px-2 py-0.5 text-[9px] font-black text-amber-200 shadow-xs backdrop-blur-[2px] sm:text-[10px]"
            >
              🔥 營火・跳舞
            </span>
          </>
        );
      })()}

    </div>
  );
};
