import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bomb, Check, Sparkles, X } from 'lucide-react';
import { sfx } from '../platform/utils';
import {
  COMMON_INGREDIENTS,
  DREAM_INGREDIENT_COUNT,
  DREAM_INGREDIENTS,
  getIngredientSourceLabel,
  type HotpotIngredientDef,
} from './hotpot/hotpotData';
import { IngredientIcon } from './hotpot/IngredientIcon';
import type { HotpotLogEntry } from './hotpot/HotpotToastStack';

interface NewYearHotpotCenterProps {
  carriedIngredient: HotpotIngredientDef | null;
  collectedDreamIds: string[];
  dreamCounts?: Record<string, number>;
  commonCount: number;
  commonCounts?: Record<string, number>;
  specialLogs: HotpotLogEntry[];
  allDrops?: HotpotLogEntry[];
  clockNow?: number;
  splashTick: number;
  interactionLocked?: boolean;
  onDrop: () => void;
  onRequestDropWalk?: (onArrived: () => void) => void;
  onDrinkSoup: () => void;
  onLockedInteract?: () => void;
}

export const NewYearHotpotCenter: React.FC<NewYearHotpotCenterProps> = ({
  carriedIngredient,
  collectedDreamIds,
  dreamCounts = {},
  commonCount,
  commonCounts = {},
  specialLogs,
  allDrops,
  clockNow,
  splashTick,
  interactionLocked = false,
  onDrop,
  onRequestDropWalk,
  onDrinkSoup,
  onLockedInteract,
}) => {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [confirmDropItem, setConfirmDropItem] = useState<HotpotIngredientDef | null>(null);
  const [activeDrop, setActiveDrop] = useState<{
    key: string;
    ingredient: HotpotIngredientDef;
  } | null>(null);
  const dropSource = allDrops && allDrops.length > 0 ? allDrops : specialLogs;
  const lastDropIdRef = useRef<string | null>(dropSource[0]?.id ?? null);
  const clockNowRef = useRef<number>(clockNow ?? 0);
  useEffect(() => {
    clockNowRef.current = clockNow ?? Date.now();
  }, [clockNow]);

  const activeConfirmDropItem = carriedIngredient ? confirmDropItem : null;

  const collectedSet = useMemo(() => new Set(collectedDreamIds), [collectedDreamIds]);
  const dreamCount = collectedSet.size;
  const isGoldenPot = dreamCount >= DREAM_INGREDIENT_COUNT;
  const prevDreamCountRef = useRef<number>(dreamCount);
  const [dragonBurstKey, setDragonBurstKey] = useState(0);
  const showDragonBurst = isGoldenPot && dragonBurstKey > 0;

  // Trigger the dramatic Cooking Master Boy dragon & light burst ONCE when hitting 8/8!
  useEffect(() => {
    const prev = prevDreamCountRef.current;
    prevDreamCountRef.current = dreamCount;
    if (prev < DREAM_INGREDIENT_COUNT && dreamCount >= DREAM_INGREDIENT_COUNT) {
      const startTimer = window.setTimeout(() => {
        setDragonBurstKey((k) => k + 1);
      }, 0);
      const endTimer = window.setTimeout(() => {
        setDragonBurstKey(0);
      }, 5400);
      return () => {
        window.clearTimeout(startTimer);
        window.clearTimeout(endTimer);
      };
    }
  }, [dreamCount]);

  // Trigger drop-in splash animation whenever ANY new ingredient (common, dream, or mine) arrives
  useEffect(() => {
    const latest = dropSource[0];
    if (!latest || latest.id === lastDropIdRef.current) return;
    lastDropIdRef.current = latest.id;
    // Skip stale historical drops when returning from the backyard garden
    if (
      latest.at !== Number.MAX_SAFE_INTEGER &&
      Math.abs(clockNowRef.current - latest.at) > 15_000
    ) {
      return;
    }
    setActiveDrop({ key: latest.id, ingredient: latest.ingredient });
    const timer = window.setTimeout(() => {
      setActiveDrop((cur) => (cur?.key === latest.id ? null : cur));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [dropSource]);

  // Dynamic broth evolution: clear (清湯) -> amber (暖香高湯) -> creamy white (濃白龍骨湯) -> boiling gold (滾沸金湯)
  const hasDragonBone = collectedSet.has('dragon_bone_broth');
  const brothStage: 0 | 1 | 2 | 3 = isGoldenPot
    ? 3
    : hasDragonBone || dreamCount >= 4 || commonCount >= 10
      ? 2
      : dreamCount >= 1 || commonCount >= 3
        ? 1
        : 0;
  const soupPalette =
    brothStage === 3
      ? { top: '#fde047', mid: '#f59e0b', deep: '#b45309', highlight: '#fefce8', steamClass: 'bg-yellow-200/95', steamCount: 6, steamDur: 1.55, bubbleDur: 0.95 }
      : brothStage === 2
        ? { top: '#fef3c7', mid: '#f5e1b8', deep: '#b89460', highlight: '#fffdf7', steamClass: 'bg-white/90', steamCount: 5, steamDur: 1.85, bubbleDur: 1.2 }
        : brothStage === 1
          ? { top: '#fdba74', mid: '#ea580c', deep: '#9a3412', highlight: '#ffedd5', steamClass: 'bg-amber-50/80', steamCount: 4, steamDur: 2.1, bubbleDur: 1.4 }
          : { top: '#fef9c3', mid: '#e9c88a', deep: '#a47e45', highlight: '#fffef5', steamClass: 'bg-amber-50/55', steamCount: 3, steamDur: 2.55, bubbleDur: 1.85 };

  const handlePotClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (interactionLocked) {
      onLockedInteract?.();
      return;
    }
    if (carriedIngredient) {
      sfx.click();
      const targetItem = carriedIngredient;
      if (onRequestDropWalk) {
        onRequestDropWalk(() => setConfirmDropItem(targetItem));
      } else {
        setConfirmDropItem(targetItem);
      }
      return;
    }
    sfx.click();
    setSummaryOpen(true);
  };

  return (
    <>
      <div
        className="pointer-events-auto absolute left-1/2 top-[56%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
        style={{ zIndex: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Sculpted Shared Hotpot (sized to leave generous walking space for up to 30 players) */}
        <button
          type="button"
          onClick={handlePotClick}
          title={
            carriedIngredient &&
            carriedIngredient.id !== 'cat_food' &&
            carriedIngredient.id !== 'dog_food'
              ? `丟入 ${carriedIngredient.name}`
              : '查看夢幻火鍋進度'
          }
          aria-label={
            carriedIngredient &&
            carriedIngredient.id !== 'cat_food' &&
            carriedIngredient.id !== 'dog_food'
              ? `丟入 ${carriedIngredient.name}`
              : '查看夢幻火鍋進度'
          }
          className={`group relative flex h-12 w-14 cursor-pointer items-center justify-center transition-transform duration-200 hover:scale-[1.06] active:scale-95 sm:h-14 sm:w-[70px] ${
            isGoldenPot
              ? 'drop-shadow-[0_0_16px_rgba(250,204,21,0.95)]'
              : carriedIngredient &&
                  carriedIngredient.id !== 'cat_food' &&
                  carriedIngredient.id !== 'dog_food'
                ? 'drop-shadow-[0_0_14px_rgba(251,191,36,0.85)]'
                : ''
          }`}
        >
          {/* Ambient Hearth Firelight Glow on Floor */}
          <motion.div
            animate={{ scale: [0.96, 1.06, 0.96], opacity: isGoldenPot ? [0.65, 0.9, 0.65] : [0.42, 0.62, 0.42] }}
            transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
            className={`pointer-events-none absolute bottom-0 h-5 w-14 rounded-[50%] blur-md sm:h-6 sm:w-[70px] ${
              isGoldenPot ? 'bg-yellow-400/75' : 'bg-orange-500/50'
            }`}
          />

          {/* Cooking Master Boy (中華一番) One-Shot Golden Light Burst & Soaring Golden Dragon when hitting 8/8! */}
          {showDragonBurst && (
            <>
              {/* Blinding rotating golden sunburst rays radiating from the pot */}
              <motion.div
                key={`rays-${dragonBurstKey}`}
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.4, rotate: 0 }}
                animate={{
                  opacity: [0, 0.96, 0.88, 0],
                  scale: [0.4, 1.15, 1.08, 1.22],
                  rotate: 160,
                }}
                transition={{ duration: 5.0, times: [0, 0.14, 0.72, 1], ease: 'easeOut' }}
                className="pointer-events-none absolute left-1/2 top-[34%] h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-[340px] sm:w-[340px]"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.92) 0deg 8deg, rgba(250,204,21,0.06) 8deg 22.5deg)',
                  maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 12%, rgba(0,0,0,0.68) 46%, rgba(0,0,0,0) 72%)',
                  WebkitMaskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 12%, rgba(0,0,0,0.68) 46%, rgba(0,0,0,0) 72%)',
                }}
              />
              {/* Intense white-gold core flash rising from soup */}
              <motion.div
                key={`pillar-${dragonBurstKey}`}
                aria-hidden="true"
                initial={{ opacity: 0, scaleX: 0.5 }}
                animate={{ opacity: [0, 1, 0.75, 0], scaleX: [0.5, 1.2, 1.0, 0.7] }}
                transition={{ duration: 4.6, times: [0, 0.15, 0.68, 1], ease: 'easeOut' }}
                className="pointer-events-none absolute bottom-[52%] left-1/2 h-36 w-20 -translate-x-1/2 rounded-full bg-gradient-to-t from-yellow-300/95 via-amber-100/75 to-transparent blur-md sm:h-48 sm:w-28"
              />
              {/* Soaring Golden Eastern Dragon (金龍昇天) erupting from the pot! */}
              <motion.svg
                key={`dragon-${dragonBurstKey}`}
                aria-hidden="true"
                viewBox="0 0 220 200"
                initial={{ y: 20, x: -4, opacity: 0, scale: 0.62 }}
                animate={{
                  y: [20, -24, -30, -48],
                  x: [-4, 8, -6, 2],
                  opacity: [0, 1, 1, 0],
                  scale: [0.62, 1.06, 1.1, 0.92],
                }}
                transition={{
                  duration: 5.0,
                  times: [0, 0.22, 0.74, 1],
                  ease: 'easeOut',
                }}
                className="pointer-events-none absolute -top-24 left-1/2 z-20 h-40 w-44 -translate-x-1/2 overflow-visible drop-shadow-[0_0_16px_rgba(250,204,21,0.95)] sm:-top-32 sm:h-52 sm:w-56"
              >
                <defs>
                  <linearGradient id="nyGoldDragonBody" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="45%" stopColor="#facc15" />
                    <stop offset="85%" stopColor="#fef08a" />
                    <stop offset="100%" stopColor="#ffffff" />
                  </linearGradient>
                  <linearGradient id="nyGoldDragonMane" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#dc2626" />
                    <stop offset="100%" stopColor="#f97316" />
                  </linearGradient>
                </defs>
                {/* Swirling auspicious clouds around base */}
                <path
                  d="M68 158 C56 156, 54 142, 68 140 C72 130, 92 128, 98 140 C110 138, 114 156, 98 158 Z"
                  fill="#fef9c3"
                  opacity="0.72"
                />
                <path
                  d="M126 146 C116 144, 116 132, 128 130 C134 122, 150 122, 154 132 C164 134, 162 146, 150 146 Z"
                  fill="#fef3c7"
                  opacity="0.68"
                />
                {/* Dragon serpentine body outline & glowing gold fill */}
                <path
                  d="M108 176 C84 158, 146 140, 126 112 C106 84, 58 96, 74 64 C84 44, 116 38, 138 50"
                  fill="none"
                  stroke="#92400e"
                  strokeWidth="22"
                  strokeLinecap="round"
                />
                <path
                  d="M108 176 C84 158, 146 140, 126 112 C106 84, 58 96, 74 64 C84 44, 116 38, 138 50"
                  fill="none"
                  stroke="url(#nyGoldDragonBody)"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                {/* Belly cream highlight ribbon */}
                <path
                  d="M108 175 C87 158, 144 140, 126 114 C107 87, 63 97, 77 67 C86 48, 115 43, 136 52"
                  fill="none"
                  stroke="#fffbeb"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray="6 5"
                  opacity="0.88"
                />
                {/* Flame-red dorsal spine fins */}
                <path d="M122 126 L136 119 L127 110 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1" />
                <path d="M103 95 L112 82 L117 94 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1" />
                <path d="M74 74 L63 63 L77 62 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1" />
                <path d="M98 46 L94 31 L107 41 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1" />
                {/* Cute fierce Eastern dragon claws */}
                <path d="M120 112 L134 110 M131 107 L137 110 L132 114" fill="none" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M78 78 L92 84 M88 81 L94 85 L88 88" fill="none" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                {/* Ornate Golden Dragon Head */}
                <g transform="translate(136, 48)">
                  {/* Flowing crimson mane behind head */}
                  <path d="M-8 -10 L-22 -24 L-12 -6 L-24 -8 L-10 4 Z" fill="url(#nyGoldDragonMane)" stroke="#7c2d12" strokeWidth="1.2" strokeLinejoin="round" />
                  {/* Antlers */}
                  <path d="M-4 -11 L-12 -28 L-18 -26 M-12 -28 L-9 -34" fill="none" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 -12 L2 -30 L-3 -33 M2 -30 L9 -33" fill="none" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  {/* Snout & upper jaw */}
                  <path d="M-12 -8 C-2 -18, 16 -14, 24 -3 L29 1 L18 5 L6 3 L-6 10 Z" fill="url(#nyGoldDragonBody)" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" />
                  {/* Open roaring lower jaw */}
                  <path d="M-2 7 L20 12 L16 17 L-5 13 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="1.6" strokeLinejoin="round" />
                  {/* Roaring crimson mouth & golden fangs */}
                  <path d="M4 3 L19 6 L16 12 L2 9 Z" fill="#991b1b" />
                  <path d="M12 4 L14 8 L16 5 Z M15 11 L17 7 L18 11 Z" fill="#ffffff" />
                  {/* Fierce glowing amber eye */}
                  <ellipse cx="7" cy="-4" rx="4" ry="2.8" fill="#fef08a" stroke="#78350f" strokeWidth="1.2" />
                  <circle cx="8" cy="-4" r="1.4" fill="#dc2626" />
                  {/* Flowing golden dragon whiskers */}
                  <path d="M22 0 Q38 -12 48 -2" fill="none" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M20 4 Q36 10 46 2" fill="none" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
                </g>
                {/* Glowing Dragon Pearl (龍珠) */}
                <circle cx="192" cy="40" r="9.5" fill="#fef08a" opacity="0.55" />
                <circle cx="192" cy="40" r="5.8" fill="#ffffff" stroke="#f59e0b" strokeWidth="1.8" />
                {/* Ascending gold sparkles */}
                <path d="M52 108 L55 114 L61 117 L55 120 L52 126 L49 120 L43 117 L49 114 Z" fill="#ffffff" />
                <path d="M168 92 L170 96 L174 98 L170 100 L168 104 L166 100 L162 98 L166 96 Z" fill="#fef08a" />
                <path d="M62 28 L64 33 L69 35 L64 37 L62 42 L60 37 L55 35 L60 33 Z" fill="#fef08a" />
              </motion.svg>
            </>
          )}

          {/* Curved Rising Steam Plumes (density scales with broth stage) */}
          <div className="pointer-events-none absolute -top-2.5 inset-x-0 flex justify-center gap-1 sm:-top-3 sm:gap-1.5">
            {Array.from({ length: soupPalette.steamCount }).map((_, idx) => (
              <motion.span
                key={`${brothStage}-${idx}`}
                animate={{
                  y: brothStage === 3 ? [4, -14] : brothStage === 2 ? [4, -12] : [4, -9],
                  x: [0, idx % 2 === 0 ? 2.5 : -2.5, 0],
                  opacity: [0, activeDrop ? 0.92 : brothStage >= 2 ? 0.8 : 0.56, 0],
                  scale: [0.7, activeDrop ? 1.3 : brothStage === 3 ? 1.24 : brothStage === 2 ? 1.12 : 1.0],
                }}
                transition={{
                  repeat: Infinity,
                  duration: soupPalette.steamDur + (idx % 3) * 0.25,
                  delay: idx * 0.32,
                  ease: 'easeOut',
                }}
                className={`block h-3.5 w-1.5 rounded-full blur-[1.5px] sm:h-4 sm:w-2 ${soupPalette.steamClass}`}
              />
            ))}
          </div>

          {/* Main Pot Container (with juicy squash & stretch on drop) */}
          <motion.div
            key={splashTick}
            initial={splashTick > 0 ? { scaleX: 1.08, scaleY: 0.91, y: 2 } : false}
            animate={{ scaleX: 1, scaleY: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 15 }}
            className="relative h-full w-full"
          >
            {/* Finely Illustrated 2.5D Silver Cast-Iron Hotpot (SVG) */}
            <svg
              viewBox="0 0 220 170"
              className="h-full w-full overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.52)]"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="nyWoodMat" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stopColor="#854d27" />
                  <stop offset="70%" stopColor="#5c3116" />
                  <stop offset="100%" stopColor="#35190b" />
                </radialGradient>
                <linearGradient id="nyPotBody" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="22%" stopColor="#94a3b8" />
                  <stop offset="46%" stopColor="#e2e8f0" />
                  <stop offset="68%" stopColor="#94a3b8" />
                  <stop offset="88%" stopColor="#475569" />
                  <stop offset="100%" stopColor="#334155" />
                </linearGradient>
                <linearGradient id="nyPotShade" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
                  <stop offset="50%" stopColor="#cbd5e1" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.52" />
                </linearGradient>
                <linearGradient id="nySteelRim" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="35%" stopColor="#cbd5e1" />
                  <stop offset="70%" stopColor="#64748b" />
                  <stop offset="100%" stopColor="#e2e8f0" />
                </linearGradient>
                <radialGradient id="nyBroth" cx="46%" cy="42%" r="58%">
                  <stop offset="0%" stopColor={soupPalette.highlight} />
                  <stop offset="35%" stopColor={soupPalette.top} />
                  <stop offset="76%" stopColor={soupPalette.mid} />
                  <stop offset="100%" stopColor={soupPalette.deep} />
                </radialGradient>
                <linearGradient id="nyBand" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="28%" stopColor="#e2e8f0" />
                  <stop offset="50%" stopColor="#f8fafc" />
                  <stop offset="74%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
                <linearGradient id="nyLadle" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="60%" stopColor="#94a3b8" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
              </defs>

              <ellipse cx="110" cy="144" rx="92" ry="20" fill="url(#nyWoodMat)" stroke="#2c1509" strokeWidth="2.5" />
              <ellipse cx="110" cy="142" rx="84" ry="15" fill="none" stroke="#c28d5b" strokeWidth="1" opacity="0.32" />

              <path
                d="M44 128 C44 146, 176 146, 176 128 L170 112 L50 112 Z"
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="2.4"
              />
              {[68, 92, 116, 140].map((vx) => (
                <rect key={vx} x={vx} y="124" width="12" height="6" rx="3" fill={isGoldenPot ? '#facc15' : '#f97316'} opacity="0.9">
                  <animate
                    attributeName="opacity"
                    values="0.55;1;0.65;0.95;0.55"
                    dur="1.6s"
                    begin={`${(vx % 7) * 0.15}s`}
                    repeatCount="indefinite"
                  />
                </rect>
              ))}

              <g>
                <path d="M36 74 C12 72, 10 98, 38 98" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
                <path d="M36 74 C12 72, 10 98, 38 98" fill="none" stroke="url(#nySteelRim)" strokeWidth="7.5" strokeLinecap="round" />
                <circle cx="38" cy="75" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
                <circle cx="40" cy="96" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
              </g>
              <g>
                <path d="M184 74 C208 72, 210 98, 182 98" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
                <path d="M184 74 C208 72, 210 98, 182 98" fill="none" stroke="url(#nySteelRim)" strokeWidth="7.5" strokeLinecap="round" />
                <circle cx="182" cy="75" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
                <circle cx="180" cy="96" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
              </g>

              <path d="M32 68 C26 116, 56 132, 110 132 C164 132, 194 116, 188 68 Z" fill="url(#nyPotBody)" stroke="#0f172a" strokeWidth="2.6" />
              <path d="M32 68 C26 116, 56 132, 110 132 C164 132, 194 116, 188 68 Z" fill="url(#nyPotShade)" />
              <path d="M35 89 Q110 112 185 89 L182 101 Q110 123 38 101 Z" fill="url(#nyBand)" opacity="0.82" />
              <path d="M35 89 Q110 112 185 89" fill="none" stroke="#f8fafc" strokeWidth="1.4" opacity="0.85" />
              <path d="M38 101 Q110 123 182 101" fill="none" stroke="#334155" strokeWidth="1.3" opacity="0.7" />
              {[56, 82, 110, 138, 164].map((rx) => (
                <circle
                  key={rx}
                  cx={rx}
                  cy={rx === 110 ? 105 : Math.abs(rx - 110) < 35 ? 103.5 : 99.5}
                  r="1.9"
                  fill="#f8fafc"
                  stroke="#334155"
                  strokeWidth="0.8"
                  opacity="0.9"
                />
              ))}
              <path d="M54 78 C50 100, 60 114, 74 120" fill="none" stroke="#ffffff" strokeWidth="4.8" strokeLinecap="round" opacity="0.34" />
              <path d="M84 82 C82 101, 86 115, 92 123" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.24" />

              <g transform="rotate(28 164 46)">
                <rect x="156" y="14" width="8" height="56" rx="4" fill="url(#nyLadle)" stroke="#334155" strokeWidth="1.5" />
                <circle cx="160" cy="18" r="2.2" fill="#1e293b" />
              </g>

              <ellipse cx="110" cy="66" rx="82" ry="38" fill="#1e293b" stroke="url(#nySteelRim)" strokeWidth="5.8" />
              <ellipse cx="110" cy="66" rx="75" ry="33" fill="#0f172a" />
              <ellipse cx="110" cy="67" rx="72" ry="30.5" fill="url(#nyBroth)" />
              <path d="M56 58 Q110 38 164 58" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.32" />
              <ellipse
                cx="110"
                cy="67"
                rx="56"
                ry="22"
                fill="none"
                stroke={isGoldenPot ? '#fef08a' : '#ffffff'}
                strokeWidth={isGoldenPot ? '2' : '1'}
                opacity={isGoldenPot ? '0.68' : '0.22'}
              />
            </svg>

            {/* Simmer Bubbles Positioned Inside Soup Surface */}
            <div className="pointer-events-none absolute left-1/2 top-[39.5%] flex h-[34%] w-[64%] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
              {[
                { left: '16%', top: '34%', d: 0, minStage: 0 },
                { left: '78%', top: '28%', d: 0.45, minStage: 0 },
                { left: '54%', top: '76%', d: 0.9, minStage: 0 },
                { left: '28%', top: '72%', d: 1.25, minStage: 1 },
                { left: '46%', top: '26%', d: 0.65, minStage: 2 },
                { left: '68%', top: '58%', d: 1.05, minStage: 2 },
              ]
                .filter((b) => brothStage >= b.minStage)
                .map((b, i) => (
                  <motion.span
                    key={i}
                    animate={{ scale: [0.5, 1.35, 0.5], opacity: [0.3, 0.92, 0.3] }}
                    transition={{ repeat: Infinity, duration: soupPalette.bubbleDur, delay: b.d }}
                    className={`pointer-events-none absolute h-2 w-2 rounded-full shadow-xs ${
                      brothStage === 3
                        ? 'bg-yellow-100'
                        : brothStage === 2
                          ? 'bg-white/95'
                          : 'bg-amber-50/85'
                    }`}
                    style={{ left: b.left, top: b.top }}
                  />
                ))}
            </div>

            {/* Active Ingredient Drop-In Splash Animation */}
            <AnimatePresence>
              {activeDrop && (
                <div
                  key={activeDrop.key}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <motion.span
                    initial={{ y: -52, scale: 1.2, rotate: -26, opacity: 1 }}
                    animate={{
                      y: [-52, -6, -16, -4],
                      scale: [1.2, 0.95, 0.8, 0.2],
                      rotate: [-26, 6, 12, 18],
                      opacity: [1, 1, 0.95, 0],
                    }}
                    transition={{ duration: 0.62, times: [0, 0.42, 0.65, 1], ease: 'easeIn' }}
                    className="absolute top-[36%] text-2xl leading-none drop-shadow-[0_0_12px_rgba(251,191,36,1)] sm:text-3xl"
                  >
                    <IngredientIcon
                      id={activeDrop.ingredient.id}
                      emoji={activeDrop.ingredient.emoji}
                      className="inline-block h-6 w-6 sm:h-7 sm:w-7"
                    />
                  </motion.span>
                  <motion.span
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: [0.3, 1.5], opacity: [0, 0.95, 0] }}
                    transition={{ duration: 0.65, delay: 0.22, ease: 'easeOut' }}
                    className={`absolute top-[39%] h-5 w-12 -translate-y-1/2 rounded-[50%] border-2 sm:h-6 sm:w-16 ${
                      activeDrop.ingredient.tier === 'mine' ? 'border-rose-400' : 'border-amber-200'
                    }`}
                  />
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        </button>

      </div>

      {/* Hotpot Content & Drink Soup Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {summaryOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSummaryOpen(false)}
                className="fixed inset-0 z-[120] flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.92, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 8 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  onClick={(e) => e.stopPropagation()}
                  className={`flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border bg-white shadow-2xl ${
                    isGoldenPot ? 'border-yellow-400 ring-2 ring-yellow-200/80' : 'border-amber-300/60'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between border-b px-5 py-3.5 ${
                      isGoldenPot
                        ? 'border-yellow-200 bg-gradient-to-r from-yellow-100 via-amber-100 to-yellow-50'
                        : 'border-amber-100 bg-gradient-to-r from-amber-50 to-rose-50'
                    }`}
                  >
                    <div>
                      <h3 className="text-base font-black text-stone-900">
                        {isGoldenPot ? '✨ 金色夢幻圍爐鍋' : '🍲 夢幻圍爐鍋進度'}
                      </h3>
                      <p className="text-[11px] font-semibold text-stone-600">
                        已收集夢幻食材{' '}
                        <strong className="text-amber-700">
                          {dreamCount}/{DREAM_INGREDIENT_COUNT}
                        </strong>
                        {' · '}一般食材共 <strong className="text-stone-800">{commonCount}</strong> 份
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSummaryOpen(false)}
                      className="cursor-pointer rounded-xl p-1.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-700"
                      aria-label="關閉火鍋紀錄"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto p-4">
                    {/* Drink Soup Action Button */}
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDrinkSoup();
                          setSummaryOpen(false);
                        }}
                        className={`w-full cursor-pointer rounded-2xl py-2.5 text-sm font-black shadow-md transition active:scale-[0.98] ${
                          isGoldenPot
                            ? 'bg-gradient-to-r from-yellow-400 via-amber-500 to-orange-500 text-stone-950 hover:brightness-105'
                            : dreamCount >= 2
                              ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white hover:brightness-105'
                              : 'bg-stone-800 text-amber-100 hover:bg-stone-700'
                        }`}
                      >
                        {dreamCount >= 8
                          ? '🌸 喝下黃金神湯（觸發開心小花特效！）'
                          : `🥣 喝一口暖呼呼的湯（${dreamCount}/8 夢幻食材）`}
                      </button>
                      <div className="flex flex-wrap items-center justify-center gap-1 text-[10px] font-bold">
                        <span
                          className={`rounded-full px-2.5 py-0.5 ${
                            dreamCount >= 8
                              ? 'bg-pink-100 text-pink-900 ring-1 ring-pink-300'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {dreamCount >= 8
                            ? '✅ 已解鎖：🌸 開心小花特效'
                            : '🌸 集滿 8 種解鎖開心小花特效'}
                        </span>
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800 ring-1 ring-amber-200">
                          💡 聚光燈・變大・變貓咪請至扭蛋機兌換
                        </span>
                      </div>
                    </div>

                    {/* 8 Dream Ingredients Checklist */}
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs font-black text-stone-700">
                        <span>夢幻食材清單（集齊 8 種變金鍋！）</span>
                        <span className="font-mono text-amber-700">
                          {dreamCount}/{DREAM_INGREDIENT_COUNT}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {DREAM_INGREDIENTS.map((ing) => {
                          const has = collectedSet.has(ing.id);
                          const qty = dreamCounts[ing.id] ?? (has ? 1 : 0);
                          return (
                            <div
                              key={ing.id}
                              className={`flex flex-col rounded-xl border px-2.5 py-2 text-left transition ${
                                has
                                  ? 'border-amber-400 bg-amber-50/90 text-amber-950 shadow-xs'
                                  : 'items-center justify-center border-dashed border-stone-200 bg-stone-50/70 text-stone-400'
                              }`}
                            >
                              {has ? (
                                <div className="flex min-h-[34px] flex-col justify-center gap-0.5">
                                  <div className="flex items-center justify-between gap-1 text-xs font-black">
                                    <span className="truncate">
                                      <span>{ing.emoji}</span> {ing.name}
                                    </span>
                                    <span className="inline-flex shrink-0 items-center gap-0.5">
                                      <span className="rounded bg-amber-200/90 px-1 py-[1px] font-mono text-[10px] font-black leading-none text-amber-900 tabular-nums">
                                        ×{qty}
                                      </span>
                                      <Check className="h-3 w-3 shrink-0 text-amber-600" />
                                    </span>
                                  </div>
                                  <div className="truncate text-[9.5px] font-bold text-amber-800/75">
                                    取得：{getIngredientSourceLabel(ing.source)}
                                  </div>
                                </div>
                              ) : (
                                <div className="flex min-h-[34px] items-center justify-center text-base font-black text-stone-400">
                                  ?
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Common Ingredients Quantity Breakdown */}
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs font-black text-stone-700">
                        <span>一般食材數量</span>
                        <span className="font-mono text-stone-600">
                          共 {commonCount} 份
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                        {COMMON_INGREDIENTS.map((ing) => {
                          const qty = commonCounts[ing.id] ?? 0;
                          return (
                            <div
                              key={ing.id}
                              className={`flex items-center justify-between rounded-xl border px-2 py-1.5 text-[11px] font-bold ${
                                qty > 0
                                  ? 'border-stone-300 bg-white text-stone-800 shadow-2xs'
                                  : 'border-dashed border-stone-200 bg-stone-50/70 text-stone-400'
                              }`}
                            >
                              <span className="truncate">
                                <IngredientIcon id={ing.id} emoji={ing.emoji} /> {ing.name}
                              </span>
                              <span className="ml-1 shrink-0 font-mono text-[10px] font-black tabular-nums">
                                ×{qty}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Special Ingredient Logs only (no common spam) */}
                    <div>
                      <div className="mb-2 text-xs font-black text-stone-700">
                        特殊食材投放紀錄
                      </div>
                      {specialLogs.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-3 text-center text-xs font-bold text-stone-400">
                          尚未有人投入特殊食材～
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {specialLogs.slice(0, 15).map((entry) => {
                            const isMine = entry.ingredient.tier === 'mine';
                            return (
                              <div
                                key={entry.id}
                                className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-xs font-bold ${
                                  isMine
                                    ? 'border-rose-300 bg-rose-50 text-rose-900'
                                    : 'border-amber-300 bg-amber-50/90 text-amber-950'
                                }`}
                              >
                                <span className="truncate">
                                  <strong className="text-stone-900">{entry.playerName}</strong>{' '}
                                  放進了{' '}
                                  <span className={isMine ? 'text-rose-700' : 'text-amber-700'}>
                                    <IngredientIcon
                                      id={entry.ingredient.id}
                                      emoji={entry.ingredient.emoji}
                                    />{' '}
                                    {entry.ingredient.name}
                                  </span>
                                  {isMine && (
                                    <span className="ml-1 text-[10px] font-black text-rose-600">
                                      （清空重置）
                                    </span>
                                  )}
                                </span>
                                {isMine ? (
                                  <Bomb className="ml-1.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                                ) : (
                                  <Sparkles className="ml-1.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Confirm Hotpot Drop Modal (prevents accidentally dropping pet items into hotpot) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activeConfirmDropItem && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setConfirmDropItem(null)}
                className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/55 p-4 backdrop-blur-xs"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.92, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 8 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-xs overflow-hidden rounded-3xl border border-amber-300/70 bg-white shadow-2xl"
                >
                  <div className="bg-gradient-to-r from-amber-50 to-orange-50 px-5 pt-5 pb-4 text-center">
                    <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-amber-200/70">
                      <IngredientIcon
                        id={activeConfirmDropItem.id}
                        emoji={activeConfirmDropItem.emoji}
                        className="h-9 w-9 text-3xl"
                      />
                    </div>
                    <h3 className="text-base font-black text-stone-900">
                      確定要丟進火鍋嗎？
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-stone-600">
                      準備把「<strong className="text-amber-700">{activeConfirmDropItem.name}</strong>」投入圍爐火鍋
                    </p>
                    {(activeConfirmDropItem.id === 'cat_food' ||
                      activeConfirmDropItem.id === 'sea_bream') && (
                      <p className="mt-2 rounded-xl border border-amber-200 bg-amber-100/80 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                        🐱 提示：這份物品也可以拿去餵廣場的橘貓喔！
                      </p>
                    )}
                    {(activeConfirmDropItem.id === 'dog_food' ||
                      activeConfirmDropItem.id === 'fresh_beef') && (
                      <p className="mt-2 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-sky-800">
                        🐶 提示：這份物品也可以拿去餵廣場的邊牧小狗喔！
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 border-t border-stone-100 bg-white px-4 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setConfirmDropItem(null);
                      }}
                      className="flex-1 cursor-pointer rounded-2xl border border-stone-200 bg-stone-100 py-2 text-xs font-black text-stone-700 transition hover:bg-stone-200 active:scale-[0.98]"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDropItem(null);
                        onDrop();
                      }}
                      className="flex-1 cursor-pointer rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 py-2 text-xs font-black text-white shadow-sm transition hover:brightness-105 active:scale-[0.98]"
                    >
                      確定下鍋
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
