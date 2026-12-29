import React from 'react';
import { motion } from 'framer-motion';

const LANTERN_POSITIONS = [
  { x: 6, y: 28, size: 'lg', delay: 0 },
  { x: 16, y: 46, size: 'sm', delay: 0.35 },
  { x: 26, y: 50, size: 'lg', delay: 0.7 },
  { x: 37, y: 36, size: 'sm', delay: 0.15 },
  { x: 48, y: 48, size: 'lg', delay: 0.5 },
  { x: 59, y: 40, size: 'sm', delay: 0.85 },
  { x: 70, y: 50, size: 'lg', delay: 0.25 },
  { x: 81, y: 44, size: 'sm', delay: 0.6 },
  { x: 92, y: 28, size: 'lg', delay: 0.9 },
];

export const NewYearLanternGarland: React.FC = () => (
  <div
    className="pointer-events-none absolute inset-x-0 top-0 h-7 overflow-visible sm:h-8"
    style={{ zIndex: 4 }}
    aria-hidden="true"
  >
    <svg
      viewBox="0 0 100 20"
      preserveAspectRatio="none"
      className="h-full w-full"
    >
      <path
        d="M0 3 Q25 16 50 5 Q75 16 100 3"
        fill="none"
        stroke="#f59e0b"
        strokeWidth="0.55"
        opacity="0.72"
      />
    </svg>
    {LANTERN_POSITIONS.map((l, i) => {
      const isLarge = l.size === 'lg';
      return (
        <motion.span
          key={i}
          animate={{ rotate: [-6, 6, -6], opacity: [0.88, 1, 0.88] }}
          transition={{
            repeat: Infinity,
            duration: 3.2 + (i % 3) * 0.45,
            delay: l.delay,
            ease: 'easeInOut',
          }}
          style={{
            left: `${l.x}%`,
            top: `${l.y}%`,
            transformOrigin: 'top center',
          }}
          className="absolute -translate-x-1/2"
        >
          <span
            className={`relative block rounded-[45%] border border-amber-300/80 shadow-[0_0_10px_rgba(251,146,60,0.65)] ${
              isLarge
                ? 'h-3 w-2.5 bg-gradient-to-b from-red-500 via-rose-600 to-amber-500 sm:h-4 sm:w-3.5'
                : 'h-2.5 w-2 bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 sm:h-3 sm:w-2.5'
            }`}
          >
            <span className="absolute -bottom-1 left-1/2 h-1.5 w-[1.5px] -translate-x-1/2 bg-amber-300/90" />
          </span>
        </motion.span>
      );
    })}
  </div>
);

export const NewYearBannerEmblem: React.FC<{ className?: string }> = ({
  className = 'h-7 w-7',
}) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="14" fill="#991b1b" stroke="#fbbf24" strokeWidth="2.2" />
    <circle cx="16" cy="16" r="10.5" fill="none" stroke="#fde68a" strokeWidth="0.9" strokeDasharray="2 2" />
    <text
      x="16"
      y="20.5"
      textAnchor="middle"
      fill="#fef08a"
      fontSize="12"
      fontWeight="900"
      fontFamily="sans-serif"
    >
      27
    </text>
  </svg>
);
