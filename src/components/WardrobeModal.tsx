import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Lock, Palette, Sparkles, X } from 'lucide-react';
import type { PlayerState } from '../platform/types';
import {
  getHatOption,
  getSuitColor,
  HAT_OPTIONS,
  sfx,
  SUIT_COLOR_OPTIONS,
} from '../platform/utils';
import { CrewmateBody } from './CrewmateAvatar';
import { HatThumbnail } from './HatGraphic';
import { getNyOutfitById, NY_RARE_OUTFITS } from './NewYearDecor';

interface WardrobeModalProps {
  open: boolean;
  me: PlayerState | undefined;
  players: PlayerState[];
  maxPlayers?: number;
  currentUserId: string;
  showRareOutfits?: boolean;
  onSelectColor: (colorId: string) => void;
  onSelectHat: (hatId: string | null) => void;
  onSelectOutfit?: (outfitId: string | null) => void;
  onClose: () => void;
}

export const WardrobeModal: React.FC<WardrobeModalProps> = ({
  open,
  me,
  players,
  maxPlayers = 8,
  currentUserId,
  showRareOutfits = false,
  onSelectColor,
  onSelectHat,
  onSelectOutfit,
  onClose,
}) => {
  // Optimistic preview state so selecting colors/hats/outfits updates the mirror immediately
  const [previewColor, setPreviewColor] = useState<string | undefined>(me?.color);
  const [previewHat, setPreviewHat] = useState<string | null>(me?.hat ?? null);
  const [previewOutfit, setPreviewOutfit] = useState<string | null>(me?.nyOutfit ?? null);

  useEffect(() => {
    setPreviewColor(me?.color);
  }, [me?.color, open]);

  useEffect(() => {
    setPreviewHat(me?.hat ?? null);
  }, [me?.hat, open]);

  useEffect(() => {
    setPreviewOutfit(me?.nyOutfit ?? null);
  }, [me?.nyOutfit, open]);

  const myColor = previewColor ?? me?.color;
  const myHat = previewHat;
  const myOutfit = previewOutfit;
  const ownedOutfits = me?.nyOutfits ?? [];
  const currentSuit = getSuitColor(myColor, currentUserId);
  const currentHatOpt = getHatOption(myHat);
  const currentOutfitOpt = getNyOutfitById(myOutfit);
  const renderRareOutfits =
    Boolean(onSelectOutfit) && (showRareOutfits || ownedOutfits.length > 0);

  // Allow duplicates in large rooms (>16 max players) or when all options are exhausted
  const allowDuplicateColors =
    maxPlayers > SUIT_COLOR_OPTIONS.length ||
    players.length > SUIT_COLOR_OPTIONS.length;
  const allowDuplicateHats =
    maxPlayers > HAT_OPTIONS.length || players.length > HAT_OPTIONS.length;

  // Map colors and hats currently worn by OTHER players
  const takenColorOwners = new Map<string, PlayerState>();
  const takenHatOwners = new Map<string, PlayerState>();
  for (const p of players) {
    if (p.id === currentUserId) continue;
    if (p.color && !allowDuplicateColors) takenColorOwners.set(p.color, p);
    if (p.hat && p.hat !== 'none' && !allowDuplicateHats) {
      takenHatOwners.set(p.hat, p);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/60 p-3 backdrop-blur-xs sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-stone-100 bg-gradient-to-r from-amber-50 via-rose-50/60 to-violet-50/60 px-5 py-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-black text-stone-900 sm:text-lg">
                  <span>🚪</span> 角色衣櫥
                </h2>
                <p className="text-[11px] font-semibold text-stone-500">
                  {allowDuplicateColors
                    ? '每次限 1 位玩家使用・多人派對開放自由重複配色'
                    : '每次限 1 位玩家使用・顏色與頭飾全房不可重複'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClose();
                }}
                aria-label="關閉衣櫥"
                className="cursor-pointer rounded-2xl border border-stone-200 bg-white p-2 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Pinned Live Dressing Mirror Preview (always visible while scrolling colors & hats!) */}
            <div className="shrink-0 border-b border-amber-200/70 bg-gradient-to-b from-[#fdf7ef] to-[#f4e8d8] px-4 pt-6 pb-3.5 shadow-inner sm:px-6">
              <div className="flex items-center justify-center gap-5 sm:gap-9">
                <div className="relative flex shrink-0 flex-col items-center pt-5">
                  <div className="absolute bottom-0 h-3 w-16 rounded-full bg-stone-900/20 blur-[2px]" />
                  <motion.div
                    key={`${currentSuit.id}-${myHat || 'none'}`}
                    initial={{ scale: 0.9, y: 4 }}
                    animate={{ scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                    className="scale-[0.82] origin-bottom sm:scale-100"
                  >
                    <CrewmateBody
                      color={myColor}
                      hat={myHat}
                      seed={currentUserId}
                      facing="right"
                      size="preview"
                    />
                  </motion.div>
                </div>

                <div className="min-w-0 text-left">
                  <div className="text-[10px] font-extrabold tracking-wide text-amber-800/75">
                    即時預覽
                  </div>
                  <div className="truncate text-lg font-black text-stone-900 sm:text-xl">
                    {me?.name || '玩家'}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200/90 bg-white px-2.5 py-1 text-[11px] font-extrabold text-stone-700 shadow-2xs sm:px-3 sm:text-xs">
                      <span
                        className="h-3 w-3 rounded-full border border-stone-900/25"
                        style={{ backgroundColor: currentSuit.body }}
                      />
                      {currentSuit.name}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200/90 bg-white px-2.5 py-1 text-[11px] font-extrabold text-stone-700 shadow-2xs sm:px-3 sm:text-xs">
                      {currentHatOpt ? (
                        <HatThumbnail hat={currentHatOpt.id} className="h-4 w-5" />
                      ) : (
                        <span className="text-xs leading-none">🚫</span>
                      )}
                      <span>{currentHatOpt ? currentHatOpt.name : '無頭飾'}</span>
                    </span>
                    {currentOutfitOpt && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-800 shadow-2xs sm:px-3 sm:text-xs">
                        <span>{currentOutfitOpt.emoji}</span>
                        <span>{currentOutfitOpt.name}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Scrollable Pickers Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
              {/* Section 1: Suit Color Picker (16 colors, no duplicates) */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-black text-stone-900 sm:text-sm">
                    <Palette className="h-4 w-4 text-rose-500" /> 角色顏色
                  </h3>
                  <span className="text-[11px] font-bold text-stone-400">
                    已被選擇的顏色會鎖定
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {SUIT_COLOR_OPTIONS.map((c) => {
                    const isSelected = currentSuit.id === c.id;
                    const owner = takenColorOwners.get(c.id);
                    const isTaken = Boolean(owner);
                    const isLight = c.id === 'cream' || c.id === 'yellow';
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={isTaken}
                        title={
                          isTaken
                            ? `${c.name}（${owner?.name} 使用中）`
                            : c.name
                        }
                        onClick={() => {
                          if (isTaken || isSelected) return;
                          sfx.click();
                          setPreviewColor(c.id);
                          onSelectColor(c.id);
                        }}
                        className={`group relative flex cursor-pointer flex-col items-center gap-1 rounded-2xl border p-2 transition disabled:cursor-not-allowed ${
                          isSelected
                            ? 'border-stone-900 bg-stone-900/5 ring-2 ring-rose-400'
                            : isTaken
                              ? 'border-stone-100 bg-stone-50 opacity-50'
                              : 'border-stone-200/80 bg-white hover:border-rose-300 hover:bg-rose-50/40 active:scale-95'
                        }`}
                      >
                        <div
                          className="relative flex h-8 w-8 items-center justify-center rounded-full border-2 border-stone-900/20 shadow-xs"
                          style={{
                            background: `linear-gradient(145deg, ${c.body} 55%, ${c.shade} 100%)`,
                          }}
                        >
                          {isSelected && (
                            <Check
                              className={`h-4 w-4 stroke-[3] ${
                                isLight ? 'text-stone-900' : 'text-white'
                              }`}
                            />
                          )}
                          {isTaken && (
                            <Lock
                              className={`h-3.5 w-3.5 stroke-[2.5] ${
                                isLight ? 'text-stone-800' : 'text-white'
                              }`}
                            />
                          )}
                        </div>
                        <span className="max-w-full truncate text-[10px] font-bold text-stone-600">
                          {isTaken ? owner?.name : c.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Headwear / Hat Picker (No Hat + 23 real vector Hats, no duplicates) */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-black text-stone-900 sm:text-sm">
                    <Sparkles className="h-4 w-4 text-amber-500" /> 頭飾外觀
                  </h3>
                  <span className="text-[11px] font-bold text-stone-400">
                    每種頭飾限 1 人配戴
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {/* None option (always available) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!myHat) return;
                      sfx.click();
                      setPreviewHat(null);
                      onSelectHat(null);
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 transition ${
                      !myHat
                        ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-300 hover:bg-amber-50/50'
                    }`}
                  >
                    <span className="flex h-7 w-9 items-center justify-center text-lg leading-none">
                      🚫
                    </span>
                    <span className="text-[11px] font-extrabold">無頭飾</span>
                  </button>

                  {HAT_OPTIONS.map((hat) => {
                    const isSelected = myHat === hat.id;
                    const owner = takenHatOwners.get(hat.id);
                    const isTaken = Boolean(owner);
                    return (
                      <button
                        key={hat.id}
                        type="button"
                        disabled={isTaken}
                        title={
                          isTaken
                            ? `${hat.name}（${owner?.name} 配戴中）`
                            : hat.name
                        }
                        onClick={() => {
                          if (isTaken || isSelected) return;
                          sfx.click();
                          setPreviewHat(hat.id);
                          onSelectHat(hat.id);
                        }}
                        className={`relative flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 transition disabled:cursor-not-allowed ${
                          isSelected
                            ? 'border-amber-500 bg-amber-50 text-stone-900 ring-2 ring-amber-400'
                            : isTaken
                              ? 'border-stone-100 bg-stone-50 text-stone-400 opacity-55'
                              : 'border-stone-200 bg-white text-stone-700 hover:border-amber-300 hover:bg-amber-50/40 active:scale-95'
                        }`}
                      >
                        {isTaken && (
                          <span className="absolute right-1.5 top-1.5 rounded-full bg-stone-200 p-0.5 text-stone-500">
                            <Lock className="h-2.5 w-2.5" />
                          </span>
                        )}
                        {isSelected && (
                          <span className="absolute right-1.5 top-1.5 rounded-full bg-amber-500 p-0.5 text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                        <HatThumbnail hat={hat.id} className="h-7 w-9" />
                        <span className="max-w-full truncate text-[11px] font-extrabold">
                          {isTaken ? `${owner?.name}` : hat.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Rare Outfits (unlocked via New Year Gachapon) */}
              {renderRareOutfits && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-black text-stone-900 sm:text-sm">
                      <span className="text-sm leading-none">👘</span> 稀有衣服
                    </h3>
                    <span className="text-[11px] font-bold text-stone-400">
                      已解鎖 {ownedOutfits.length}/{NY_RARE_OUTFITS.length}・轉蛋機獲得
                    </span>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setPreviewOutfit(null);
                        onSelectOutfit?.(null);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                        !myOutfit
                          ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-300'
                          : 'border-stone-200 bg-white hover:bg-stone-50'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-black text-stone-800">
                          預設服裝
                        </div>
                        <div className="text-[10px] font-semibold text-stone-500">
                          卸下稀有衣服，恢復原本太空裝顏色
                        </div>
                      </div>
                      {!myOutfit && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white">
                          <Check className="h-3 w-3" /> 穿戴中
                        </span>
                      )}
                    </button>

                    {NY_RARE_OUTFITS.map((outfit) => {
                      const owned = ownedOutfits.includes(outfit.id);
                      const equipped = myOutfit === outfit.id;
                      return (
                        <button
                          key={outfit.id}
                          type="button"
                          disabled={!owned}
                          onClick={() => {
                            if (!owned) return;
                            sfx.powerup();
                            const nextId = equipped ? null : outfit.id;
                            setPreviewOutfit(nextId);
                            onSelectOutfit?.(nextId);
                          }}
                          className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${
                            equipped
                              ? 'cursor-pointer border-rose-400 bg-rose-50 ring-1 ring-rose-300'
                              : owned
                                ? 'cursor-pointer border-stone-200 bg-white hover:border-amber-300 hover:bg-amber-50/40'
                                : 'cursor-not-allowed border-stone-100 bg-stone-50 opacity-70'
                          }`}
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xl shadow-xs ${outfit.swatchClass}`}
                          >
                            {outfit.emoji}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-xs font-black text-stone-900">
                              <span>{outfit.name}</span>
                              {!owned && <Lock className="h-3 w-3 text-stone-400" />}
                            </div>
                            <div className="truncate text-[10px] font-semibold text-stone-500">
                              {owned ? outfit.desc : `${outfit.desc}・轉蛋機獲得`}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                              equipped
                                ? 'bg-rose-500 text-white'
                                : owned
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-stone-200 text-stone-500'
                            }`}
                          >
                            {equipped ? '穿戴中' : owned ? '換上' : '未解鎖'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-end border-t border-stone-100 bg-stone-50/80 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  sfx.ready();
                  onClose();
                }}
                className="cursor-pointer rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-6 py-2.5 text-sm font-black text-white shadow-md transition hover:brightness-105 active:scale-95"
              >
                完成換裝
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
