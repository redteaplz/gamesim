import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Check, Lock, Sparkles, X } from 'lucide-react';
import { secureRandom, sfx } from '../platform/utils';
import {
  GACHAPON_COST_PTS,
  NY_PET_ITEMS,
  NY_TRAIL_ITEMS,
  type NyShopPetId,
  type NyTrailId,
} from './newYearDecorData';
import {
  ANIME_OUTFITS,
  OUTFIT_DUPLICATE_REFUND_PTS,
  rollGachaOutfit,
  type AnimeOutfitDef,
} from './animeOutfits';
import { OutfitCardPreview } from './OutfitGraphic';
import { IngredientIcon } from './hotpot/IngredientIcon';
import {
  getIngredientById,
  pickGachaIngredient,
  type HotpotIngredientDef,
} from './hotpot/hotpotData';

export const GACHA_JACKPOT_WINNER_PTS = 50;
export const GACHA_JACKPOT_ALL_PTS = 20;

export type GachaponReward =
  | { kind: 'outfit'; outfit: AnimeOutfitDef; isNew: boolean }
  | { kind: 'jackpot'; bonusPts: number; allPts: number }
  | { kind: 'ingredient'; ingredient: HotpotIngredientDef };

type ModalTab = 'gacha' | 'exchange' | 'outfits';
type GachaPhase = 'idle' | 'spinning' | 'dropping' | 'opening' | 'revealed';

export type ExchangeEffectId = 'glow' | 'giant' | 'cat_form';

export const PET_FOOD_COST_PTS = 10;

const SPECIAL_EFFECT_ITEMS: Array<{
  id: ExchangeEffectId;
  icon: string;
  label: string;
  desc: string;
  costPts: number;
  cls: string;
}> = [
  {
    id: 'glow',
    icon: '🔦',
    label: '聚光燈',
    desc: '頭頂打下舞台聚光燈 15s',
    costPts: 10,
    cls: 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100',
  },
  {
    id: 'giant',
    icon: '🍄',
    label: '變大',
    desc: '角色巨大化登場 15s',
    costPts: 10,
    cls: 'border-rose-300 bg-rose-50 text-rose-950 hover:bg-rose-100',
  },
  {
    id: 'cat_form',
    icon: '🐱',
    label: '變貓咪',
    desc: '隨機化身三種貓咪 15s',
    costPts: 10,
    cls: 'border-orange-300 bg-orange-50 text-orange-950 hover:bg-orange-100',
  },
];

interface NewYearGachaponModalProps {
  open: boolean;
  onClose: () => void;
  points: number;
  ownedOutfits: string[];
  equippedOutfit: string | null;
  ownedTrails?: string[];
  equippedTrail?: string | null;
  ownedPets?: string[];
  equippedPet?: string | null;
  hasCarriedIngredient: boolean;
  carriedItemName?: string | null;
  collectedDreamIds?: string[];
  onPullResult: (reward: GachaponReward, costPts: number) => void;
  onBuyPetFood?: (foodId: 'cat_food' | 'dog_food', costPts: number) => void;
  onBuyToy?: (toyId: 'bubble_machine' | 'sparkler' | 'balloon', costPts: number) => void;
  onBuyEffect?: (effectId: ExchangeEffectId, costPts: number) => void;
  onEquipOutfit: (outfitId: string | null) => void;
  onBuyOrEquipTrail?: (trailId: NyTrailId, costPts: number, isBuy: boolean) => void;
  onUnequipTrail?: () => void;
  onBuyOrEquipPet?: (petId: NyShopPetId, costPts: number, isBuy: boolean) => void;
  onUnequipPet?: () => void;
}

const CAPSULE_COLORS = [
  { top: '#ef4444', bot: '#fffbeb', ring: '#991b1b' },
  { top: '#3b82f6', bot: '#f0f9ff', ring: '#1d4ed8' },
  { top: '#f59e0b', bot: '#fefce8', ring: '#b45309' },
  { top: '#ec4899', bot: '#fff1f2', ring: '#be185d' },
  { top: '#10b981', bot: '#ecfdf5', ring: '#047857' },
  { top: '#8b5cf6', bot: '#f5f3ff', ring: '#6d28d9' },
];

export const NewYearGachaponModal: React.FC<NewYearGachaponModalProps> = ({
  open,
  onClose,
  points,
  ownedOutfits,
  equippedOutfit,
  ownedTrails = [],
  equippedTrail = null,
  ownedPets = [],
  equippedPet = null,
  hasCarriedIngredient,
  carriedItemName = null,
  collectedDreamIds = [],
  onPullResult,
  onBuyPetFood,
  onBuyToy,
  onBuyEffect,
  onEquipOutfit,
  onBuyOrEquipTrail,
  onUnequipTrail,
  onBuyOrEquipPet,
  onUnequipPet,
}) => {
  const [tab, setTab] = useState<ModalTab>('gacha');
  const [phase, setPhase] = useState<GachaPhase>('idle');
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (!open && phase !== 'idle') {
      setPhase('idle');
    }
  }
  const [capsulePalette, setCapsulePalette] = useState(CAPSULE_COLORS[0]);
  const [lastReward, setLastReward] = useState<GachaponReward | null>(null);
  const timersRef = useRef<number[]>([]);
  const outfitStreakRef = useRef(0);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    if (!open) {
      clearTimers();
    }
    return clearTimers;
  }, [open]);

  const effectivePhase: GachaPhase = open ? phase : 'idle';
  const busy =
    effectivePhase === 'spinning' ||
    effectivePhase === 'dropping' ||
    effectivePhase === 'opening';
  const canAfford = points >= GACHAPON_COST_PTS;
  const canAffordFood = points >= PET_FOOD_COST_PTS;
  const validOwnedOutfitCount = ANIME_OUTFITS.filter((o) =>
    ownedOutfits.includes(o.id)
  ).length;

  const handleClose = () => {
    clearTimers();
    setPhase('idle');
    onClose();
  };

  const handlePull = () => {
    if (busy || !canAfford) return;
    clearTimers();
    sfx.click();
    const chosenPalette =
      CAPSULE_COLORS[Math.floor(secureRandom() * CAPSULE_COLORS.length)];
    setCapsulePalette(chosenPalette);
    setLastReward(null);
    setPhase('spinning');

    // Stage 1: crank turns & capsules tumble inside dome (0 -> 650ms)
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('dropping');
        sfx.dropIn();
      }, 650)
    );

    // Stage 2: capsule drops into chute & wobbles before cracking open (650 -> 1150ms)
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('opening');
        sfx.giftUnwrap();
      }, 1150)
    );

    // Stage 3: capsule pops open and reveals reward (1500ms)
    timersRef.current.push(
      window.setTimeout(() => {
        let reward: GachaponReward;
        let roll = secureRandom();
        // Prevent 3 consecutive outfit pulls clustering together inside a short burst
        if (roll < 0.24 && outfitStreakRef.current >= 2) {
          roll = 0.24 + secureRandom() * 0.76;
        }
        // Equal odds for all anime outfits (24%), dream (15%), jackpot (5%), sea_bream/fresh_beef (20%), common (36%)
        const outfitHit = rollGachaOutfit(roll, ownedOutfits);
        if (outfitHit) {
          outfitStreakRef.current += 1;
          reward = {
            kind: 'outfit',
            outfit: outfitHit.outfit,
            isNew: outfitHit.isNew,
          };
        } else if (roll < 0.39) {
          outfitStreakRef.current = 0;
          const picked = pickGachaIngredient(collectedDreamIds, 'dream');
          reward = { kind: 'ingredient', ingredient: picked };
        } else if (roll < 0.44) {
          outfitStreakRef.current = 0;
          reward = {
            kind: 'jackpot',
            bonusPts: GACHA_JACKPOT_WINNER_PTS,
            allPts: GACHA_JACKPOT_ALL_PTS,
          };
        } else if (roll < 0.64) {
          outfitStreakRef.current = 0;
          // Independent 20% band: 10% sea_bream, 10% fresh_beef
          const picked =
            secureRandom() < 0.5
              ? getIngredientById('sea_bream')!
              : getIngredientById('fresh_beef')!;
          reward = { kind: 'ingredient', ingredient: picked };
        } else {
          outfitStreakRef.current = 0;
          const picked = pickGachaIngredient(collectedDreamIds, 'common');
          reward = { kind: 'ingredient', ingredient: picked };
        }

        sfx.newyearFanfare();
        setLastReward(reward);
        setPhase('revealed');
        onPullResult(reward, GACHAPON_COST_PTS);
      }, 1500)
    );
  };

  const isJackpotReward = lastReward?.kind === 'jackpot';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/65 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-amber-300/70 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-amber-100 bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-5 py-3.5 text-white">
              <div>
                <h3 className="text-base font-black tracking-wide">
                  🎰 跨年轉蛋與積分商店
                </h3>
                <p className="text-[11px] font-bold text-amber-100">
                  目前持有：
                  <span className="ml-1 rounded-full bg-stone-950/35 px-2 py-0.5 font-mono text-xs font-black text-amber-200 tabular-nums">
                    🪙 {points} 積分
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="cursor-pointer rounded-xl p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
                aria-label="關閉轉蛋機"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 3-Tab Switcher */}
            <div className="grid grid-cols-3 gap-1 border-b border-stone-100 bg-stone-50 p-2">
              {(
                [
                  { id: 'gacha', label: '🎰 轉蛋' },
                  { id: 'exchange', label: '🛍️ 兌換' },
                  { id: 'outfits', label: `✨ 時裝 ${validOwnedOutfitCount}/${ANIME_OUTFITS.length}` },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busy && !active}
                    onClick={() => {
                      if (busy) return;
                      sfx.click();
                      setTab(item.id);
                    }}
                    className={`rounded-xl px-1.5 py-1.5 text-[11px] font-black transition ${
                      active
                        ? 'cursor-pointer truncate bg-stone-900 text-white shadow-xs'
                        : busy
                          ? 'cursor-not-allowed truncate text-stone-400 opacity-60'
                          : 'cursor-pointer truncate text-stone-600 hover:bg-stone-200/70'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4">
              {tab === 'gacha' && (
                <div className="flex flex-col items-center gap-3 text-center">
                  {/* Replacement Warning Banner */}
                  {hasCarriedIngredient && (
                    <div className="flex w-full items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-left text-[11px] font-bold leading-snug text-amber-950">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>
                        一次只能拿一個東西！繼續抽獎或兌換飼料，新獲得的食材／飼料會<strong>取代</strong>目前身上的
                        {carriedItemName ? `「${carriedItemName}」` : '物品'}。
                      </span>
                    </div>
                  )}

                  {/* Redesigned Tactile Capsule Machine Animation Stage */}
                  <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-50 via-rose-50 to-amber-100/70 p-3">
                    {effectivePhase === 'idle' || effectivePhase === 'spinning' ? (
                      <div className="relative flex flex-col items-center">
                        {/* Glass Dome with Tumbling Capsules */}
                        <div className="relative flex h-20 w-24 items-end justify-center overflow-hidden rounded-t-full border-[3px] border-amber-500/80 bg-gradient-to-b from-sky-100/90 via-white/80 to-sky-50/70 shadow-inner">
                          {/* Gloss reflection arc */}
                          <div className="pointer-events-none absolute left-2 top-2 h-8 w-3 rotate-12 rounded-full bg-white/75" />
                          <div className="relative h-full w-full">
                            {CAPSULE_COLORS.map((c, idx) => {
                              const baseLeft = [14, 38, 60, 24, 48, 34][idx];
                              const baseBottom = [4, 2, 6, 18, 20, 32][idx];
                              return (
                                <motion.div
                                  key={idx}
                                  animate={
                                    effectivePhase === 'spinning'
                                      ? {
                                          y: [0, -24, -4, -18, 0],
                                          x: [0, idx % 2 === 0 ? 12 : -12, idx % 2 === 0 ? -8 : 8, 0],
                                          rotate: [0, 180, 360],
                                        }
                                      : { y: 0, x: 0, rotate: idx * 24 }
                                  }
                                  transition={
                                    effectivePhase === 'spinning'
                                      ? {
                                          duration: 0.45,
                                          repeat: Infinity,
                                          delay: idx * 0.04,
                                          ease: 'easeInOut',
                                        }
                                      : { duration: 0.2 }
                                  }
                                  className="absolute h-6 w-6 overflow-hidden rounded-full border border-stone-800/40 shadow-xs"
                                  style={{ left: `${baseLeft}%`, bottom: `${baseBottom}px` }}
                                >
                                  <div className="h-1/2 w-full" style={{ background: c.top }} />
                                  <div className="h-1/2 w-full" style={{ background: c.bot }} />
                                </motion.div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Crimson Machine Body & Spinning Crank */}
                        <div className="relative flex h-16 w-26 items-center justify-between rounded-b-xl border-[3px] border-t-0 border-red-900 bg-gradient-to-b from-red-500 to-rose-700 px-2.5 shadow-md">
                          {/* Dispenser Chute */}
                          <div className="h-8 w-10 rounded-lg border-2 border-stone-900/70 bg-stone-900/85 shadow-inner" />
                          {/* Spinning Crank Knob */}
                          <motion.div
                            animate={effectivePhase === 'spinning' ? { rotate: 720 } : { rotate: 0 }}
                            transition={{ duration: 0.65, ease: 'easeInOut' }}
                            className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-200 bg-amber-400 shadow"
                          >
                            <div className="h-1.5 w-6 rounded-full bg-amber-900" />
                          </motion.div>
                        </div>
                        <p className="mt-1.5 text-[10px] font-extrabold text-stone-600">
                          {effectivePhase === 'spinning'
                            ? '喀啦喀啦～轉動把手抽扭蛋中！'
                            : '轉一轉抽動漫聯名時裝、食材或飼料，也能連抽！'}
                        </p>
                      </div>
                    ) : effectivePhase === 'dropping' || effectivePhase === 'opening' ? (
                      <div className="relative flex flex-col items-center justify-center">
                        {/* Burst rays during opening */}
                        {effectivePhase === 'opening' && (
                          <motion.div
                            initial={{ scale: 0.4, opacity: 0 }}
                            animate={{ scale: 1.7, opacity: [0, 1, 0.2] }}
                            transition={{ duration: 0.36 }}
                            className="pointer-events-none absolute h-24 w-24 rounded-full bg-radial from-yellow-300 via-amber-300/60 to-transparent"
                          />
                        )}
                        <div className="relative h-20 w-20">
                          {/* Top capsule shell half */}
                          <motion.div
                            initial={effectivePhase === 'dropping' ? { y: -56, scale: 0.65, rotate: -25 } : { y: 0, rotate: 0 }}
                            animate={
                              effectivePhase === 'dropping'
                                ? { y: [ -56, 8, -4, 0 ], scale: 1, rotate: [ -25, 14, -10, 0 ] }
                                : { y: -26, x: -12, rotate: -38, opacity: 0.2 }
                            }
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                            className="absolute inset-x-0 top-0 h-10 overflow-hidden rounded-t-full border-[3px] shadow-md"
                            style={{
                              background: capsulePalette.top,
                              borderColor: capsulePalette.ring,
                            }}
                          >
                            <div className="ml-3 mt-2 h-3 w-6 -rotate-12 rounded-full bg-white/45" />
                          </motion.div>
                          {/* Bottom capsule shell half */}
                          <motion.div
                            initial={effectivePhase === 'dropping' ? { y: -56, scale: 0.65, rotate: -25 } : { y: 0, rotate: 0 }}
                            animate={
                              effectivePhase === 'dropping'
                                ? { y: [ -56, 8, -4, 0 ], scale: 1, rotate: [ -25, 14, -10, 0 ] }
                                : { y: 20, x: 10, rotate: 28, opacity: 0.2 }
                            }
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                            className="absolute inset-x-0 bottom-0 h-10 rounded-b-full border-[3px] border-t-0 shadow-md"
                            style={{
                              background: capsulePalette.bot,
                              borderColor: capsulePalette.ring,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-xs font-black text-rose-700">
                          {effectivePhase === 'dropping' ? '咚！掉出一顆大扭蛋！' : '喀擦！打開中...'}
                        </p>
                      </div>
                    ) : (
                      lastReward && (
                        <motion.div
                          initial={{ scale: 0.45, opacity: 0, y: 12 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                          className="relative flex flex-col items-center gap-1"
                        >
                          <div className="relative z-10 flex items-center gap-1">
                            {lastReward.kind === 'jackpot' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-yellow-400 px-3 py-0.5 text-[10.5px] font-black text-stone-950 shadow-sm">
                                <Sparkles className="h-3 w-3" /> 超級大獎・天降鈔票！
                              </span>
                            ) : lastReward.kind === 'outfit' ? (
                              <>
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-black text-stone-950 shadow-xs">
                                  <Sparkles className="h-3 w-3" /> 動漫聯名時裝
                                </span>
                                <span className="rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-black text-amber-200">
                                  {lastReward.isNew
                                    ? 'NEW!'
                                    : `重複 +${OUTFIT_DUPLICATE_REFUND_PTS} 積分`}
                                </span>
                              </>
                            ) : (
                              <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900 shadow-xs">
                                <Sparkles className="h-3 w-3" />
                                獲得食材！
                              </div>
                            )}
                          </div>
                          <div className="relative z-10 mt-1 leading-none drop-shadow">
                            {lastReward.kind === 'jackpot' ? (
                              <div className="animate-bounce text-4xl leading-none">💰</div>
                            ) : lastReward.kind === 'outfit' ? (
                              <OutfitCardPreview outfitId={lastReward.outfit.id} size={66} />
                            ) : (
                              <IngredientIcon
                                id={lastReward.ingredient.id}
                                emoji={lastReward.ingredient.emoji}
                                className="inline-block h-11 w-11"
                              />
                            )}
                          </div>
                          <div className={`relative z-10 text-sm font-black ${isJackpotReward ? 'text-emerald-700' : 'text-stone-900'}`}>
                            {lastReward.kind === 'jackpot'
                              ? `中大獎！+${lastReward.bonusPts} 積分`
                              : lastReward.kind === 'outfit'
                                ? lastReward.outfit.name
                                : lastReward.ingredient.name}
                          </div>
                          <div className="relative z-10 text-[10px] font-bold text-stone-600">
                            {lastReward.kind === 'jackpot'
                              ? `天降鈔票雨！其他房內玩家也獲得 +${lastReward.allPts} 積分`
                              : lastReward.kind === 'outfit'
                                ? `《${lastReward.outfit.series}》・${
                                    lastReward.isNew ? '已收入衣櫥！' : `全圖鑑已集齊，返還 ${OUTFIT_DUPLICATE_REFUND_PTS} 積分`
                                  }`
                                : lastReward.ingredient.id === 'sea_bream'
                                  ? '已拿到手上！可餵橘貓或回中央下鍋～'
                                  : lastReward.ingredient.id === 'fresh_beef'
                                    ? '已拿到手上！可餵邊牧或回中央下鍋～'
                                    : '已拿到手上！回中央下鍋試試看～'}
                          </div>
                          {lastReward.kind === 'outfit' && (
                            <button
                              type="button"
                              onClick={() => {
                                sfx.powerup();
                                onEquipOutfit(lastReward.outfit.id);
                              }}
                              className="relative z-10 mt-0.5 inline-flex cursor-pointer items-center gap-1 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 px-3 py-1 text-[11px] font-black text-white shadow-sm transition hover:brightness-110 active:scale-95"
                            >
                              {equippedOutfit === lastReward.outfit.id ? (
                                <>
                                  <Check className="h-3 w-3" /> 已穿上
                                </>
                              ) : (
                                '立即換上'
                              )}
                            </button>
                          )}
                        </motion.div>
                      )
                    )}
                  </div>

                  {/* Continuous Pull Button */}
                  <button
                    type="button"
                    disabled={busy || !canAfford}
                    onClick={handlePull}
                    className={`w-full rounded-2xl py-2.5 text-sm font-black shadow-md transition active:scale-[0.98] ${
                      busy
                        ? 'cursor-wait bg-amber-400 text-stone-950'
                        : canAfford
                          ? 'cursor-pointer bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 text-white hover:brightness-110'
                          : 'cursor-not-allowed bg-stone-200 text-stone-500'
                    }`}
                  >
                    {busy
                      ? '扭蛋開獎中...'
                      : canAfford
                        ? lastReward
                          ? `再轉一次（消耗 ${GACHAPON_COST_PTS} 積分）`
                          : `轉一次（消耗 ${GACHAPON_COST_PTS} 積分）`
                        : `積分不足（需 ${GACHAPON_COST_PTS} 積分）`}
                  </button>

                  {/* Compact shortcuts (no probability hints) */}
                  <div className="grid w-full grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setTab('exchange');
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-200/90 bg-amber-50/70 px-3 py-2 text-[11px] font-bold text-amber-950 transition hover:bg-amber-100/80"
                    >
                      <span>🛍️ 兌換專區</span>
                      <span className="font-black text-amber-700">→</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setTab('outfits');
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-stone-200/80 bg-white px-3 py-2 text-[11px] font-bold text-stone-700 transition hover:border-amber-300 hover:bg-amber-50/50"
                    >
                      <span>✨ 時裝 {validOwnedOutfitCount}/{ANIME_OUTFITS.length}</span>
                      <span className="font-black text-rose-600">→</span>
                    </button>
                  </div>
                </div>
              )}

              {tab === 'exchange' && (
                <div className="space-y-3">
                  {/* Replacement Warning Banner */}
                  {hasCarriedIngredient && (
                    <div className="flex w-full items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-left text-[11px] font-bold leading-snug text-amber-950">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>
                        兌換飼料會<strong>取代</strong>目前身上的
                        {carriedItemName ? `「${carriedItemName}」` : '物品'}；特殊效果、小物與寵物不會取代手持食材。
                      </span>
                    </div>
                  )}

                  {/* 1. Special Effects (Spotlight / Giant / Cat Form) */}
                  {onBuyEffect && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-2.5">
                      <div className="mb-1.5 flex items-center justify-between text-[11px] font-black text-stone-800">
                        <span>✨ 特殊效果</span>
                        <span className="text-[10px] font-bold text-stone-500">各 10 積分・15 秒</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {SPECIAL_EFFECT_ITEMS.map((eff) => {
                          const affordable = points >= eff.costPts;
                          return (
                            <button
                              key={eff.id}
                              type="button"
                              disabled={!affordable}
                              onClick={() => {
                                if (!affordable) return;
                                onBuyEffect(eff.id, eff.costPts);
                              }}
                              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-2 text-center transition active:scale-95 ${
                                affordable
                                  ? `cursor-pointer ${eff.cls}`
                                  : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'
                              }`}
                            >
                              <span className="text-lg leading-none">{eff.icon}</span>
                              <span className="text-[11px] font-black">{eff.label}</span>
                              <span className="text-[9px] font-bold opacity-75">🪙 {eff.costPts}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 2. One-Shot Plaza Toys (10s) */}
                  {onBuyToy && (
                    <div className="rounded-2xl border border-stone-200 bg-stone-50 p-2.5">
                      <div className="mb-1.5 flex items-center justify-between text-[11px] font-black text-stone-800">
                        <span>🎪 一次效果小物</span>
                        <span className="text-[10px] font-bold text-stone-500">各 {PET_FOOD_COST_PTS} 積分・10 秒</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'bubble_machine', icon: '🫧', label: '泡泡機', cls: 'border-sky-300 bg-sky-50 text-sky-950 hover:bg-sky-100' },
                            { id: 'sparkler', icon: '🎇', label: '仙女棒', cls: 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100' },
                            { id: 'balloon', icon: '🎈', label: '氣球', cls: 'border-rose-300 bg-rose-50 text-rose-950 hover:bg-rose-100' },
                          ] as const
                        ).map((toy) => (
                          <button
                            key={toy.id}
                            type="button"
                            disabled={!canAffordFood}
                            onClick={() => {
                              if (!canAffordFood) return;
                              sfx.powerup();
                              onBuyToy(toy.id, PET_FOOD_COST_PTS);
                            }}
                            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-2 text-[11px] font-black transition active:scale-95 ${
                              canAffordFood
                                ? `cursor-pointer ${toy.cls}`
                                : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'
                            }`}
                          >
                            <span className="text-lg leading-none">{toy.icon}</span>
                            <span>{toy.label}</span>
                            <span className="text-[9px] font-bold opacity-75">🪙 {PET_FOOD_COST_PTS}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3. Pet Food */}
                  <div className="rounded-2xl border border-stone-200 bg-stone-50 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-black text-stone-800">
                      <span>🍽️ 寵物飼料</span>
                      <span className="text-[10px] font-bold text-stone-500">各 {PET_FOOD_COST_PTS} 積分</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!canAffordFood}
                        onClick={() => {
                          if (!canAffordFood) return;
                          sfx.powerup();
                          onBuyPetFood?.('cat_food', PET_FOOD_COST_PTS);
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-black transition active:scale-95 ${
                          canAffordFood
                            ? 'cursor-pointer border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                            : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'
                        }`}
                      >
                        <IngredientIcon id="cat_food" emoji="🥫" className="inline-block h-4 w-4" />
                        <span>貓罐頭 {PET_FOOD_COST_PTS}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canAffordFood}
                        onClick={() => {
                          if (!canAffordFood) return;
                          sfx.powerup();
                          onBuyPetFood?.('dog_food', PET_FOOD_COST_PTS);
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-black transition active:scale-95 ${
                          canAffordFood
                            ? 'cursor-pointer border-sky-300 bg-sky-50 text-sky-950 hover:bg-sky-100'
                            : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'
                        }`}
                      >
                        <IngredientIcon id="dog_food" emoji="🦴" className="inline-block h-4 w-4" />
                        <span>狗骨頭 {PET_FOOD_COST_PTS}</span>
                      </button>
                    </div>
                  </div>

                  {/* 4. Walking Trails & Footprints (30 pts each) */}
                  <div className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-black text-stone-800">
                      <span>👣 腳印／拖尾</span>
                      <span className="text-[10px] font-bold text-stone-500">各 30 積分・永久擁有</span>
                    </div>
                    <div className="space-y-1.5">
                      {NY_TRAIL_ITEMS.map((item) => {
                        const owned = ownedTrails.includes(item.id);
                        const equipped = equippedTrail === item.id;
                        const affordable = points >= item.costPts;
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border p-2 transition ${
                              equipped
                                ? 'border-amber-400 bg-amber-50/80'
                                : 'border-stone-200 bg-white'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-lg shadow-xs ${item.badgeClass}`}
                              >
                                {item.emoji}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-xs font-black text-stone-900">
                                  {item.name}
                                </div>
                                <div className="truncate text-[10px] font-semibold text-stone-500">
                                  {item.desc}
                                </div>
                              </div>
                            </div>
                            {equipped ? (
                              <button
                                type="button"
                                onClick={() => {
                                  sfx.click();
                                  onUnequipTrail?.();
                                }}
                                className="shrink-0 cursor-pointer rounded-xl bg-emerald-600 px-2.5 py-1 text-[10.5px] font-black text-white transition hover:bg-emerald-700"
                              >
                                已裝備
                              </button>
                            ) : owned ? (
                              <button
                                type="button"
                                onClick={() => {
                                  sfx.powerup();
                                  onBuyOrEquipTrail?.(item.id, 0, false);
                                }}
                                className="shrink-0 cursor-pointer rounded-xl bg-stone-900 px-2.5 py-1 text-[10.5px] font-black text-white transition hover:bg-stone-800"
                              >
                                裝備
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!affordable}
                                onClick={() => {
                                  if (!affordable) return;
                                  sfx.newyearFanfare();
                                  onBuyOrEquipTrail?.(item.id, item.costPts, true);
                                }}
                                className={`shrink-0 rounded-xl px-2.5 py-1 text-[10.5px] font-black transition ${
                                  affordable
                                    ? 'cursor-pointer bg-gradient-to-r from-amber-500 to-rose-500 text-white hover:brightness-110'
                                    : 'cursor-not-allowed bg-stone-200 text-stone-400'
                                }`}
                              >
                                🪙 {item.costPts}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5. Companion Pets (50 pts each) */}
                  <div className="rounded-2xl border border-stone-200 bg-stone-50 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-black text-stone-800">
                      <span>🐾 隨行寵物</span>
                      <span className="text-[10px] font-bold text-stone-500">各 50 積分・永久擁有</span>
                    </div>
                    <div className="space-y-1.5">
                      {NY_PET_ITEMS.map((item) => {
                        const owned = ownedPets.includes(item.id);
                        const equipped = equippedPet === item.id;
                        const affordable = points >= item.costPts;
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border p-2 transition ${
                              equipped
                                ? 'border-amber-400 bg-amber-50/80'
                                : 'border-stone-200 bg-white'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-lg shadow-xs ${item.badgeClass}`}
                              >
                                {item.emoji}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-xs font-black text-stone-900">
                                  {item.name}
                                </div>
                                <div className="truncate text-[10px] font-semibold text-stone-500">
                                  {item.desc}
                                </div>
                              </div>
                            </div>
                            {equipped ? (
                              <button
                                type="button"
                                onClick={() => {
                                  sfx.click();
                                  onUnequipPet?.();
                                }}
                                className="shrink-0 cursor-pointer rounded-xl bg-emerald-600 px-2.5 py-1 text-[10.5px] font-black text-white transition hover:bg-emerald-700"
                              >
                                已隨行
                              </button>
                            ) : owned ? (
                              <button
                                type="button"
                                onClick={() => {
                                  sfx.powerup();
                                  onBuyOrEquipPet?.(item.id, 0, false);
                                }}
                                className="shrink-0 cursor-pointer rounded-xl bg-stone-900 px-2.5 py-1 text-[10.5px] font-black text-white transition hover:bg-stone-800"
                              >
                                帶出門
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!affordable}
                                onClick={() => {
                                  if (!affordable) return;
                                  sfx.newyearFanfare();
                                  onBuyOrEquipPet?.(item.id, item.costPts, true);
                                }}
                                className={`shrink-0 rounded-xl px-2.5 py-1 text-[10.5px] font-black transition ${
                                  affordable
                                    ? 'cursor-pointer bg-gradient-to-r from-amber-500 to-rose-500 text-white hover:brightness-110'
                                    : 'cursor-not-allowed bg-stone-200 text-stone-400'
                                }`}
                              >
                                🪙 {item.costPts}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'outfits' && (
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] font-bold leading-relaxed text-amber-950">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-amber-900">
                        ✨ 動漫聯名時裝（{validOwnedOutfitCount}/{ANIME_OUTFITS.length}）
                      </span>
                      <span className="text-[10px] font-black text-rose-700">
                        優先抽未擁有時裝
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-amber-800/85">
                      集滿全部 {ANIME_OUTFITS.length} 套後，抽到重複時裝將返還 +{OUTFIT_DUPLICATE_REFUND_PTS} 積分。
                    </div>
                  </div>

                  <div className="space-y-2">
                    {ANIME_OUTFITS.map((outfit) => {
                      const owned = ownedOutfits.includes(outfit.id);
                      const equipped = equippedOutfit === outfit.id;
                      return (
                        <div
                          key={outfit.id}
                          className={`flex items-center justify-between gap-2.5 rounded-2xl border p-2 transition ${
                            equipped
                              ? 'border-rose-400 bg-rose-50/80'
                              : owned
                                ? 'border-amber-200 bg-amber-50/30'
                                : 'border-stone-200 bg-stone-50/70'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-stone-200/60 bg-white shadow-inner">
                              <OutfitCardPreview
                                outfitId={outfit.id}
                                size={42}
                                locked={!owned}
                                className="mt-0.5"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-[10px] font-bold text-stone-500">
                                《{outfit.series}》
                              </div>
                              <div className="truncate text-xs font-black text-stone-900">
                                {outfit.name}
                              </div>
                              <div className="truncate text-[10px] font-semibold text-stone-500">
                                {outfit.desc}
                              </div>
                            </div>
                          </div>
                          {equipped ? (
                            <button
                              type="button"
                              onClick={() => {
                                sfx.click();
                                onEquipOutfit(null);
                              }}
                              className="shrink-0 cursor-pointer rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[10px] font-black text-white transition hover:bg-emerald-700"
                            >
                              穿戴中
                            </button>
                          ) : owned ? (
                            <button
                              type="button"
                              onClick={() => {
                                sfx.powerup();
                                onEquipOutfit(outfit.id);
                              }}
                              className="shrink-0 cursor-pointer rounded-xl bg-stone-900 px-2.5 py-1.5 text-[10px] font-black text-white transition hover:bg-stone-800"
                            >
                              換上
                            </button>
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-stone-200 px-2 py-1 text-[10px] font-black text-stone-500">
                              <Lock className="h-2.5 w-2.5" /> 未獲得
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
