import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Sparkles, X } from 'lucide-react';
import { sfx } from '../platform/utils';
import {
  GACHAPON_COST_PTS,
  NY_RARE_OUTFITS,
  type NyRareOutfitDef,
} from './NewYearDecor';
import {
  IngredientIcon,
  pickGachaIngredient,
  type HotpotIngredientDef,
} from './NewYearHotpot';

export type GachaponReward =
  | { kind: 'outfit'; outfit: NyRareOutfitDef; isNew: boolean }
  | { kind: 'ingredient'; ingredient: HotpotIngredientDef; bonusPts?: number };

interface NewYearGachaponModalProps {
  open: boolean;
  onClose: () => void;
  points: number;
  ownedOutfits: string[];
  equippedOutfit: string | null;
  hasCarriedIngredient: boolean;
  collectedDreamIds?: string[];
  onPullResult: (reward: GachaponReward, costPts: number) => void;
  onEquipOutfit: (outfitId: string | null) => void;
}

export const NewYearGachaponModal: React.FC<NewYearGachaponModalProps> = ({
  open,
  onClose,
  points,
  ownedOutfits,
  equippedOutfit,
  hasCarriedIngredient,
  collectedDreamIds = [],
  onPullResult,
  onEquipOutfit,
}) => {
  const [rolling, setRolling] = useState(false);
  const [pulledThisOpen, setPulledThisOpen] = useState(false);
  const [lastReward, setLastReward] = useState<GachaponReward | null>(null);
  const rollTimerRef = useRef<number | null>(null);

  const clearRollTimer = () => {
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      clearRollTimer();
      setRolling(false);
      setPulledThisOpen(false);
    }
    return clearRollTimer;
  }, [open]);

  const canAfford = points >= GACHAPON_COST_PTS;
  const pullBlocked = rolling || !canAfford || hasCarriedIngredient || pulledThisOpen;

  const handleClose = () => {
    clearRollTimer();
    setRolling(false);
    setPulledThisOpen(false);
    onClose();
  };

  const handlePull = () => {
    if (pullBlocked) return;
    clearRollTimer();
    sfx.click();
    setRolling(true);
    setLastReward(null);

    rollTimerRef.current = window.setTimeout(() => {
      rollTimerRef.current = null;
      const ownedSet = new Set(ownedOutfits);
      const unownedOutfits = NY_RARE_OUTFITS.filter((o) => !ownedSet.has(o.id));

      let reward: GachaponReward;
      // 20% outfit (if unowned), 15% dream ingredient (if uncollected), 25% cat_food, 40% common ingredient (incl. pork)
      const roll = Math.random();
      if (roll < 0.2 && unownedOutfits.length > 0) {
        const picked =
          unownedOutfits[Math.floor(Math.random() * unownedOutfits.length)];
        reward = { kind: 'outfit', outfit: picked, isNew: true };
      } else if (roll < 0.35) {
        const picked = pickGachaIngredient(collectedDreamIds, 'dream');
        reward = { kind: 'ingredient', ingredient: picked };
      } else if (roll < 0.6) {
        const picked = pickGachaIngredient(collectedDreamIds, 'mine');
        reward = { kind: 'ingredient', ingredient: picked };
      } else {
        const picked = pickGachaIngredient(collectedDreamIds, 'common');
        reward = { kind: 'ingredient', ingredient: picked };
      }

      sfx.newyearFanfare();
      setLastReward(reward);
      setPulledThisOpen(true);
      setRolling(false);
      onPullResult(reward, GACHAPON_COST_PTS);
    }, 820);
  };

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
            className="flex max-h-[85vh] w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-amber-300/70 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-amber-100 bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-5 py-3.5 text-white">
              <div>
                <h3 className="text-base font-black tracking-wide">
                  🎰 跨年幸運轉蛋機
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

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="flex flex-col items-center gap-4 text-center">
                {/* Animated Capsule Stage */}
                <div className="relative flex h-36 w-full items-center justify-center rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-50 via-rose-50 to-amber-100/70 p-3">
                  {rolling ? (
                    <motion.div
                      animate={{
                        rotate: [0, -24, 24, -18, 18, 0],
                        scale: [1, 1.15, 0.96, 1.12, 1],
                      }}
                      transition={{ duration: 0.75, repeat: Infinity }}
                      className="text-6xl drop-shadow-md"
                    >
                      🔮
                    </motion.div>
                  ) : lastReward ? (
                    <motion.div
                      initial={{ scale: 0.6, opacity: 0, y: 8 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <div
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black shadow-xs ${
                          lastReward.kind === 'outfit'
                            ? 'bg-amber-400/90 text-stone-950'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        {lastReward.kind === 'outfit'
                          ? '獲得稀有衣服！'
                          : lastReward.ingredient.id === 'cat_food'
                            ? '獲得貓飼料！'
                            : '獲得食材！'}
                      </div>
                      <div className="text-4xl leading-none drop-shadow">
                        {lastReward.kind === 'outfit' ? (
                          lastReward.outfit.emoji
                        ) : (
                          <IngredientIcon
                            id={lastReward.ingredient.id}
                            emoji={lastReward.ingredient.emoji}
                            className="inline-block h-10 w-10"
                          />
                        )}
                      </div>
                      <div className="text-sm font-black text-stone-900">
                        {lastReward.kind === 'outfit'
                          ? lastReward.outfit.name
                          : lastReward.ingredient.name}
                      </div>
                      <div className="text-[11px] font-bold text-stone-600">
                        {lastReward.kind === 'outfit'
                          ? `${lastReward.outfit.desc}（已收入角色衣櫥）`
                          : lastReward.bonusPts
                            ? `手上已有物品，已折抵 +${lastReward.bonusPts} 積分！`
                            : lastReward.ingredient.id === 'cat_food'
                              ? '已拿到手上！'
                              : '已拿到手上！回中央下鍋試試看～'}
                      </div>
                      {lastReward.kind === 'outfit' && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.powerup();
                            onEquipOutfit(lastReward.outfit.id);
                          }}
                          className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 px-3 py-1 text-[11px] font-black text-white shadow-sm transition hover:brightness-110 active:scale-95"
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
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-stone-600">
                      <div className="text-5xl">🎰</div>
                      <p className="text-xs font-extrabold">
                        投幣轉一轉，看看會掉出什麼神秘驚喜！
                      </p>
                      <p className="text-[10px] font-semibold text-stone-500">
                        內容完全保密，全憑今天的手氣～
                      </p>
                    </div>
                  )}
                </div>

                {/* Pull Button */}
                <button
                  type="button"
                  disabled={pullBlocked}
                  onClick={handlePull}
                  className={`w-full rounded-2xl py-3 text-sm font-black shadow-md transition active:scale-[0.98] ${
                    rolling
                      ? 'cursor-wait bg-amber-400 text-stone-950'
                      : !pullBlocked
                        ? 'cursor-pointer bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 text-white hover:brightness-110'
                        : 'cursor-not-allowed bg-stone-200 text-stone-500'
                  }`}
                >
                  {rolling
                    ? '轉蛋滾動中...'
                    : pulledThisOpen
                      ? '本次已抽完（請關閉後再來）'
                      : hasCarriedIngredient
                        ? '手上已有食材（請先下鍋或丟棄）'
                        : canAfford
                          ? `轉一次（消耗 ${GACHAPON_COST_PTS} 積分）`
                          : `積分不足（需 ${GACHAPON_COST_PTS} 積分）`}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
