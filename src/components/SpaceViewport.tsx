import React from 'react';
import { motion } from 'framer-motion';
import type { AppThemeId } from '../platform/theme';

interface SpaceViewportProps {
  side: 'left' | 'right';
  theme?: AppThemeId;
}

const LEFT_STARS = [
  { x: 14, y: 24, s: 1.5, d: 2.1, delay: 0.2 },
  { x: 28, y: 68, s: 1.8, d: 2.8, delay: 0.9 },
  { x: 42, y: 20, s: 1.2, d: 1.9, delay: 1.4 },
  { x: 64, y: 42, s: 2, d: 3.1, delay: 0.4 },
  { x: 78, y: 74, s: 1.3, d: 2.4, delay: 1.8 },
  { x: 88, y: 22, s: 1.6, d: 2.7, delay: 0.7 },
  { x: 52, y: 80, s: 1.2, d: 2.2, delay: 1.1 },
];

const RIGHT_STARS = [
  { x: 12, y: 62, s: 1.6, d: 2.5, delay: 0.5 },
  { x: 24, y: 22, s: 1.3, d: 2.2, delay: 1.3 },
  { x: 46, y: 72, s: 1.8, d: 3.0, delay: 0.1 },
  { x: 58, y: 28, s: 1.4, d: 2.1, delay: 1.6 },
  { x: 72, y: 56, s: 2, d: 2.9, delay: 0.8 },
  { x: 84, y: 18, s: 1.3, d: 2.4, delay: 0.3 },
  { x: 35, y: 46, s: 1.1, d: 1.8, delay: 1.9 },
];

const WINDOW_SNOW = [
  { x: 10, s: 2.5, d: 3.4, delay: 0.2 },
  { x: 24, s: 2, d: 4.1, delay: 1.2 },
  { x: 38, s: 3, d: 3.8, delay: 0.6 },
  { x: 54, s: 2, d: 4.5, delay: 2.1 },
  { x: 68, s: 2.5, d: 3.2, delay: 1.5 },
  { x: 82, s: 2, d: 4.0, delay: 0.9 },
  { x: 92, s: 2.5, d: 3.6, delay: 2.4 },
];

/**
 * Scenic viewport window:
 * - default: spaceship window with twinkling stars, meteors, and mini drifting astronaut
 * - christmas: snowy winter night window with falling snow, glowing moon, and Santa's sleigh
 */
export const SpaceViewport: React.FC<SpaceViewportProps> = ({
  side,
  theme = 'default',
}) => {
  const isLeft = side === 'left';
  const stars = isLeft ? LEFT_STARS : RIGHT_STARS;

  if (theme === 'newyear' || theme === 'tabletop') {
    return (
      <div
        className="relative h-8 w-20 overflow-hidden rounded-lg border-2 border-[#d49a3a] bg-gradient-to-b from-[#0b071e] via-[#26123b] to-[#5e1f3a] shadow-[inset_0_2px_8px_rgba(0,0,0,0.65),0_1px_0_rgba(253,224,71,0.28)] sm:h-11 sm:w-28 sm:rounded-xl md:w-36"
        aria-hidden="true"
      >
        {/* Warm horizon glow */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-amber-500/35 to-transparent" />
        {/* Twinkling gold stars */}
        {stars.slice(0, 6).map((star, idx) => (
          <motion.span
            key={idx}
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.85, 1.25, 0.85] }}
            transition={{
              repeat: Infinity,
              duration: star.d,
              delay: star.delay,
              ease: 'easeInOut',
            }}
            style={{
              left: `${star.x}%`,
              top: `${star.y * 0.58}%`,
              width: `${star.s}px`,
              height: `${star.s}px`,
            }}
            className="absolute rounded-full bg-amber-200"
          />
        ))}
        {/* Rising mini sky lanterns */}
        {[18, 48, 76].map((lx, idx) => (
          <motion.span
            key={idx}
            animate={{ y: [36, -12], x: [0, idx % 2 === 0 ? 5 : -4], opacity: [0, 1, 0.85, 0] }}
            transition={{
              repeat: Infinity,
              duration: 5.5 + idx * 0.9,
              delay: idx * 1.4,
              ease: 'linear',
            }}
            style={{ left: `${lx}%`, top: 0 }}
            className="pointer-events-none absolute h-2 w-1.5 rounded-xs bg-amber-300 shadow-[0_0_6px_rgba(251,146,60,0.95)]"
          />
        ))}
        {/* Taipei-inspired tower silhouette */}
        <div className="pointer-events-none absolute bottom-0 left-[46%] flex flex-col items-center">
          <span className="h-2 w-[1.5px] bg-amber-200/80" />
          <span className="h-1.5 w-1 bg-[#140d21]" />
          <span className="h-1.5 w-2 bg-[#140d21]" />
          <span className="h-1.5 w-2.5 bg-[#140d21]" />
          <span className="h-3 w-3 bg-[#140d21]" />
        </div>
        {/* City skyline base */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between px-1">
          <span className="h-3 w-3 bg-[#140d21]" />
          <span className="h-4 w-2.5 bg-[#1a102a]" />
          <span className="h-2.5 w-4 bg-[#140d21]" />
          <span className="h-3.5 w-3 bg-[#1a102a]" />
          <span className="h-2 w-3 bg-[#140d21]" />
        </div>
      </div>
    );
  }

  if (theme === 'christmas') {
    return (
      <div
        className="relative h-8 w-20 overflow-hidden rounded-lg border-2 border-[#a87541] bg-gradient-to-b from-[#0a1d36] via-[#123057] to-[#234d7a] shadow-[inset_0_2px_8px_rgba(0,0,0,0.65),0_1px_0_rgba(255,244,214,0.28)] sm:h-11 sm:w-28 sm:rounded-xl md:w-36"
        aria-hidden="true"
      >
        <div className="pointer-events-none absolute -top-2 right-2 h-6 w-12 rounded-full bg-emerald-300/20 blur-md" />
        <div className="pointer-events-none absolute right-2 top-1.5 h-3.5 w-3.5 rounded-full bg-amber-100 shadow-[0_0_10px_rgba(254,243,199,0.95)] sm:right-3 sm:h-4.5 sm:w-4.5" />

        {stars.slice(0, 5).map((star, idx) => (
          <motion.span
            key={idx}
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{
              repeat: Infinity,
              duration: star.d,
              delay: star.delay,
              ease: 'easeInOut',
            }}
            style={{
              left: `${star.x}%`,
              top: `${star.y * 0.65}%`,
              width: `${star.s}px`,
              height: `${star.s}px`,
            }}
            className="absolute rounded-full bg-amber-50"
          />
        ))}

        {WINDOW_SNOW.map((f, idx) => (
          <motion.span
            key={idx}
            animate={{ y: [-6, 52], x: [0, idx % 2 === 0 ? 5 : -4], opacity: [0, 0.95, 0.9, 0] }}
            transition={{
              repeat: Infinity,
              duration: f.d,
              delay: f.delay,
              ease: 'linear',
            }}
            style={{ left: `${f.x}%`, top: 0, width: `${f.s}px`, height: `${f.s}px` }}
            className="pointer-events-none absolute rounded-full bg-white/95 shadow-[0_0_3px_rgba(255,255,255,0.9)]"
          />
        ))}

        {/* Occasional Flying Santa Sleigh */}
        <motion.div
          initial={{ x: -34, y: 10, opacity: 0 }}
          animate={{
            x: [-34, 165],
            y: [11, 7, 13, 8],
            opacity: [0, 1, 1, 0],
          }}
          transition={{
            repeat: Infinity,
            duration: 5.5,
            delay: 2.5,
            repeatDelay: 11,
            ease: 'linear',
            times: [0, 0.08, 0.9, 1],
          }}
          className="pointer-events-none absolute left-0 top-0 flex items-center gap-0.5 text-[9px] drop-shadow-[0_0_5px_rgba(254,243,199,0.9)] sm:text-[11px]"
        >
          <span>🛷</span>
          <span>🦌</span>
        </motion.div>

        {/* Snowy Pine Hills Silhouette */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5 rounded-t-[100%] bg-gradient-to-t from-slate-100 via-sky-50 to-white/95" />
        <div className="pointer-events-none absolute -bottom-0.5 left-1.5 h-3.5 w-3 bg-[#173c32] [clip-path:polygon(50%_0%,0%_100%,100%_100%)]" />
        <div className="pointer-events-none absolute -bottom-0.5 left-4 h-2.5 w-2.5 bg-[#1e4d40] [clip-path:polygon(50%_0%,0%_100%,100%_100%)]" />
        <div className="pointer-events-none absolute -bottom-0.5 right-3 h-3 w-2.5 bg-[#173c32] [clip-path:polygon(50%_0%,0%_100%,100%_100%)]" />

        {/* Cross Window Mullion + Frost Rim */}
        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-[#b57c45]/75" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/85 blur-[0.5px]" />
      </div>
    );
  }

  return (
    <div
      className="relative h-8 w-20 overflow-hidden rounded-lg border-2 border-[#7b6e91] bg-gradient-to-b from-[#070a1c] via-[#10183a] to-[#1a1f4b] shadow-[inset_0_2px_8px_rgba(0,0,0,0.8),0_1px_0_rgba(255,255,255,0.18)] sm:h-11 sm:w-28 sm:rounded-xl md:w-36"
      aria-hidden="true"
    >
      {/* Subtle Nebula Glow */}
      <div
        className={`pointer-events-none absolute rounded-full blur-md ${
          isLeft
            ? '-bottom-3 -left-2 h-10 w-16 bg-indigo-500/30'
            : '-right-3 -top-2 h-10 w-16 bg-fuchsia-500/25'
        }`}
      />
      <div
        className={`pointer-events-none absolute rounded-full blur-md ${
          isLeft
            ? 'right-1 top-0 h-8 w-12 bg-cyan-400/15'
            : 'bottom-0 left-2 h-7 w-14 bg-sky-400/20'
        }`}
      />

      {/* Twinkling Starfield */}
      {stars.map((star, idx) => (
        <motion.span
          key={idx}
          animate={{ opacity: [0.35, 1, 0.35], scale: [0.85, 1.2, 0.85] }}
          transition={{
            repeat: Infinity,
            duration: star.d,
            delay: star.delay,
            ease: 'easeInOut',
          }}
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: `${star.s}px`,
            height: `${star.s}px`,
          }}
          className="absolute rounded-full bg-white shadow-[0_0_4px_rgba(255,255,255,0.9)]"
        />
      ))}

      {/* Distant Celestial Body */}
      {isLeft ? (
        /* Tiny Ringed Planet */
        <div className="pointer-events-none absolute bottom-1.5 right-3 sm:bottom-2 sm:right-5">
          <div className="relative flex h-3.5 w-3.5 items-center justify-center rounded-full bg-gradient-to-br from-amber-200 via-orange-300 to-rose-400 shadow-[0_0_6px_rgba(251,191,36,0.35)] sm:h-4.5 sm:w-4.5">
            <span className="h-[2px] w-7 -rotate-18 rounded-full border border-amber-100/75 sm:w-9" />
          </div>
        </div>
      ) : (
        /* Soft Blue Moon / Earth Horizon */
        <div className="pointer-events-none absolute -bottom-2.5 left-2.5 h-6 w-6 rounded-full bg-gradient-to-tr from-sky-600 via-cyan-300 to-emerald-200 opacity-85 shadow-[0_0_8px_rgba(56,189,248,0.45)] sm:-bottom-3 sm:left-4 sm:h-8 sm:w-8">
          <span className="absolute left-1.5 top-1 h-1.5 w-2.5 rounded-full bg-white/40 blur-[0.5px]" />
        </div>
      )}

      {/* Occasional Shooting Star / Meteor */}
      <motion.div
        initial={{ x: isLeft ? -24 : 150, y: isLeft ? -6 : -8, opacity: 0 }}
        animate={{
          x: isLeft ? [-24, 155] : [155, -28],
          y: isLeft ? [-6, 44] : [-8, 42],
          opacity: [0, 1, 1, 0],
        }}
        transition={{
          repeat: Infinity,
          duration: 1.05,
          delay: isLeft ? 2.2 : 6.8,
          repeatDelay: isLeft ? 8.5 : 10.5,
          ease: 'linear',
          times: [0, 0.12, 0.78, 1],
        }}
        className="pointer-events-none absolute left-0 top-0 flex items-center"
      >
        <div
          className={`flex items-center ${
            isLeft ? 'rotate-[18deg]' : 'rotate-[162deg]'
          }`}
        >
          <span className="h-[1.5px] w-8 rounded-full bg-gradient-to-r from-transparent via-cyan-200/80 to-white sm:w-11" />
          <span className="-ml-0.5 h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_6px_2px_rgba(186,230,253,0.95)]" />
        </div>
      </motion.div>

      {/* Secondary Subtle Meteor */}
      <motion.div
        initial={{ x: isLeft ? 155 : -24, y: -4, opacity: 0 }}
        animate={{
          x: isLeft ? [155, -28] : [-24, 155],
          y: [-4, 34],
          opacity: [0, 0.85, 0.85, 0],
        }}
        transition={{
          repeat: Infinity,
          duration: 0.9,
          delay: isLeft ? 11.5 : 3.6,
          repeatDelay: isLeft ? 13 : 12,
          ease: 'linear',
          times: [0, 0.15, 0.8, 1],
        }}
        className="pointer-events-none absolute left-0 top-1 flex items-center"
      >
        <div
          className={`flex items-center ${
            isLeft ? 'rotate-[165deg]' : 'rotate-[15deg]'
          }`}
        >
          <span className="h-[1px] w-6 rounded-full bg-gradient-to-r from-transparent via-amber-200/80 to-white sm:w-8" />
          <span className="-ml-0.5 h-1 w-1 rounded-full bg-amber-100 shadow-[0_0_5px_1px_rgba(253,230,138,0.9)]" />
        </div>
      </motion.div>

      {/* Occasional Drifting Mini Astronaut */}
      <motion.div
        initial={{
          x: isLeft ? -22 : 160,
          y: isLeft ? 10 : 8,
          rotate: isLeft ? -18 : 25,
          opacity: 0,
        }}
        animate={{
          x: isLeft ? [-22, 160] : [160, -22],
          y: isLeft ? [10, 18, 8, 15] : [8, 16, 6, 14],
          rotate: isLeft ? [-18, 220] : [25, -240],
          opacity: [0, 1, 1, 1, 0],
        }}
        transition={{
          repeat: Infinity,
          duration: 6.2,
          delay: isLeft ? 5.5 : 14.5,
          repeatDelay: isLeft ? 18 : 20,
          ease: 'linear',
          times: [0, 0.06, 0.5, 0.94, 1],
        }}
        className="pointer-events-none absolute left-0 top-0"
      >
        <div className="relative flex flex-col items-center scale-[0.72] sm:scale-[0.88]">
          {/* Tiny Backpack */}
          <span
            className="absolute -left-[3px] top-[3px] h-2.5 w-1.5 rounded-xs border border-stone-900/70"
            style={{ backgroundColor: isLeft ? '#be123c' : '#0369a1' }}
          />
          {/* Tiny Torso */}
          <span
            className="relative flex h-4 w-3.5 items-center justify-end rounded-t-full rounded-b-sm border border-stone-900/80 pr-[1px]"
            style={{
              background: isLeft
                ? 'linear-gradient(155deg, #f43f5e 55%, #be123c 100%)'
                : 'linear-gradient(155deg, #38bdf8 55%, #0369a1 100%)',
            }}
          >
            {/* Tiny Visor */}
            <span className="-mt-1 h-1.5 w-2.5 rounded-full border border-stone-900/60 bg-gradient-to-b from-sky-100 to-cyan-300" />
          </span>
          {/* Tiny Floating Legs */}
          <span className="-mt-[1px] flex gap-[2px]">
            <span
              className="h-1 w-1 rounded-b-xs border border-stone-900/70"
              style={{ backgroundColor: isLeft ? '#be123c' : '#0369a1' }}
            />
            <span
              className="h-1 w-1 rounded-b-xs border border-stone-900/70"
              style={{ backgroundColor: isLeft ? '#be123c' : '#0369a1' }}
            />
          </span>
        </div>
      </motion.div>

      {/* Subtle Glass Reflection Streaks */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-transparent" />
      <div className="pointer-events-none absolute -left-2 -top-2 h-16 w-4 rotate-[28deg] bg-white/8" />
    </div>
  );
};
