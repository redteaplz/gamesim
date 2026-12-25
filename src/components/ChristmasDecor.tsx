import React from 'react';
import { motion } from 'framer-motion';
import type { GiftEffect } from '../platform/types';

export const GIFT_UNWRAP_MS = 950;
export const GIFT_EFFECT_MS = 5000;

export interface GiftOutcomeDef {
  id: GiftEffect;
  name: string;
  weight: number;
  emote: string;
  bubbleHint: string;
  badgeClass: string;
}

export const CHRISTMAS_GIFTS: GiftOutcomeDef[] = [
  {
    id: 'gift_snow',
    name: '冰晶雪球',
    weight: 0.3,
    emote: '🎁 拆到冰晶雪球！❄️',
    bubbleHint: '周身環繞冰藍雪花與微光，持續 5 秒',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  {
    id: 'gift_candy',
    name: '拐杖糖能量',
    weight: 0.3,
    emote: '🎁 拆到拐杖糖！嗨起來🍬',
    bubbleHint: '糖果能量爆發、開心彈跳熱舞與彩紙',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  {
    id: 'gift_star',
    name: '黃金聖誕星',
    weight: 0.25,
    emote: '🎁 抽中黃金聖誕星！🌟',
    bubbleHint: '金色光環加身、漂浮發光超閃耀',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  {
    id: 'gift_coal',
    name: '神秘煤炭',
    weight: 0.15,
    emote: '🎁 竟然是...一塊煤炭！？🪨',
    bubbleHint: '可愛的烏雲冒煙驚嚇彩蛋',
    badgeClass: 'bg-stone-200 text-stone-800 border-stone-300',
  },
];

export function isGiftEffect(ef: unknown): ef is GiftEffect {
  return (
    ef === 'gift_snow' ||
    ef === 'gift_candy' ||
    ef === 'gift_star' ||
    ef === 'gift_coal'
  );
}

export function pickRandomGift(): GiftOutcomeDef {
  const roll = Math.random();
  let acc = 0;
  for (const gift of CHRISTMAS_GIFTS) {
    acc += gift.weight;
    if (roll < acc) return gift;
  }
  return CHRISTMAS_GIFTS[0];
}

export function getGiftEmote(ef: GiftEffect): string {
  return CHRISTMAS_GIFTS.find((g) => g.id === ef)?.emote || '🎁 拆到聖誕禮物！';
}

const STRING_BULBS = [
  { x: 4, y: 18, color: '#ef4444', delay: 0 },
  { x: 11, y: 38, color: '#fbbf24', delay: 0.3 },
  { x: 18, y: 48, color: '#22c55e', delay: 0.6 },
  { x: 25, y: 40, color: '#38bdf8', delay: 0.9 },
  { x: 32, y: 22, color: '#ef4444', delay: 0.2 },
  { x: 39, y: 34, color: '#fde047', delay: 0.5 },
  { x: 46, y: 48, color: '#22c55e', delay: 0.8 },
  { x: 54, y: 48, color: '#f43f5e', delay: 0.1 },
  { x: 61, y: 34, color: '#38bdf8', delay: 0.4 },
  { x: 68, y: 22, color: '#fbbf24', delay: 0.7 },
  { x: 75, y: 40, color: '#22c55e', delay: 0.25 },
  { x: 82, y: 48, color: '#ef4444', delay: 0.55 },
  { x: 89, y: 38, color: '#fde047', delay: 0.85 },
  { x: 96, y: 18, color: '#38bdf8', delay: 0.15 },
];

export const ChristmasWallLights: React.FC = () => (
  <div
    className="pointer-events-none absolute inset-x-0 top-0 h-5 overflow-visible sm:h-6"
    style={{ zIndex: 4 }}
    aria-hidden="true"
  >
    <svg
      viewBox="0 0 100 18"
      preserveAspectRatio="none"
      className="h-full w-full"
    >
      <path
        d="M0 3 Q16 14 32 4 Q50 15 68 4 Q84 14 100 3"
        fill="none"
        stroke="#1c2f26"
        strokeWidth="0.6"
        opacity="0.85"
      />
    </svg>
    {STRING_BULBS.map((b, i) => (
      <span
        key={i}
        style={{
          left: `${b.x}%`,
          top: `${b.y}%`,
          backgroundColor: b.color,
          boxShadow: `0 0 6px 1px ${b.color}`,
          animation: `xmas-light-twinkle 1.6s ease-in-out ${b.delay}s infinite`,
        }}
        className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-2 sm:w-2"
      />
    ))}
  </div>
);

const SNOWFLAKES = [
  { x: 6, s: 4, dur: 11, delay: 0 },
  { x: 15, s: 5, dur: 13.5, delay: 2.1 },
  { x: 24, s: 3.5, dur: 10, delay: 4.3 },
  { x: 35, s: 4.5, dur: 12.2, delay: 1.4 },
  { x: 46, s: 3, dur: 14, delay: 3.2 },
  { x: 57, s: 5, dur: 11.6, delay: 0.7 },
  { x: 66, s: 3.5, dur: 12.8, delay: 5.1 },
  { x: 75, s: 4.5, dur: 10.6, delay: 2.8 },
  { x: 84, s: 4, dur: 13.2, delay: 1.0 },
  { x: 93, s: 5, dur: 11.9, delay: 3.9 },
];

export const ChristmasSnowOverlay: React.FC = () => (
  <div
    className="pointer-events-none absolute inset-0 overflow-hidden"
    style={{ zIndex: 6 }}
    aria-hidden="true"
  >
    {SNOWFLAKES.map((f, i) => (
      <span
        key={i}
        style={{
          left: `${f.x}%`,
          top: 0,
          width: `${f.s}px`,
          height: `${f.s}px`,
          animation: `xmas-snow-fall ${f.dur}s linear ${f.delay}s infinite`,
        }}
        className="absolute rounded-full bg-white/85 shadow-[0_0_4px_rgba(255,255,255,0.9)]"
      />
    ))}
  </div>
);

export const ChristmasWreath: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 28 28"
    className={`pointer-events-none ${className}`}
    aria-hidden="true"
  >
    <circle
      cx="14"
      cy="14"
      r="9"
      fill="none"
      stroke="#15803d"
      strokeWidth="5"
      strokeDasharray="4 1.5"
    />
    <circle cx="14" cy="14" r="9" fill="none" stroke="#166534" strokeWidth="2" />
    <circle cx="8" cy="12" r="1.4" fill="#ef4444" />
    <circle cx="20" cy="11" r="1.4" fill="#ef4444" />
    <circle cx="14" cy="22" r="1.4" fill="#fbbf24" />
    <circle cx="8.5" cy="19" r="1.2" fill="#fde047" />
    <circle cx="19.5" cy="18.5" r="1.2" fill="#f43f5e" />
    {/* Top Ribbon Bow */}
    <path d="M14 5.5 C10 2, 7.5 6.5, 13.5 7 Z" fill="#dc2626" />
    <path d="M14 5.5 C18 2, 20.5 6.5, 14.5 7 Z" fill="#b91c1c" />
    <circle cx="14" cy="6" r="1.5" fill="#fbbf24" />
  </svg>
);

interface ChristmasTreePropProps {
  isActive: boolean;
}

/**
 * Handcrafted SVG Christmas tree replacing the jukebox in the Christmas theme,
 * complete with twinkling lights, golden star, and 4 colorful wrapped gift boxes underneath.
 */
export const ChristmasTreeProp: React.FC<ChristmasTreePropProps> = ({
  isActive,
}) => (
  <div className="relative flex flex-col items-center">
    {isActive && (
      <motion.div
        animate={{
          scale: [0.95, 1.25, 0.98],
          opacity: [0.35, 0.72, 0.35],
        }}
        transition={{ repeat: Infinity, duration: 1.05 }}
        className="pointer-events-none absolute -inset-2.5 rounded-full bg-radial from-amber-300/65 via-emerald-300/35 to-transparent blur-md"
      />
    )}

    <motion.div
      animate={
        isActive
          ? { rotate: [-2.5, 2.5, -2.5], scale: [1, 1.05, 1] }
          : { rotate: 0, scale: 1 }
      }
      transition={
        isActive
          ? { repeat: Infinity, duration: 0.75, ease: 'easeInOut' }
          : { duration: 0.25 }
      }
      className="relative flex flex-col items-center"
    >
      <svg
        viewBox="0 0 68 78"
        className="h-15 w-14 overflow-visible drop-shadow-[0_3px_4px_rgba(28,25,23,0.3)] sm:h-18 sm:w-16"
        fill="none"
      >
        {/* Ground shadow */}
        <ellipse cx="34" cy="68" rx="22" ry="6" fill="rgba(28,25,23,0.2)" />

        {/* Tree trunk */}
        <rect
          x="29"
          y="53"
          width="10"
          height="13"
          rx="2"
          fill="#78350f"
          stroke="#451a03"
          strokeWidth="1.5"
        />

        {/* Lower pine tier */}
        <path
          d="M34 26 L9 57 Q34 62 59 57 Z"
          fill="#15803d"
          stroke="#064e3b"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Middle pine tier */}
        <path
          d="M34 15 L14 42 Q34 47 54 42 Z"
          fill="#16a34a"
          stroke="#064e3b"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Top pine tier */}
        <path
          d="M34 6 L20 28 Q34 32 48 28 Z"
          fill="#22c55e"
          stroke="#064e3b"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        {/* Subtle golden garland arcs */}
        <path
          d="M23 25 Q34 30 45 25"
          stroke="#fde047"
          strokeWidth="1.4"
          strokeDasharray="2 2"
          strokeLinecap="round"
        />
        <path
          d="M16 40 Q34 46 52 40"
          stroke="#fef08a"
          strokeWidth="1.5"
          strokeDasharray="2.2 2.2"
          strokeLinecap="round"
        />

        {/* Snow highlights on branch tips */}
        <path
          d="M22 27.5 Q25 28.5 27 26.5"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M41 42.5 Q47 43 52 41.2"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M12 56 Q17 57.5 22 55.8"
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Twinkling ornaments */}
        <circle
          cx="28"
          cy="22"
          r="2.4"
          fill="#ef4444"
          style={{ animation: 'xmas-light-twinkle 1.5s ease-in-out 0s infinite' }}
        />
        <circle
          cx="39"
          cy="20"
          r="2.1"
          fill="#fbbf24"
          style={{ animation: 'xmas-light-twinkle 1.8s ease-in-out 0.4s infinite' }}
        />
        <circle
          cx="23"
          cy="35"
          r="2.4"
          fill="#38bdf8"
          style={{ animation: 'xmas-light-twinkle 1.4s ease-in-out 0.7s infinite' }}
        />
        <circle
          cx="36"
          cy="36"
          r="2.6"
          fill="#f43f5e"
          style={{ animation: 'xmas-light-twinkle 1.6s ease-in-out 0.2s infinite' }}
        />
        <circle
          cx="46"
          cy="35"
          r="2.1"
          fill="#fde047"
          style={{ animation: 'xmas-light-twinkle 1.9s ease-in-out 0.9s infinite' }}
        />
        <circle
          cx="18"
          cy="50"
          r="2.5"
          fill="#fbbf24"
          style={{ animation: 'xmas-light-twinkle 1.7s ease-in-out 0.3s infinite' }}
        />
        <circle
          cx="30"
          cy="51"
          r="2.7"
          fill="#ef4444"
          style={{ animation: 'xmas-light-twinkle 1.3s ease-in-out 0.6s infinite' }}
        />
        <circle
          cx="42"
          cy="49"
          r="2.3"
          fill="#a78bfa"
          style={{ animation: 'xmas-light-twinkle 1.6s ease-in-out 0.1s infinite' }}
        />
        <circle
          cx="51"
          cy="52"
          r="2.2"
          fill="#38bdf8"
          style={{ animation: 'xmas-light-twinkle 1.5s ease-in-out 0.8s infinite' }}
        />

        {/* Golden Star Topper */}
        <motion.path
          d="M34 0.5 L36.1 4.9 L40.9 5.5 L37.3 8.8 L38.3 13.5 L34 11.1 L29.7 13.5 L30.7 8.8 L27.1 5.5 L31.9 4.9 Z"
          fill="#fde047"
          stroke="#b45309"
          strokeWidth="1.2"
          strokeLinejoin="round"
          animate={{ scale: isActive ? [1, 1.25, 1] : [1, 1.08, 1] }}
          transition={{
            repeat: Infinity,
            duration: isActive ? 0.65 : 1.8,
            ease: 'easeInOut',
          }}
          style={{ transformOrigin: '34px 7px' }}
        />

        {/* Wrapped Gifts Under the Tree */}
        {/* Left Red Gift */}
        <g>
          <rect
            x="9"
            y="59"
            width="13"
            height="11"
            rx="1.6"
            fill="#e11d48"
            stroke="#881337"
            strokeWidth="1.2"
          />
          <rect x="14.2" y="59" width="2.6" height="11" fill="#fde047" />
          <rect x="9" y="63.2" width="13" height="2.4" fill="#fde047" />
        </g>

        {/* Center-Left Gold Gift */}
        <g>
          <rect
            x="23"
            y="62"
            width="11"
            height="9"
            rx="1.5"
            fill="#f59e0b"
            stroke="#92400e"
            strokeWidth="1.2"
          />
          <rect x="27.4" y="62" width="2.2" height="9" fill="#fef3c7" />
          <rect x="23" y="65.4" width="11" height="2.2" fill="#ef4444" />
        </g>

        {/* Right Blue Gift */}
        <g>
          <rect
            x="44"
            y="58"
            width="14"
            height="12"
            rx="1.6"
            fill="#0284c7"
            stroke="#0c4a6e"
            strokeWidth="1.2"
          />
          <rect x="49.7" y="58" width="2.6" height="12" fill="#fef08a" />
          <rect x="44" y="62.8" width="14" height="2.4" fill="#fef08a" />
        </g>

        {/* Front Small Cream Gift */}
        <g>
          <rect
            x="35"
            y="64"
            width="10"
            height="8"
            rx="1.4"
            fill="#fef2f2"
            stroke="#be123c"
            strokeWidth="1.1"
          />
          <rect x="39" y="64" width="2" height="8" fill="#16a34a" />
          <rect x="35" y="67" width="10" height="2" fill="#16a34a" />
        </g>
      </svg>

      {isActive && (
        <>
          <motion.span
            animate={{ y: [0, -14, -20], x: [0, -5, -8], opacity: [1, 1, 0] }}
            transition={{ repeat: Infinity, duration: 1.0 }}
            className="pointer-events-none absolute -left-1 top-2 text-xs"
          >
            🎁
          </motion.span>
          <motion.span
            animate={{ y: [0, -12, -18], x: [0, 6, 9], opacity: [0, 1, 0] }}
            transition={{ repeat: Infinity, duration: 1.1, delay: 0.35 }}
            className="pointer-events-none absolute -right-1 top-3 text-xs"
          >
            ✨
          </motion.span>
        </>
      )}
    </motion.div>

    <span className="mt-0.5 whitespace-nowrap rounded bg-white/90 px-1.5 text-[8px] font-extrabold text-emerald-900 shadow-2xs ring-1 ring-emerald-200/70 sm:text-[9px]">
      聖誕樹
    </span>
  </div>
);

/**
 * Animated wrapped gift box shaking next to the character while unwrapping.
 */
export const GiftBoxUnwrapOverlay: React.FC = () => (
  <motion.div
    initial={{ scale: 0.4, opacity: 0, y: 4 }}
    animate={{
      scale: [0.8, 1.15, 1, 1.18, 1.25],
      rotate: [-10, 10, -12, 12, 0],
      y: [0, -4, 0, -5, -10],
      opacity: [1, 1, 1, 1, 0.9],
    }}
    transition={{ duration: 0.95, ease: 'easeInOut' }}
    className="pointer-events-none absolute -top-2 left-1/2 z-20 -translate-x-1/2 text-lg drop-shadow-[0_2px_6px_rgba(244,63,94,0.5)]"
  >
    🎁
  </motion.div>
);

/**
 * 5-second visual aura & particles for the 4 random Christmas tree gift outcomes.
 */
export const GiftEffectAura: React.FC<{ gift: GiftEffect }> = ({ gift }) => {
  if (gift === 'gift_snow') {
    return (
      <>
        <motion.div
          animate={{ scale: [0.95, 1.35, 1], opacity: [0.45, 0.85, 0.45] }}
          transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
          className="pointer-events-none absolute -inset-3 rounded-full bg-radial from-sky-200/90 via-cyan-300/55 to-transparent blur-md"
        />
        <motion.span
          animate={{ y: [-12, 8, 16], x: [-12, -8, -14], opacity: [0, 1, 0], rotate: [0, 180] }}
          transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
          className="pointer-events-none absolute -left-2 -top-2 text-xs"
        >
          ❄️
        </motion.span>
        <motion.span
          animate={{ y: [-10, 10, 18], x: [12, 8, 14], opacity: [0, 1, 0], rotate: [0, -180] }}
          transition={{ repeat: Infinity, duration: 1.35, delay: 0.45, ease: 'linear' }}
          className="pointer-events-none absolute -right-2 -top-2 text-xs"
        >
          ❄️
        </motion.span>
        <motion.span
          animate={{ y: [-16, 4], opacity: [0, 0.95, 0] }}
          transition={{ repeat: Infinity, duration: 1.1, delay: 0.8, ease: 'easeOut' }}
          className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-[11px]"
        >
          💠
        </motion.span>
      </>
    );
  }

  if (gift === 'gift_candy') {
    return (
      <>
        <motion.div
          animate={{ scale: [0.95, 1.3, 0.95], opacity: [0.4, 0.75, 0.4] }}
          transition={{ repeat: Infinity, duration: 0.65, ease: 'easeInOut' }}
          className="pointer-events-none absolute -inset-3 rounded-full bg-radial from-rose-300/80 via-amber-200/55 to-transparent blur-md"
        />
        <motion.span
          animate={{ y: [0, -18, -26], x: [-4, -14, -18], rotate: [-20, 35], opacity: [1, 1, 0] }}
          transition={{ repeat: Infinity, duration: 1.0, ease: 'easeOut' }}
          className="pointer-events-none absolute -left-2 top-0 text-xs"
        >
          🍬
        </motion.span>
        <motion.span
          animate={{ y: [0, -16, -24], x: [4, 14, 18], rotate: [15, -35], opacity: [0, 1, 0] }}
          transition={{ repeat: Infinity, duration: 1.05, delay: 0.35, ease: 'easeOut' }}
          className="pointer-events-none absolute -right-2 top-0 text-xs"
        >
          🎉
        </motion.span>
        <motion.span
          animate={{ y: [2, -14, -22], opacity: [0, 1, 0] }}
          transition={{ repeat: Infinity, duration: 0.95, delay: 0.6, ease: 'easeOut' }}
          className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 text-[11px]"
        >
          🍭
        </motion.span>
      </>
    );
  }

  if (gift === 'gift_star') {
    return (
      <>
        <motion.div
          animate={{ scale: [1, 1.48, 1.08], opacity: [0.55, 0.95, 0.55] }}
          transition={{ repeat: Infinity, duration: 1.0, ease: 'easeInOut' }}
          className="pointer-events-none absolute -inset-4 rounded-full bg-radial from-yellow-200/95 via-amber-300/75 to-transparent blur-md"
        />
        <motion.div
          animate={{ rotate: [0, 360] }}
          transition={{ repeat: Infinity, duration: 3.2, ease: 'linear' }}
          className="pointer-events-none absolute -inset-2 rounded-full border-2 border-dashed border-amber-300/90"
        />
        <motion.span
          animate={{ y: [0, -18, -26], x: [-6, -15, -18], scale: [0.7, 1.25, 0.7], opacity: [0, 1, 0] }}
          transition={{ repeat: Infinity, duration: 1.15, ease: 'easeOut' }}
          className="pointer-events-none absolute -left-2 -top-1 text-sm"
        >
          🌟
        </motion.span>
        <motion.span
          animate={{ y: [0, -16, -24], x: [6, 15, 18], scale: [0.7, 1.2, 0.7], opacity: [0, 1, 0] }}
          transition={{ repeat: Infinity, duration: 1.15, delay: 0.4, ease: 'easeOut' }}
          className="pointer-events-none absolute -right-2 -top-1 text-xs"
        >
          ✨
        </motion.span>
      </>
    );
  }

  // gift_coal
  return (
    <>
      <motion.div
        animate={{ scale: [0.95, 1.18, 0.98], opacity: [0.35, 0.65, 0.35] }}
        transition={{ repeat: Infinity, duration: 1.25, ease: 'easeInOut' }}
        className="pointer-events-none absolute -inset-2.5 rounded-full bg-radial from-stone-400/70 via-stone-500/35 to-transparent blur-sm"
      />
      <motion.span
        animate={{ y: [-2, -16, -24], x: [-4, 4, -3], opacity: [0.9, 0.65, 0], scale: [0.8, 1.25, 1.4] }}
        transition={{ repeat: Infinity, duration: 1.2, ease: 'easeOut' }}
        className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-xs"
      >
        💨
      </motion.span>
      <motion.span
        animate={{ y: [2, -10, -16], x: [8, 13, 15], opacity: [0, 0.95, 0] }}
        transition={{ repeat: Infinity, duration: 1.35, delay: 0.35, ease: 'easeOut' }}
        className="pointer-events-none absolute -right-2 top-0 text-[11px]"
      >
        🪨
      </motion.span>
    </>
  );
};
