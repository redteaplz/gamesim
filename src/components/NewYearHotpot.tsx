import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Check, Sparkles, X } from 'lucide-react';
import type {
  GardenPlotActionResult,
  GardenPlotRecord,
  NyBuffState,
  PlayerState,
} from '../platform/types';
import { sfx } from '../platform/utils';
import { GARDEN_LAYOUT, getGardenPlotRects } from '../stage/pixi/drawGarden';
import type { GardenVisualState } from '../stage/pixi/types';

export interface HotpotIngredientDef {
  id: string;
  name: string;
  emoji: string;
  source: 'fish' | 'garden' | 'box' | 'gacha';
  rare?: boolean;
  points?: number;
}

export const HOTPOT_INGREDIENTS: HotpotIngredientDef[] = [
  // Fishing pool
  { id: 'fish', name: '鮮魚', emoji: '🐟', source: 'fish', points: 10 },
  { id: 'shrimp', name: '鮮蝦', emoji: '🦐', source: 'fish', points: 10 },
  { id: 'meatball', name: '貢丸', emoji: '🍢', source: 'fish', points: 10 },
  { id: 'lobster', name: '巨大龍蝦', emoji: '🦞', source: 'fish', rare: true, points: 50 },
  // Garden farm plots
  { id: 'cabbage', name: '高麗菜', emoji: '🥬', source: 'garden', points: 10 },
  { id: 'mushroom', name: '金針菇', emoji: '🍄', source: 'garden', points: 10 },
  { id: 'corn', name: '玉米', emoji: '🌽', source: 'garden', points: 10 },
  { id: 'gold_cabbage', name: '黃金高麗菜', emoji: '✨🥬', source: 'garden', rare: true, points: 50 },
  // Gachapon ultra-rare ingredients
  { id: 'king_crab', name: '帝王蟹', emoji: '🦀', source: 'gacha', rare: true, points: 120 },
  { id: 'truffle_wagyu', name: '松露和牛', emoji: '🥩✨', source: 'gacha', rare: true, points: 120 },
  { id: 'golden_fish', name: '黃金鯉魚', emoji: '🐠✨', source: 'gacha', rare: true, points: 120 },
  // Freezer box (legacy log support)
  { id: 'wagyu', name: '和牛', emoji: '🥩', source: 'box', points: 20 },
  { id: 'noodles', name: '王子麵', emoji: '🍜', source: 'box', points: 10 },
  { id: 'dumpling', name: '蛋餃', emoji: '🥟', source: 'box', points: 10 },
];

export function getIngredientById(id: string | null | undefined): HotpotIngredientDef | null {
  if (!id) return null;
  return HOTPOT_INGREDIENTS.find((item) => item.id === id) ?? null;
}

export function getIngredientPoints(ingredient: HotpotIngredientDef | null | undefined): number {
  if (!ingredient) return 0;
  if (typeof ingredient.points === 'number') return ingredient.points;
  return ingredient.rare ? 50 : 10;
}

export function getGachaIngredients(): HotpotIngredientDef[] {
  return HOTPOT_INGREDIENTS.filter((item) => item.source === 'gacha');
}

export function pickIngredientBySource(
  source: 'fish' | 'garden' | 'box',
  buffKind?: 'good' | 'bad' | null
): HotpotIngredientDef {
  const pool = HOTPOT_INGREDIENTS.filter((item) => item.source === source);
  const rare = pool.find((item) => item.rare);
  const commons = pool.filter((item) => !item.rare);
  const rareChance =
    buffKind === 'bad'
      ? 0
      : (source === 'fish' || source === 'garden') && buffKind === 'good'
        ? 0.42
        : 0.08;
  if (rare && Math.random() < rareChance) return rare;
  return commons[Math.floor(Math.random() * commons.length)] || pool[0];
}

export interface HotpotLogEntry {
  id: string;
  playerName: string;
  ingredient: HotpotIngredientDef;
  at: number;
}

interface NewYearHotpotCenterProps {
  carriedIngredient: HotpotIngredientDef | null;
  totalCount: number;
  counts: Record<string, number>;
  logs: HotpotLogEntry[];
  splashTick: number;
  onDrop: () => void;
}

export const NewYearHotpotCenter: React.FC<NewYearHotpotCenterProps> = ({
  carriedIngredient,
  totalCount,
  counts,
  logs,
  splashTick,
  onDrop,
}) => {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [activeDrop, setActiveDrop] = useState<{
    key: string;
    ingredient: HotpotIngredientDef;
  } | null>(null);
  const lastLogIdRef = useRef<string | null>(logs[0]?.id ?? null);

  // Trigger drop-in splash animation whenever a new ingredient arrives (self or others)
  useEffect(() => {
    const latest = logs[0];
    if (!latest || latest.id === lastLogIdRef.current) return;
    lastLogIdRef.current = latest.id;
    setActiveDrop({ key: latest.id, ingredient: latest.ingredient });
    const timer = window.setTimeout(() => {
      setActiveDrop((cur) => (cur?.key === latest.id ? null : cur));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [logs]);

  // Subtle soup color enrichment as more ingredients are dropped in
  const soupPalette =
    totalCount >= 18
      ? { top: '#fb923c', mid: '#ea580c', deep: '#991b1b', highlight: '#fed7aa' }
      : totalCount >= 8
        ? { top: '#fbbf24', mid: '#f59e0b', deep: '#b45309', highlight: '#fef3c7' }
        : { top: '#fde68a', mid: '#fbbf24', deep: '#d97706', highlight: '#fef9c3' };

  const handlePotClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (carriedIngredient) {
      onDrop();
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
        {/* Callout badge when player is holding an ingredient */}
        <AnimatePresence>
          {carriedIngredient && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: [0, -3, 0], scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.9 }}
              transition={{ y: { repeat: Infinity, duration: 1.5, ease: 'easeInOut' } }}
              onClick={handlePotClick}
              className="mb-1.5 cursor-pointer whitespace-nowrap rounded-full border border-amber-200 bg-gradient-to-r from-amber-500 to-rose-500 px-3 py-0.5 text-[10px] font-black text-white shadow-lg ring-2 ring-amber-200/70 sm:text-xs"
            >
              點我下鍋：{carriedIngredient.emoji} {carriedIngredient.name}
            </motion.button>
          )}
        </AnimatePresence>

        {/* Big Sculpted Shared Hotpot */}
        <button
          type="button"
          onClick={handlePotClick}
          title={carriedIngredient ? `丟入 ${carriedIngredient.name}` : '查看火鍋紀錄'}
          aria-label={carriedIngredient ? `丟入 ${carriedIngredient.name}` : '查看火鍋紀錄'}
          className={`group relative flex h-32 w-40 cursor-pointer items-center justify-center transition-transform duration-200 hover:scale-[1.04] active:scale-95 sm:h-40 sm:w-48 ${
            carriedIngredient ? 'drop-shadow-[0_0_24px_rgba(251,191,36,0.85)]' : ''
          }`}
        >
          {/* Ambient Hearth Firelight Glow on Floor */}
          <motion.div
            animate={{ scale: [0.96, 1.06, 0.96], opacity: [0.42, 0.62, 0.42] }}
            transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
            className="pointer-events-none absolute bottom-1 h-12 w-36 rounded-[50%] bg-orange-500/50 blur-lg sm:h-14 sm:w-44"
          />

          {/* Curved Rising Steam Plumes */}
          <div className="pointer-events-none absolute -top-6 inset-x-0 flex justify-center gap-3 sm:-top-9">
            {[0, 1, 2, 3].map((idx) => (
              <motion.span
                key={idx}
                animate={{
                  y: [8, -20],
                  x: [0, idx % 2 === 0 ? 5 : -5, 0],
                  opacity: [0, activeDrop ? 0.85 : 0.65, 0],
                  scale: [0.75, activeDrop ? 1.5 : 1.25],
                }}
                transition={{
                  repeat: Infinity,
                  duration: 2.2 + idx * 0.3,
                  delay: idx * 0.45,
                  ease: 'easeOut',
                }}
                className="block h-7 w-2.5 rounded-full bg-amber-50/75 blur-[2.5px] sm:h-9 sm:w-3.5"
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
            {/* Finely Illustrated 2.5D Earthen Cast-Iron Hotpot (SVG) */}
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

              {/* Wooden Table Mat / Bamboo Coaster */}
              <ellipse cx="110" cy="144" rx="92" ry="20" fill="url(#nyWoodMat)" stroke="#2c1509" strokeWidth="2.5" />
              <ellipse cx="110" cy="142" rx="84" ry="15" fill="none" stroke="#c28d5b" strokeWidth="1" opacity="0.32" />

              {/* Brushed Iron Stove Burner Base with Glowing Charcoal Slits */}
              <path
                d="M44 128 C44 146, 176 146, 176 128 L170 112 L50 112 Z"
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="2.4"
              />
              {/* Glowing ember vents */}
              {[68, 92, 116, 140].map((vx) => (
                <rect key={vx} x={vx} y="124" width="12" height="6" rx="3" fill="#f97316" opacity="0.9">
                  <animate
                    attributeName="opacity"
                    values="0.55;1;0.65;0.95;0.55"
                    dur="1.6s"
                    begin={`${(vx % 7) * 0.15}s`}
                    repeatCount="indefinite"
                  />
                </rect>
              ))}

              {/* Twin Riveted Silver Steel Loop Handles */}
              <g>
                <path
                  d="M36 74 C12 72, 10 98, 38 98"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M36 74 C12 72, 10 98, 38 98"
                  fill="none"
                  stroke="url(#nySteelRim)"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                <circle cx="38" cy="75" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
                <circle cx="40" cy="96" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
              </g>
              <g>
                <path
                  d="M184 74 C208 72, 210 98, 182 98"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M184 74 C208 72, 210 98, 182 98"
                  fill="none"
                  stroke="url(#nySteelRim)"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                <circle cx="182" cy="75" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
                <circle cx="180" cy="96" r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
              </g>

              {/* Sculpted Brushed Silver Iron Pot Belly */}
              <path
                d="M32 68 C26 116, 56 132, 110 132 C164 132, 194 116, 188 68 Z"
                fill="url(#nyPotBody)"
                stroke="#0f172a"
                strokeWidth="2.6"
              />
              {/* Vertical depth shading overlay for rounded iron volume */}
              <path
                d="M32 68 C26 116, 56 132, 110 132 C164 132, 194 116, 188 68 Z"
                fill="url(#nyPotShade)"
              />
              {/* Recessed Brushed Steel Waistband with Metallic Rivets */}
              <path
                d="M35 89 Q110 112 185 89 L182 101 Q110 123 38 101 Z"
                fill="url(#nyBand)"
                opacity="0.82"
              />
              <path
                d="M35 89 Q110 112 185 89"
                fill="none"
                stroke="#f8fafc"
                strokeWidth="1.4"
                opacity="0.85"
              />
              <path
                d="M38 101 Q110 123 182 101"
                fill="none"
                stroke="#334155"
                strokeWidth="1.3"
                opacity="0.7"
              />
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
              {/* Crisp Brushed Iron Specular Sheen */}
              <path
                d="M54 78 C50 100, 60 114, 74 120"
                fill="none"
                stroke="#ffffff"
                strokeWidth="4.8"
                strokeLinecap="round"
                opacity="0.34"
              />
              <path
                d="M84 82 C82 101, 86 115, 92 123"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.24"
              />

              {/* Stainless Steel Serving Ladle Resting on Upper-Right Rim */}
              <g transform="rotate(28 164 46)">
                <rect
                  x="156"
                  y="14"
                  width="8"
                  height="56"
                  rx="4"
                  fill="url(#nyLadle)"
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                <circle cx="160" cy="18" r="2.2" fill="#1e293b" />
              </g>

              {/* Outer Bevelled Polished Silver Rim Lip */}
              <ellipse
                cx="110"
                cy="66"
                rx="82"
                ry="38"
                fill="#1e293b"
                stroke="url(#nySteelRim)"
                strokeWidth="5.8"
              />

              {/* Inner Brushed Steel Rim Shadow */}
              <ellipse cx="110" cy="66" rx="75" ry="33" fill="#0f172a" />

              {/* Rich Simmering Broth Surface */}
              <ellipse cx="110" cy="67" rx="72" ry="30.5" fill="url(#nyBroth)" />

              {/* Glossy Soup Surface Highlight Arcs */}
              <path
                d="M56 58 Q110 38 164 58"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.32"
              />
              <ellipse cx="110" cy="67" rx="56" ry="22" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.22" />
            </svg>

            {/* Simmer Bubbles Positioned Inside Soup Surface */}
            <div className="pointer-events-none absolute left-1/2 top-[39.5%] flex h-[34%] w-[64%] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
              {[
                { left: '16%', top: '34%', d: 0 },
                { left: '78%', top: '28%', d: 0.45 },
                { left: '54%', top: '76%', d: 0.9 },
                { left: '28%', top: '72%', d: 1.25 },
              ].map((b, i) => (
                <motion.span
                  key={i}
                  animate={{ scale: [0.5, 1.35, 0.5], opacity: [0.3, 0.92, 0.3] }}
                  transition={{ repeat: Infinity, duration: 1.45, delay: b.d }}
                  className="pointer-events-none absolute h-2 w-2 rounded-full bg-amber-50/85 shadow-xs"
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
                  {/* Dropping Ingredient Arcing into the Broth */}
                  <motion.span
                    initial={{ y: -76, scale: 1.35, rotate: -26, opacity: 1 }}
                    animate={{
                      y: [-76, -8, -22, -6],
                      scale: [1.35, 1.05, 0.9, 0.2],
                      rotate: [-26, 6, 12, 18],
                      opacity: [1, 1, 0.95, 0],
                    }}
                    transition={{ duration: 0.62, times: [0, 0.42, 0.65, 1], ease: 'easeIn' }}
                    className={`absolute top-[36%] text-3xl leading-none sm:text-4xl ${
                      activeDrop.ingredient.rare
                        ? 'drop-shadow-[0_0_16px_rgba(251,191,36,1)]'
                        : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]'
                    }`}
                  >
                    {activeDrop.ingredient.emoji}
                  </motion.span>

                  {/* Expanding Broth Ripple Rings on Splash */}
                  <motion.span
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: [0.3, 1.65], opacity: [0, 0.95, 0] }}
                    transition={{ duration: 0.65, delay: 0.22, ease: 'easeOut' }}
                    className={`absolute top-[39%] h-8 w-20 -translate-y-1/2 rounded-[50%] border-2 sm:h-10 sm:w-28 ${
                      activeDrop.ingredient.rare ? 'border-amber-200' : 'border-white/90'
                    }`}
                  />
                  <motion.span
                    initial={{ scale: 0.2, opacity: 0 }}
                    animate={{ scale: [0.2, 1.25], opacity: [0, 0.75, 0] }}
                    transition={{ duration: 0.55, delay: 0.3, ease: 'easeOut' }}
                    className="absolute top-[39%] h-6 w-14 -translate-y-1/2 rounded-[50%] border border-amber-100/90 sm:h-8 sm:w-20"
                  />

                  {/* Flying Broth Splash Droplets */}
                  {[
                    { x: -34, y: -32 },
                    { x: -22, y: -44 },
                    { x: -10, y: -38 },
                    { x: 12, y: -40 },
                    { x: 24, y: -46 },
                    { x: 36, y: -30 },
                  ].map((d, i) => (
                    <motion.span
                      key={i}
                      initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                      animate={{
                        x: [0, d.x * 0.65, d.x],
                        y: [0, d.y, d.y * 0.45 + 14],
                        scale: [0, 1.1, 0.4],
                        opacity: [0, 1, 0],
                      }}
                      transition={{ duration: 0.58, delay: 0.22, ease: 'easeOut' }}
                      className={`absolute top-[36%] h-2 w-2 rounded-full ${
                        activeDrop.ingredient.rare
                          ? 'bg-amber-200 shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                          : 'bg-amber-100'
                      }`}
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        </button>

        {/* Bottom Counter Pill */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            sfx.click();
            setSummaryOpen(true);
          }}
          className="mt-0.5 cursor-pointer whitespace-nowrap rounded-full border border-amber-300/60 bg-stone-950/80 px-2.5 py-0.5 text-[9px] font-black text-amber-200 shadow-sm backdrop-blur-xs transition hover:bg-stone-900 sm:text-[10px]"
        >
          🍲 跨年圍爐鍋・已煮 {totalCount} 樣
        </button>
      </div>

      {/* Hotpot Summary Modal (portaled above stage stacking context) */}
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
                  className="flex max-h-[82vh] w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-amber-300/60 bg-white shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-amber-100 bg-gradient-to-r from-amber-50 to-rose-50 px-5 py-3.5">
                    <div>
                      <h3 className="text-base font-black text-stone-900">
                        🍲 跨年圍爐鍋紀錄
                      </h3>
                      <p className="text-[11px] font-semibold text-stone-500">
                        今晚累計已下鍋 <strong className="text-amber-700">{totalCount}</strong> 樣食材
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
                    <div>
                      <div className="mb-2 text-xs font-black text-stone-700">
                        鍋內食材統計
                      </div>
                      {totalCount === 0 ? (
                        <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-4 text-center text-xs font-bold text-stone-400">
                          鍋裡還空空的～<br />從右邊門去後院釣魚種菜吧！
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {HOTPOT_INGREDIENTS.filter((ing) => (counts[ing.id] || 0) > 0).map(
                            (ing) => (
                              <span
                                key={ing.id}
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold ${
                                  ing.rare
                                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                                    : 'border-stone-200 bg-stone-50 text-stone-800'
                                }`}
                              >
                                <span>{ing.emoji}</span>
                                <span>{ing.name}</span>
                                <span className="font-mono text-[11px] font-black text-rose-600">
                                  ×{counts[ing.id]}
                                </span>
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    {logs.length > 0 && (
                      <div>
                        <div className="mb-2 text-xs font-black text-stone-700">
                          最近下鍋動態
                        </div>
                        <div className="space-y-1.5">
                          {logs.slice(0, 12).map((entry) => (
                            <div
                              key={entry.id}
                              className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-xs font-bold ${
                                entry.ingredient.rare
                                  ? 'border-amber-300 bg-amber-50/90 text-amber-950'
                                  : 'border-stone-100 bg-stone-50/80 text-stone-700'
                              }`}
                            >
                              <span className="truncate">
                                <strong className="text-stone-900">
                                  {entry.playerName}
                                </strong>{' '}
                                丟進了{' '}
                                <span className="text-rose-600">
                                  {entry.ingredient.emoji} {entry.ingredient.name}
                                </span>
                              </span>
                              {entry.ingredient.rare && (
                                <Sparkles className="ml-1.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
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

export const HotpotToastStack: React.FC<{ logs: HotpotLogEntry[] }> = ({
  logs,
}) => {
  const recent = logs.slice(0, 3);
  if (recent.length === 0) return null;
  return (
    <div
      className="pointer-events-none absolute left-1/2 top-[27%] flex -translate-x-1/2 flex-col items-center gap-1"
      style={{ zIndex: 290 }}
    >
      <AnimatePresence>
        {recent.map((entry) => (
          <motion.div
            key={entry.id}
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.92 }}
            transition={{ duration: 0.22 }}
            className={`whitespace-nowrap rounded-full border px-3 py-0.5 text-[10px] font-black shadow-md sm:text-xs ${
              entry.ingredient.rare
                ? 'border-amber-200 bg-gradient-to-r from-amber-500 to-rose-500 text-white ring-2 ring-amber-200/80'
                : 'border-amber-200/80 bg-stone-950/85 text-amber-100'
            }`}
          >
            {entry.ingredient.rare ? '🌟 ' : '🍲 '}
            {entry.playerName} 丟進了 {entry.ingredient.emoji} {entry.ingredient.name}！
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

const GARDEN_GROW_MS = 4000;
const GARDEN_WATER_BOOST_MS = 650;

interface NewYearGardenOverlayProps {
  playersInGarden: PlayerState[];
  currentUserId: string;
  carriedIngredient: HotpotIngredientDef | null;
  nyBuff?: NyBuffState | null;
  gardenPlots?: Record<string, GardenPlotRecord | null> | null;
  getNow?: () => number;
  onGardenPlotAction?: (
    plotIndex: number,
    action: 'plant' | 'water' | 'harvest',
    options?: { cropId?: string; growMs?: number; waterBoostMs?: number }
  ) => Promise<GardenPlotActionResult>;
  onAcquireIngredient: (ingredient: HotpotIngredientDef) => void;
  onReturnToPlaza: () => void;
  onWalkTo?: (xPct: number, yPct: number) => void;
  walkCancelTick?: number;
  onGardenStateChange?: (state: GardenVisualState) => void;
  onGardenBurst?: (xPct: number, yPct: number, kind: 'plant' | 'harvest' | 'fish' | 'box') => void;
  onGardenPlotAnim?: (
    plotIdx: number,
    kind: 'plant' | 'water' | 'harvest',
    cropId?: string | null
  ) => void;
}

export const NewYearGardenOverlay: React.FC<NewYearGardenOverlayProps> = ({
  playersInGarden,
  currentUserId,
  carriedIngredient,
  nyBuff = null,
  gardenPlots = null,
  getNow,
  onGardenPlotAction,
  onAcquireIngredient,
  onReturnToPlaza,
  onWalkTo,
  walkCancelTick = 0,
  onGardenStateChange,
  onGardenBurst,
  onGardenPlotAnim,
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
  const prevPlotsRef = useRef<Array<GardenPlotRecord | null>>([null, null, null, null]);
  const initializedPlotsRef = useRef(false);
  const getNowRef = useRef<() => number>(getNow ?? Date.now);
  const lastGardenEmitKeyRef = useRef<string>('');
  useEffect(() => {
    getNowRef.current = getNow ?? Date.now;
  }, [getNow]);

  const cancelPendingWalkAction = () => {
    if (pendingActionTimerRef.current !== null) {
      window.clearTimeout(pendingActionTimerRef.current);
      pendingActionTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (walkCancelTick > 0) {
      cancelPendingWalkAction();
    }
  }, [walkCancelTick]);

  // Derive the 4 shared plot states directly from synced room.meta.gardenPlots
  const plots = useMemo(() => {
    return Array.from({ length: 4 }, (_, idx) => {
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

  // Trigger PixiJS plot animations only for real transitions after initial mount
  useEffect(() => {
    if (!initializedPlotsRef.current) {
      for (let idx = 0; idx < 4; idx++) {
        prevPlotsRef.current[idx] = gardenPlots?.[String(idx)] ?? null;
      }
      initializedPlotsRef.current = true;
      return;
    }

    for (let idx = 0; idx < 4; idx++) {
      const prev = prevPlotsRef.current[idx];
      const cur = gardenPlots?.[String(idx)] ?? null;
      if (!cur || cur.t === prev?.t) continue;

      const plotXPct = GARDEN_LAYOUT.bed.cx * 100 + (idx % 2 === 0 ? -6 : 6);
      const plotYPct = GARDEN_LAYOUT.bed.cy * 100 + (idx < 2 ? -6 : 6);

      if ((!prev || prev.status === 'empty') && cur.status === 'growing') {
        onGardenBurst?.(plotXPct, plotYPct, 'plant');
        onGardenPlotAnim?.(idx, 'plant', cur.cropId);
      } else if (
        prev?.status === 'growing' &&
        cur.status === 'growing' &&
        typeof prev.readyAt === 'number' &&
        typeof cur.readyAt === 'number' &&
        cur.readyAt < prev.readyAt - 100
      ) {
        onGardenPlotAnim?.(idx, 'water', cur.cropId);
      } else if (prev && prev.status !== 'empty' && cur.status === 'empty') {
        onGardenBurst?.(plotXPct, plotYPct, 'harvest');
        onGardenPlotAnim?.(idx, 'harvest', prev.cropId);
      }
      prevPlotsRef.current[idx] = cur;
    }
  }, [gardenPlots, onGardenBurst, onGardenPlotAnim]);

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

  const plotRects = useMemo(
    () => getGardenPlotRects(stageSize.w, stageSize.h),
    [stageSize.w, stageSize.h]
  );

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 2200);
  };

  const runAfterWalk = (
    targetX: number,
    targetY: number,
    action: () => void | Promise<void>,
    walkHint?: string
  ) => {
    cancelPendingWalkAction();
    const me = playersInGarden.find((p) => p.id === currentUserId);
    const curX = me?.pos?.x ?? targetX;
    const curY = me?.pos?.y ?? targetY;
    const dist = Math.hypot(targetX - curX, targetY - curY);

    if (!onWalkTo || dist < 8) {
      void action();
      return;
    }

    onWalkTo(targetX, targetY);
    if (walkHint) showNotice(walkHint);
    const waitMs = Math.min(2000, Math.max(300, Math.round((dist / 31) * 1000)));
    pendingActionTimerRef.current = window.setTimeout(() => {
      pendingActionTimerRef.current = null;
      void action();
    }, waitMs);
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
    const emitKey = `${fishState}|${visualPlots
      .map((vp) => `${vp.status}:${vp.cropId ?? ''}:${Math.round(vp.progress * 10)}`)
      .join(',')}`;
    if (emitKey === lastGardenEmitKeyRef.current) return;
    lastGardenEmitKeyRef.current = emitKey;
    onGardenStateChange({ plots: visualPlots, fishState, boxCooldownPct: 0 });
  }, [plots, fishState, nowMs, onGardenStateChange]);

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
    if (pendingPlotIdx === idx) return;
    const plot = plots[idx];
    if (!onGardenPlotAction) return;

    if (plot.status === 'ready' && plot.crop && carriedIngredient) {
      sfx.wrong();
      showNotice(`手上已拿著「${carriedIngredient.name}」，先回廣場下鍋吧！`);
      return;
    }

    const rect = plotRects[idx];
    const targetX = rect
      ? Math.max(6, Math.min(94, ((rect.x + rect.w / 2) / stageSize.w) * 100))
      : GARDEN_LAYOUT.bed.cx * 100 + (idx % 2 === 0 ? -6 : 6);
    const targetY = rect
      ? Math.max(24, Math.min(90, ((rect.y + rect.h) / stageSize.h) * 100 + 4))
      : GARDEN_LAYOUT.bed.cy * 100 + (idx < 2 ? -6 : 6);

    const walkHint =
      plot.status === 'empty'
        ? '🚶 走去菜圃播種...'
        : plot.status === 'growing'
          ? '🚶 走去菜圃澆水...'
          : '🚶 走去菜圃採收...';

    const executePlotAction = async () => {
      if (plot.status === 'empty') {
        const curBuff = nyBuff && nyBuff.until > getNowRef.current() ? nyBuff : null;
        const nextCrop = pickIngredientBySource('garden', curBuff?.kind ?? null);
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
          showNotice(
            nextCrop.rare
              ? `🌟 好運發芽！種下了稀有 ${nextCrop.emoji} ${nextCrop.name}！`
              : curBuff?.kind === 'bad'
                ? '💀 壞籤影響，這次只種出普通菜苗～'
                : '🌱 已播種！大家都能幫忙澆水加速喔～'
          );
        } finally {
          setPendingPlotIdx(null);
        }
        return;
      }

      if (plot.status === 'growing') {
        setPendingPlotIdx(idx);
        try {
          const res = await onGardenPlotAction(idx, 'water', {
            waterBoostMs: GARDEN_WATER_BOOST_MS,
          });
          if (!res.ok) {
            return;
          }
          sfx.click();
          const nextReadyAt = res.plot?.readyAt ?? plot.readyAt;
          const remain = Math.max(1, Math.ceil((nextReadyAt - getNowRef.current()) / 1000));
          showNotice(`💧 澆水啦！再 ${remain} 秒就可以採收～`);
        } finally {
          setPendingPlotIdx(null);
        }
        return;
      }

      if (plot.status === 'ready' && plot.crop) {
        if (carriedIngredient) {
          sfx.wrong();
          showNotice(`手上已拿著「${carriedIngredient.name}」，先回廣場下鍋吧！`);
          return;
        }
        setPendingPlotIdx(idx);
        try {
          const res = await onGardenPlotAction(idx, 'harvest');
          if (!res.ok) {
            sfx.wrong();
            showNotice(
              res.reason === 'already_harvested'
                ? '😢 晚了一步，被別人先採走了！'
                : '作物還不能採收喔！'
            );
            return;
          }
          const wonCrop =
            getIngredientById(res.harvestedCropId) ??
            plot.crop ??
            pickIngredientBySource('garden');
          sfx.powerup();
          onAcquireIngredient(wonCrop);
          onGardenPlotAnim?.(idx, 'harvest', wonCrop.id);
          showNotice(
            wonCrop.rare
              ? `🌟 超歐！採收到稀有 ${wonCrop.emoji} ${wonCrop.name}！`
              : `採收了 ${wonCrop.emoji} ${wonCrop.name}！快回廣場下鍋吧`
          );
        } finally {
          setPendingPlotIdx(null);
        }
      }
    };

    runAfterWalk(targetX, targetY, executePlotAction, walkHint);
  };

  const handleFishClick = () => {
    if (fishState === 'idle') {
      if (carriedIngredient) {
        sfx.wrong();
        showNotice(`手上已拿著「${carriedIngredient.name}」，先回廣場下鍋吧！`);
        return;
      }
      const pondX = Math.min(92, GARDEN_LAYOUT.pond.cx * 100 + 16);
      const pondY = Math.min(88, GARDEN_LAYOUT.pond.cy * 100 + 4);
      runAfterWalk(
        pondX,
        pondY,
        () => {
          sfx.click();
          onGardenBurst?.(GARDEN_LAYOUT.pond.cx * 100, GARDEN_LAYOUT.pond.cy * 100, 'fish');
          setFishState('waiting');
          showNotice('🎣 拋竿中... 看到驚嘆號就點一下收竿！');
          const delay = 1400 + Math.random() * 1400;
          fishTimerRef.current = window.setTimeout(() => {
            setFishState('bite');
            sfx.ready();
          }, delay);
        },
        '🚶 走去魚池釣魚...'
      );
      return;
    }
    cancelPendingWalkAction();
    if (fishState === 'waiting') {
      if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
      setFishState('idle');
      showNotice('再等一下魚才上鉤喔～');
      return;
    }
    if (fishState === 'bite') {
      const curBuff = nyBuff && nyBuff.until > getNowRef.current() ? nyBuff : null;
      if (curBuff?.kind === 'bad') {
        setFishState('idle');
        sfx.wrong();
        showNotice('💀 壞籤發威中…這次什麼都沒釣到！');
        return;
      }
      const catchItem = pickIngredientBySource('fish', curBuff?.kind ?? null);
      setFishState('idle');
      sfx.powerup();
      onGardenBurst?.(GARDEN_LAYOUT.pond.cx * 100, GARDEN_LAYOUT.pond.cy * 100, 'fish');
      onAcquireIngredient(catchItem);
      showNotice(
        catchItem.rare
          ? `🌟 超歐！釣到稀有 ${catchItem.emoji} ${catchItem.name}！`
          : `🎣 釣到了 ${catchItem.emoji} ${catchItem.name}！快回廣場下鍋吧`
      );
    }
  };

  const activeBuff = nyBuff && nyBuff.until > nowMs ? nyBuff : null;
  const buffRemainSec = activeBuff
    ? Math.max(1, Math.ceil((activeBuff.until - nowMs) / 1000))
    : 0;

  return (
    <div
      ref={overlayRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: 25 }}
    >
      {/* Transient Notice at top-center over the lawn */}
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

      {/* 1. Fish Pond Transparent Hitbox (PixiJS renders koi, lotus, ripples & bobber) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleFishClick();
        }}
        style={{
          left: `${GARDEN_LAYOUT.pond.cx * 100}%`,
          top: `${GARDEN_LAYOUT.pond.cy * 100}%`,
        }}
        className={`pointer-events-auto group absolute flex h-[36%] w-[28%] min-h-[118px] min-w-[152px] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-end rounded-[50%] pb-1.5 transition active:scale-[0.98] ${
          fishState === 'bite' ? 'ring-2 ring-amber-300/80' : 'hover:ring-2 hover:ring-sky-200/50'
        }`}
        title="點擊後院魚池釣魚"
      >
        {fishState === 'bite' && (
          <motion.span
            initial={{ scale: 0.5, y: 6 }}
            animate={{ scale: [1, 1.18, 1], y: [0, -6, 0] }}
            transition={{ repeat: Infinity, duration: 0.45 }}
            className="mb-auto mt-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-black text-stone-950 shadow-lg"
          >
            ❗️ 快收竿！
          </motion.span>
        )}
        <span className="rounded-full bg-stone-950/65 px-2.5 py-0.5 text-[10px] font-black text-sky-100 shadow-xs backdrop-blur-[2px] transition group-hover:bg-stone-950/85">
          {fishState === 'bite'
            ? '點擊拉起！'
            : fishState === 'waiting'
              ? '等魚上鉤...'
              : '🎣 魚池・釣魚'}
        </span>
      </button>

      {/* 2. 4 Shared Garden Plot Transparent Hitboxes (pixel-aligned to drawGarden.ts getGardenPlotRects) */}
      {plotRects.map((rect, idx) => {
        const plot = plots[idx];
        const remain = Math.max(1, Math.ceil((plot.readyAt - nowMs) / 1000));
        return (
          <button
            key={idx}
            type="button"
            disabled={pendingPlotIdx === idx}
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
            className={`pointer-events-auto group absolute flex cursor-pointer items-end justify-center rounded-[8px] pb-0.5 transition active:scale-95 disabled:cursor-wait ${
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
              className={`rounded-full px-1.5 py-[1px] text-[9px] font-black leading-tight shadow-xs backdrop-blur-[2px] sm:text-[10px] ${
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
        style={{ left: '59%', top: '79.5%' }}
        className="pointer-events-none absolute -translate-x-1/2 rounded-full bg-stone-950/65 px-2.5 py-0.5 text-[10px] font-black text-amber-200 shadow-xs backdrop-blur-[2px]"
      >
        🌱 跨年共用菜圃（先採先贏）
      </span>

      {/* Compact Floating Bottom Bar: Carried Ingredient + Buff + Return to Plaza + Count */}
      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex flex-wrap items-center justify-center gap-2 px-3">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-emerald-200/40 bg-stone-950/75 px-3 py-1 text-[11px] font-black text-emerald-100 shadow-lg backdrop-blur-xs">
          <span>🌿 後院 {playersInGarden.length} 人</span>
          <span className="h-3 w-px bg-white/20" />
          {carriedIngredient ? (
            <span className="inline-flex items-center gap-1 text-amber-200">
              <span>拿著</span>
              <span>{carriedIngredient.emoji}</span>
              <span>{carriedIngredient.name}</span>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            </span>
          ) : (
            <span className="text-white/80">空手（可拿 1 樣）</span>
          )}
        </div>

        {activeBuff && (
          <div
            className={`pointer-events-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-black shadow-lg backdrop-blur-xs ${
              activeBuff.kind === 'bad'
                ? 'border-rose-300/70 bg-rose-950/85 text-rose-200'
                : 'border-amber-300/70 bg-amber-950/85 text-amber-200'
            }`}
          >
            <span>{activeBuff.kind === 'bad' ? '💀' : '✨'}</span>
            <span>{activeBuff.label}</span>
            <span className="font-mono tabular-nums opacity-90">{buffRemainSec}s</span>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            sfx.click();
            onReturnToPlaza();
          }}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300/80 bg-amber-500/95 px-3 py-1 text-[11px] font-black text-stone-950 shadow-lg transition hover:bg-amber-400 active:scale-95"
        >
          <ArrowLeft className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>{carriedIngredient ? '帶回廣場下鍋' : '回廣場'}</span>
        </button>
      </div>
    </div>
  );
};
