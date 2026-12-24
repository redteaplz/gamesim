import React from 'react';
import { motion } from 'framer-motion';
import { getHatOption, getSuitColor } from '../platform/utils';

interface CrewmateHatProps {
  hat?: string | null;
  scale?: number;
}

/**
 * Cute headwear perched cleanly on top of the crewmate's head.
 */
export const CrewmateHat: React.FC<CrewmateHatProps> = ({ hat, scale = 1 }) => {
  if (!hat || hat === 'none') return null;

  const baseStyle: React.CSSProperties = {
    transform: `scale(${scale})`,
    transformOrigin: 'bottom center',
  };

  // Custom crisp SVG headwear for maximum Among Us charm
  switch (hat) {
    case 'crown':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="26" height="18" viewBox="0 0 26 18" fill="none">
            <path
              d="M3 15L1.5 5L8 9.5L13 2.5L18 9.5L24.5 5L23 15H3Z"
              fill="#FACC15"
              stroke="#78350F"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="13" cy="11.5" r="1.6" fill="#EF4444" />
            <circle cx="7.5" cy="12" r="1.2" fill="#38BDF8" />
            <circle cx="18.5" cy="12" r="1.2" fill="#38BDF8" />
          </svg>
        </div>
      );
    case 'tophat':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-4 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="28" height="20" viewBox="0 0 28 20" fill="none">
            <rect
              x="6"
              y="2"
              width="16"
              height="13"
              rx="2.5"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="1.5"
            />
            <rect x="6" y="11" width="16" height="3" fill="#EF4444" />
            <rect
              x="2"
              y="14"
              width="24"
              height="3.5"
              rx="1.75"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      );
    case 'cap':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="30" height="16" viewBox="0 0 30 16" fill="none">
            <path
              d="M4 12C4 6.5 8.5 3 14.5 3C20.5 3 24 6.5 24 12H4Z"
              fill="#2563EB"
              stroke="#1E3A8A"
              strokeWidth="1.5"
            />
            <path
              d="M15 11.5H28C28.5 11.5 28.5 14 26 14H14.5L15 11.5Z"
              fill="#1D4ED8"
              stroke="#1E3A8A"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle cx="14.5" cy="2.8" r="1.5" fill="#FACC15" />
          </svg>
        </div>
      );
    case 'bow':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="28" height="16" viewBox="0 0 28 16" fill="none">
            <path
              d="M14 8L4 3C2.5 5 2.5 11 4 13L14 8Z"
              fill="#F43F5E"
              stroke="#881337"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M14 8L24 3C25.5 5 25.5 11 24 13L14 8Z"
              fill="#F43F5E"
              stroke="#881337"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle
              cx="14"
              cy="8"
              r="3"
              fill="#FDA4AF"
              stroke="#881337"
              strokeWidth="1.4"
            />
          </svg>
        </div>
      );
    case 'cat_ears':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="30" height="16" viewBox="0 0 30 16" fill="none">
            <path
              d="M3 14L6 2.5L13 11.5Z"
              fill="#334155"
              stroke="#0F172A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M5.5 12L7 5.5L10.5 10.5Z" fill="#FDA4AF" />
            <path
              d="M27 14L24 2.5L17 11.5Z"
              fill="#334155"
              stroke="#0F172A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M24.5 12L23 5.5L19.5 10.5Z" fill="#FDA4AF" />
          </svg>
        </div>
      );
    case 'bunny_ears':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="26" height="24" viewBox="0 0 26 24" fill="none">
            <ellipse
              cx="8"
              cy="11"
              rx="3.5"
              ry="9.5"
              transform="rotate(-10 8 11)"
              fill="#FFFFFF"
              stroke="#475569"
              strokeWidth="1.5"
            />
            <ellipse
              cx="8"
              cy="11.5"
              rx="1.6"
              ry="6"
              transform="rotate(-10 8 11.5)"
              fill="#FDA4AF"
            />
            <ellipse
              cx="18"
              cy="11"
              rx="3.5"
              ry="9.5"
              transform="rotate(10 18 11)"
              fill="#FFFFFF"
              stroke="#475569"
              strokeWidth="1.5"
            />
            <ellipse
              cx="18"
              cy="11.5"
              rx="1.6"
              ry="6"
              transform="rotate(10 18 11.5)"
              fill="#FDA4AF"
            />
          </svg>
        </div>
      );
    case 'sprout':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="24" height="18" viewBox="0 0 24 18" fill="none">
            <path
              d="M12 16V8"
              stroke="#15803D"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M12 9C12 4.5 7 2 3.5 4.5C4.5 9 8.5 10.5 12 9Z"
              fill="#4ADE80"
              stroke="#15803D"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M12 9C12 4.5 17 2 20.5 4.5C19.5 9 15.5 10.5 12 9Z"
              fill="#22C55E"
              stroke="#15803D"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );
    case 'headphones':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="36" height="22" viewBox="0 0 36 22" fill="none">
            <path
              d="M5 14C5 6.5 10.5 2.5 18 2.5C25.5 2.5 31 6.5 31 14"
              stroke="#1E293B"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <rect
              x="2"
              y="11"
              width="6"
              height="9"
              rx="2.5"
              fill="#A855F7"
              stroke="#1E293B"
              strokeWidth="1.5"
            />
            <rect
              x="28"
              y="11"
              width="6"
              height="9"
              rx="2.5"
              fill="#A855F7"
              stroke="#1E293B"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      );
    case 'halo':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="28" height="12" viewBox="0 0 28 12" fill="none">
            <ellipse
              cx="14"
              cy="6"
              rx="10.5"
              ry="3.5"
              stroke="#FACC15"
              strokeWidth="2.8"
            />
            <ellipse
              cx="14"
              cy="6"
              rx="10.5"
              ry="3.5"
              stroke="#FEF08A"
              strokeWidth="1"
            />
          </svg>
        </div>
      );
    case 'devil_horns':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="30" height="16" viewBox="0 0 30 16" fill="none">
            <path
              d="M11 13C7 12.5 4 9 3.5 3C6.5 5 9.5 6.5 12 10Z"
              fill="#DC2626"
              stroke="#7F1D1D"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M19 13C23 12.5 26 9 26.5 3C23.5 5 20.5 6.5 18 10Z"
              fill="#DC2626"
              stroke="#7F1D1D"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );
    case 'party_hat':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-4.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="24" height="22" viewBox="0 0 24 22" fill="none">
            <path
              d="M4 19L12 3L20 19H4Z"
              fill="#EC4899"
              stroke="#831843"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M8.5 10L15.5 10" stroke="#FACC15" strokeWidth="2" />
            <path d="M6.5 14.5L17.5 14.5" stroke="#38BDF8" strokeWidth="2" />
            <circle cx="12" cy="2.5" r="2.2" fill="#FACC15" />
          </svg>
        </div>
      );
    case 'chef':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-4.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="28" height="22" viewBox="0 0 28 22" fill="none">
            <path
              d="M6 14C3.5 13 3 9 5.5 7.5C6.5 4.5 10 3.5 14 4.5C18 3.5 21.5 4.5 22.5 7.5C25 9 24.5 13 22 14V18H6V14Z"
              fill="#FFFFFF"
              stroke="#64748B"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <line x1="6.5" y1="15" x2="21.5" y2="15" stroke="#CBD5E1" strokeWidth="1.4" />
          </svg>
        </div>
      );
    case 'wizard':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-4.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="30" height="22" viewBox="0 0 30 22" fill="none">
            <path
              d="M6 17L15 2L22 17H6Z"
              fill="#6D28D9"
              stroke="#3B0764"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <ellipse
              cx="15"
              cy="17.5"
              rx="13"
              ry="3"
              fill="#7C3AED"
              stroke="#3B0764"
              strokeWidth="1.4"
            />
            <circle cx="14" cy="10" r="1.4" fill="#FACC15" />
            <circle cx="17" cy="13.5" r="1" fill="#FDE047" />
          </svg>
        </div>
      );
    case 'flower':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="24" height="18" viewBox="0 0 24 18" fill="none">
            <circle cx="12" cy="5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
            <circle cx="7.5" cy="8.5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
            <circle cx="16.5" cy="8.5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
            <circle cx="9.5" cy="12.5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
            <circle cx="14.5" cy="12.5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
            <circle cx="12" cy="9" r="2.8" fill="#FACC15" stroke="#B45309" strokeWidth="1.1" />
          </svg>
        </div>
      );
    case 'beret':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="28" height="16" viewBox="0 0 28 16" fill="none">
            <path
              d="M3 12C3 6.5 8 4 15 4.5C21.5 5 25.5 7.5 25 11.5C24.5 14 19 13.5 14 13.5C8 13.5 3 14.5 3 12Z"
              fill="#E11D48"
              stroke="#881337"
              strokeWidth="1.5"
            />
            <path d="M14 4.5L15.5 1.8" stroke="#881337" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      );
    case 'santa_hat':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-4.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="32" height="22" viewBox="0 0 32 22" fill="none">
            <path
              d="M5 17C5 10.5 10 3.5 17.5 3.5C22.5 3.5 25.5 7 27 11.5L23.5 13C22 9.5 19.5 8 17 8.5C15 9 18 12.5 20.5 17H5Z"
              fill="#DC2626"
              stroke="#7F1D1D"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <rect
              x="3.5"
              y="14.5"
              width="20"
              height="5.2"
              rx="2.6"
              fill="#FFFFFF"
              stroke="#94A3B8"
              strokeWidth="1.3"
            />
            <circle cx="26.5" cy="12" r="3" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.3" />
          </svg>
        </div>
      );
    case 'reindeer_antlers':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-4.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="36" height="20" viewBox="0 0 36 20" fill="none">
            {/* Left antler */}
            <path
              d="M11 18L7.5 11L4 7.5M7.5 11L10.5 6.5M6.2 9.5L4.5 11.5"
              stroke="#78350F"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Right antler */}
            <path
              d="M25 18L28.5 11L32 7.5M28.5 11L25.5 6.5M29.8 9.5L31.5 11.5"
              stroke="#78350F"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Holly leaves & berries in center */}
            <ellipse cx="14.5" cy="16.5" rx="3.2" ry="1.8" transform="rotate(-18 14.5 16.5)" fill="#16A34A" stroke="#14532D" strokeWidth="1" />
            <ellipse cx="21.5" cy="16.5" rx="3.2" ry="1.8" transform="rotate(18 21.5 16.5)" fill="#16A34A" stroke="#14532D" strokeWidth="1" />
            <circle cx="18" cy="16.2" r="1.7" fill="#DC2626" stroke="#7F1D1D" strokeWidth="0.8" />
          </svg>
        </div>
      );
    case 'elf_hat':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-4.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="32" height="22" viewBox="0 0 32 22" fill="none">
            <path
              d="M5 17C6 10.5 10.5 4.5 18 3C21.5 2.5 24 4.5 25.5 8C23 7 20.5 8 19.5 10.5L22 17H5Z"
              fill="#16A34A"
              stroke="#14532D"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Red zigzag trim */}
            <path
              d="M4 17L7.5 12.5L10.5 17L13.5 12.5L16.5 17L19.5 12.5L23 17H4Z"
              fill="#DC2626"
              stroke="#7F1D1D"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Gold bell */}
            <circle cx="26" cy="8.5" r="2.6" fill="#FACC15" stroke="#92400E" strokeWidth="1.2" />
            <circle cx="25.3" cy="7.8" r="0.7" fill="#FEF08A" />
          </svg>
        </div>
      );
    case 'xmas_tree_hat':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-5.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="28" height="26" viewBox="0 0 28 26" fill="none">
            {/* Star on top */}
            <path
              d="M14 1.2L15.1 3.7L17.8 4L15.7 5.7L16.3 8.3L14 6.9L11.7 8.3L12.3 5.7L10.2 4L12.9 3.7L14 1.2Z"
              fill="#FACC15"
              stroke="#B45309"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            {/* Tree tiers */}
            <path d="M5 23L14 12L23 23H5Z" fill="#15803D" stroke="#14532D" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M7.5 16.5L14 8.5L20.5 16.5H7.5Z" fill="#16A34A" stroke="#14532D" strokeWidth="1.3" strokeLinejoin="round" />
            {/* Ornaments */}
            <circle cx="11.5" cy="14.5" r="1.3" fill="#EF4444" />
            <circle cx="16.2" cy="13.5" r="1.2" fill="#FACC15" />
            <circle cx="9.8" cy="20.5" r="1.4" fill="#38BDF8" />
            <circle cx="14.5" cy="19.5" r="1.3" fill="#F43F5E" />
            <circle cx="18.8" cy="20.5" r="1.3" fill="#FDE047" />
          </svg>
        </div>
      );
    case 'snowman_hat':
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-4.5 left-1/2 z-20 -translate-x-1/2"
        >
          <svg width="30" height="22" viewBox="0 0 30 22" fill="none">
            <rect
              x="7"
              y="3"
              width="16"
              height="13.5"
              rx="2"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="1.4"
            />
            {/* Snow frosting on top */}
            <path
              d="M7 5.5C7 3.8 8.3 2.5 10 2.5H20C21.7 2.5 23 3.8 23 5.5C21.5 6.8 19.8 5.2 18 6.4C16 7.5 14 5.2 12 6.5C10.2 7.5 8.4 6.3 7 5.5Z"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1"
            />
            {/* Red ribbon band */}
            <rect x="7" y="12" width="16" height="3.2" fill="#DC2626" />
            {/* Brim */}
            <ellipse
              cx="15"
              cy="17"
              rx="12.5"
              ry="2.8"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="1.4"
            />
            {/* Tiny holly */}
            <circle cx="19.5" cy="13.6" r="1.3" fill="#FACC15" stroke="#92400E" strokeWidth="0.7" />
          </svg>
        </div>
      );
    default: {
      // Crisp emoji headwear fallback (grad_cap, cowboy, pirate)
      const opt = getHatOption(hat);
      if (!opt) return null;
      return (
        <div
          style={baseStyle}
          className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2 text-base leading-none drop-shadow-xs select-none"
        >
          {opt.icon}
        </div>
      );
    }
  }
};

interface CrewmateBodyProps {
  color?: string;
  hat?: string | null;
  seed: string;
  facing?: 'left' | 'right';
  /** Optional unit vector in screen coords pointing toward target (e.g. table center when seated) */
  lookDir?: { x: number; y: number } | null;
  sitting?: boolean;
  compact?: boolean;
  dancing?: boolean;
  drinking?: boolean;
  dead?: boolean;
  size?: 'stage' | 'preview';
}

/**
 * Full Among Us-style crewmate character with glossy visor, backpack, animated legs, and perched hat.
 */
export const CrewmateBody: React.FC<CrewmateBodyProps> = ({
  color,
  hat,
  seed,
  facing = 'right',
  lookDir = null,
  sitting = false,
  compact = false,
  dancing = false,
  drinking = false,
  dead = false,
  size = 'stage',
}) => {
  const suit = getSuitColor(color, seed);
  const isPreview = size === 'preview';

  if (dead) {
    const scale = isPreview ? 1.8 : compact ? 0.85 : 1;
    return (
      <div
        className="relative flex flex-col items-center justify-end"
        style={{
          transform: `scale(${scale})`,
          transformOrigin: 'bottom center',
        }}
      >
        <svg
          width="48"
          height="42"
          viewBox="0 0 48 42"
          fill="none"
          className="overflow-visible drop-shadow-xs"
        >
          {/* Cartoon coffee/crimson splash puddle */}
          <ellipse cx="24" cy="36.5" rx="18" ry="4.5" fill="#7f1d1d" opacity="0.28" />
          <ellipse cx="26" cy="37" rx="12" ry="3" fill="#ef4444" opacity="0.35" />

          {/* Lower body shadow / fallen backpack bump */}
          <rect
            x="9"
            y="22"
            width="6.5"
            height="10"
            rx="3"
            fill={suit.shade}
            stroke="#1c1917"
            strokeWidth="1.8"
          />

          {/* Sliced half-body ("drumstick") torso */}
          <path
            d="M12.5 22C12.5 18.8 18 17 25 17C32 17 37.5 18.8 37.5 22V31.5C37.5 34 35.5 35.5 33 35.5H28.5V31.5C28.5 30.2 27 29.3 25 29.3C23 29.3 21.5 30.2 21.5 31.5V35.5H17C14.5 35.5 12.5 34 12.5 31.5V22Z"
            fill={suit.body}
            stroke="#1c1917"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Subtle lower belly shading */}
          <path
            d="M13.8 25.5C15.5 27.6 19.8 28.6 25 28.6C30.2 28.6 34.5 27.6 36.2 25.5V31.2C36.2 33 34.8 34.2 32.8 34.2H29.6V31.1C29.6 29.3 27.7 28 25 28C22.3 28 20.4 29.3 20.4 31.1V34.2H17.2C15.2 34.2 13.8 33 13.8 31.2V25.5Z"
            fill={suit.shade}
            opacity="0.45"
          />

          {/* Meat cross-section top oval */}
          <ellipse
            cx="25"
            cy="21"
            rx="12.2"
            ry="4.2"
            fill="#fca5a5"
            stroke="#1c1917"
            strokeWidth="1.9"
          />
          <ellipse cx="25" cy="21" rx="8.8" ry="2.7" fill="#dc2626" opacity="0.6" />

          {/* Iconic white cartoon bone sticking straight up */}
          <path
            d="M22.2 20.8V11.2C20.1 11 18.8 9.4 19 7.6C19.2 5.7 21.1 4.6 23 5.4C23.8 5.7 24.4 6.2 25 6.8C25.6 6.2 26.2 5.7 27 5.4C28.9 4.6 30.8 5.7 31 7.6C31.2 9.4 29.9 11 27.8 11.2V20.8C27.8 21.8 26.5 22.3 25 22.3C23.5 22.3 22.2 21.8 22.2 20.8Z"
            fill="#ffffff"
            stroke="#1c1917"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <ellipse cx="23.5" cy="7.5" rx="1.4" ry="0.9" fill="#e2e8f0" />
          <path d="M23.8 12.5V19.2" stroke="#e2e8f0" strokeWidth="1.3" strokeLinecap="round" />
        </svg>

        {/* Knocked-off hat lying gently to the side */}
        {hat && hat !== 'none' && (
          <div
            className="pointer-events-none absolute -right-3 bottom-1 opacity-90"
            style={{ transform: 'rotate(28deg) scale(0.72)' }}
          >
            <CrewmateHat hat={hat} scale={1} />
          </div>
        )}
      </div>
    );
  }

  const torsoClass = isPreview
    ? 'h-20 w-16 rounded-t-full rounded-b-2xl border-[3px]'
    : compact
      ? 'h-7 w-6.5 rounded-t-full rounded-b-xl border-2 sm:h-8.5 sm:w-7.5'
      : 'h-9 w-8 rounded-t-full rounded-b-xl border-2 sm:h-11 sm:w-9';

  const visorClass = isPreview
    ? 'h-7 w-11 -mt-3 rounded-full border-[2.5px]'
    : compact
      ? 'h-3 w-4.5 -mt-1.5 rounded-full border'
      : 'h-3.5 w-5.5 -mt-2 rounded-full border-[1.5px] sm:h-4.5 sm:w-6.5';

  const backpackClass = isPreview
    ? 'top-6 h-10 w-4 rounded-lg border-[2.5px]'
    : compact
      ? 'top-2 h-4 w-2 rounded-md border'
      : 'top-2.5 h-5 w-2.5 rounded-md border sm:top-3 sm:h-6';

  const hatScale = isPreview ? 1.85 : compact ? 0.85 : 1;
  const activeLook = sitting && !isPreview ? lookDir : null;
  const isFacingAway = Boolean(activeLook && activeLook.y < -0.58);
  const visorOffsetX = activeLook
    ? activeLook.x * (compact ? 3.8 : 5.2)
    : facing === 'right'
      ? isPreview
        ? 5
        : 2.5
      : isPreview
        ? -5
        : -2.5;
  const visorOffsetY = activeLook ? activeLook.y * (compact ? 2.4 : 3.4) : 0;
  const backpackTranslateX = activeLook
    ? -activeLook.x * (compact ? 14 : 17)
    : undefined;
  const backpackTranslateY = activeLook
    ? -activeLook.y * (compact ? 4 : 5.5) + 1
    : sitting
      ? 1
      : 0;
  const backFacingPackShiftX = activeLook
    ? -activeLook.x * (compact ? 4.5 : 6)
    : 0;
  const showSideBackpack = !activeLook || Math.abs(activeLook.x) > 0.35;

  return (
    <div
      className={`relative flex flex-col items-center transition-transform duration-200 ${
        sitting && !isPreview ? 'translate-y-[2px]' : ''
      }`}
    >
      {/* Headwear perched on top */}
      <CrewmateHat hat={hat} scale={hatScale} />

      {/* Backpack (sits opposite lookDir against the chair backrest; comes forward on bottom seats facing away) */}
      {isFacingAway ? (
        <div
          className={`pointer-events-none absolute z-20 rounded-md border-[1.5px] border-stone-900/80 shadow-xs transition-transform duration-200 ${
            compact ? 'top-2.5 h-4 w-5' : 'top-3.5 h-5 w-6'
          }`}
          style={{
            backgroundColor: suit.shade,
            left: '50%',
            transform: `translateX(calc(-50% + ${backFacingPackShiftX}px))`,
          }}
        >
          <span className="absolute inset-x-1 top-1 h-0.5 rounded-full bg-white/25" />
        </div>
      ) : (
        showSideBackpack && (
          <div
            className={`absolute border-stone-900/75 transition-transform duration-200 ${backpackClass}`}
            style={{
              backgroundColor: suit.shade,
              left: activeLook
                ? '50%'
                : facing === 'right'
                  ? isPreview
                    ? '-9px'
                    : '-4px'
                  : 'auto',
              right: activeLook
                ? 'auto'
                : facing === 'left'
                  ? isPreview
                    ? '-9px'
                    : '-4px'
                  : 'auto',
              transform: activeLook
                ? `translate(calc(-50% + ${backpackTranslateX}px), ${backpackTranslateY}px) scaleY(0.88)`
                : sitting
                  ? 'translateY(1px) scaleY(0.88)'
                  : undefined,
            }}
          />
        )
      )}

      {/* Main Bean Torso (wider & nestled lower when seated, upright when standing) */}
      <div
        className={`relative flex items-center justify-center border-stone-900/85 shadow-sm transition-transform duration-200 ${torsoClass}`}
        style={{
          background: `linear-gradient(155deg, ${suit.body} 55%, ${suit.shade} 100%)`,
          transformOrigin: 'bottom center',
          transform: sitting ? 'scaleX(1.08) scaleY(0.86)' : 'scale(1)',
        }}
      >
        {/* Classic Glossy Sky-Blue Glass Visor (hidden on pure back-facing seats) */}
        {!isFacingAway && (
          <div
            className={`relative overflow-hidden border-stone-900/75 bg-gradient-to-b from-sky-200 via-cyan-300 to-sky-500 shadow-inner transition-transform duration-200 ${visorClass}`}
            style={{
              transform: `translate(${visorOffsetX}px, ${visorOffsetY}px)`,
            }}
          >
            {/* Specular Reflection Highlight */}
            <span
              className={`absolute left-1 top-0.5 rounded-full bg-white/85 ${
                isPreview ? 'h-2 w-5' : 'h-1 w-2.5 sm:h-1.5 sm:w-3'
              }`}
            />
          </div>
        )}

        {/* Crisp lap/hip crease curve showing seated posture on chair cushion */}
        {sitting && !isFacingAway && (
          <span
            className={`pointer-events-none absolute inset-x-1 bottom-0.5 rounded-full border-b-2 border-stone-900/25 ${
              isPreview ? 'h-2.5' : 'h-1.5'
            }`}
          />
        )}
      </div>

      {/* Animated Ceramic Coffee Mug & Steam when drinking at the coffee bar */}
      {drinking && (
        <motion.div
          animate={{
            y: [0, -7, -8, -1, -7, -8, 0],
            x:
              facing === 'left'
                ? [0, 3, 4, 0, 3, 4, 0]
                : [0, -3, -4, 0, -3, -4, 0],
            rotate:
              facing === 'left'
                ? [0, 26, 30, 4, 26, 30, 0]
                : [0, -26, -30, -4, -26, -30, 0],
          }}
          transition={{
            duration: 1.25,
            times: [0, 0.22, 0.36, 0.52, 0.72, 0.86, 1],
            ease: 'easeInOut',
          }}
          style={{
            left: facing === 'left' ? (isPreview ? '-18px' : '-10px') : 'auto',
            right: facing === 'right' ? (isPreview ? '-18px' : '-10px') : 'auto',
            top: isPreview ? '34px' : compact ? '12px' : '15px',
            transformOrigin: facing === 'left' ? 'right center' : 'left center',
          }}
          className="pointer-events-none absolute z-30"
        >
          {/* Rising steam wisps above the mug */}
          <motion.span
            animate={{ y: [0, -7, -12], opacity: [0, 0.9, 0], x: [0, -1.5, 1.5] }}
            transition={{ repeat: Infinity, duration: 0.7, ease: 'easeOut' }}
            className="pointer-events-none absolute -top-2.5 left-1 text-[9px] font-black leading-none text-amber-100 drop-shadow-[0_0_2px_rgba(120,53,15,0.6)]"
          >
            ~
          </motion.span>
          <motion.span
            animate={{ y: [0, -8, -13], opacity: [0, 0.8, 0], x: [0, 1.5, -1] }}
            transition={{ repeat: Infinity, duration: 0.75, delay: 0.25, ease: 'easeOut' }}
            className="pointer-events-none absolute -top-3 left-2.5 text-[8px] font-black leading-none text-white drop-shadow-[0_0_2px_rgba(120,53,15,0.5)]"
          >
            ~
          </motion.span>

          {/* Mini SVG Latte Mug (handle points outward) */}
          <svg
            width={isPreview ? 24 : compact ? 13 : 16}
            height={isPreview ? 22 : compact ? 12 : 15}
            viewBox="0 0 18 16"
            fill="none"
            className="overflow-visible drop-shadow-sm"
            style={{ transform: facing === 'left' ? 'scaleX(-1)' : undefined }}
          >
            {/* Outer Handle */}
            <path
              d="M13 5.5H14.6C15.9 5.5 16.8 6.4 16.8 7.7V8.4C16.8 9.7 15.9 10.6 14.6 10.6H13"
              stroke="#78350F"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M13 5.8H14.5C15.6 5.8 16.4 6.6 16.4 7.7V8.4C16.4 9.5 15.6 10.3 14.5 10.3H13"
              stroke="#FFF7ED"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
            {/* Ceramic Mug Body */}
            <path
              d="M2.5 3.5H13.5V10.8C13.5 12.8 11.9 14.2 9.9 14.2H6.1C4.1 14.2 2.5 12.8 2.5 10.8V3.5Z"
              fill="#FFF7ED"
              stroke="#57534E"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Kraft Café Sleeve Band */}
            <rect x="2.9" y="7" width="10.2" height="3.2" fill="#D97706" opacity="0.88" />
            {/* Tiny White Heart on Sleeve */}
            <circle cx="8" cy="8.6" r="0.9" fill="#FEF3C7" />
            {/* Dark Espresso Surface */}
            <ellipse cx="8" cy="3.6" rx="5.3" ry="1.6" fill="#451A03" stroke="#57534E" strokeWidth="1.2" />
            {/* Latte Foam Dot */}
            <ellipse cx="7.4" cy="3.5" rx="1.8" ry="0.6" fill="#FDE68A" opacity="0.85" />
          </svg>
        </motion.div>
      )}

      {/* Legs: clearly distinct forward-tucked seated knees vs tall upright standing legs */}
      {sitting ? (
        isFacingAway ? (
          <div className={isPreview ? 'h-2' : 'h-1'} />
        ) : (
          <div
            className={`relative z-10 flex items-center transition-transform duration-200 ${
              isPreview ? '-mt-2.5 gap-3.5' : '-mt-1.5 gap-2'
            }`}
            style={{
              transform: activeLook
                ? `translate(${activeLook.x * (compact ? 2.5 : 3.5)}px, ${activeLook.y * (compact ? 1.4 : 2)}px)`
                : undefined,
            }}
          >
            <span
              className={`relative flex items-center justify-center rounded-full border-[1.5px] border-stone-900/85 shadow-xs ${
                isPreview ? 'h-4.5 w-6' : compact ? 'h-2 w-3' : 'h-2.5 w-3.5'
              }`}
              style={{ backgroundColor: suit.body }}
            >
              <span className="h-[40%] w-[45%] rounded-full bg-white/30" />
            </span>
            <span
              className={`relative flex items-center justify-center rounded-full border-[1.5px] border-stone-900/85 shadow-xs ${
                isPreview ? 'h-4.5 w-6' : compact ? 'h-2 w-3' : 'h-2.5 w-3.5'
              }`}
              style={{ backgroundColor: suit.body }}
            >
              <span className="h-[40%] w-[45%] rounded-full bg-white/30" />
            </span>
          </div>
        )
      ) : dancing ? (
        <div className={`-mt-0.5 flex ${isPreview ? 'gap-3.5' : 'gap-2'}`}>
          <motion.span
            animate={{ y: [0, -3.5, 0, 1, 0], rotate: [-18, 14, -18] }}
            transition={{ repeat: Infinity, duration: 0.48, ease: 'easeInOut' }}
            className={`${isPreview ? 'h-6 w-5' : compact ? 'h-3 w-2.5' : 'h-3.5 w-2.5 sm:h-4 sm:w-3'} rounded-b-lg border-x-2 border-b-2 border-stone-900/85`}
            style={{ backgroundColor: suit.shade }}
          />
          <motion.span
            animate={{ y: [0, 1, 0, -3.5, 0], rotate: [14, -18, 14] }}
            transition={{ repeat: Infinity, duration: 0.48, ease: 'easeInOut' }}
            className={`${isPreview ? 'h-6 w-5' : compact ? 'h-3 w-2.5' : 'h-3.5 w-2.5 sm:h-4 sm:w-3'} rounded-b-lg border-x-2 border-b-2 border-stone-900/85`}
            style={{ backgroundColor: suit.shade }}
          />
        </div>
      ) : (
        <div className={`-mt-0.5 flex ${isPreview ? 'gap-3.5' : 'gap-2'}`}>
          <span
            className={`${isPreview ? 'h-6 w-5' : compact ? 'h-3 w-2.5' : 'h-3.5 w-2.5 sm:h-4 sm:w-3'} rounded-b-lg border-x-2 border-b-2 border-stone-900/85`}
            style={{ backgroundColor: suit.shade }}
          />
          <span
            className={`${isPreview ? 'h-6 w-5' : compact ? 'h-3 w-2.5' : 'h-3.5 w-2.5 sm:h-4 sm:w-3'} rounded-b-lg border-x-2 border-b-2 border-stone-900/85`}
            style={{ backgroundColor: suit.shade }}
          />
        </div>
      )}
    </div>
  );
};

interface CrewmateBadgeProps {
  color?: string;
  hat?: string | null;
  seed: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

/**
 * Compact crewmate icon for roster chips, podiums, leaderboards, and chat feeds.
 */
export const CrewmateBadge: React.FC<CrewmateBadgeProps> = ({
  color,
  hat,
  seed,
  size = 'sm',
}) => {
  const suit = getSuitColor(color, seed);
  const hatOpt = getHatOption(hat);

  const dims =
    size === 'lg'
      ? { wrap: 'h-12 w-10', visor: 'h-3.5 w-5.5 top-2.5', hatText: 'text-base -top-2.5' }
      : size === 'md'
        ? { wrap: 'h-8 w-7', visor: 'h-2.5 w-4 top-1.5', hatText: 'text-xs -top-2' }
        : size === 'sm'
          ? { wrap: 'h-6 w-5', visor: 'h-2 w-3 top-1', hatText: 'text-[10px] -top-1.5' }
          : { wrap: 'h-4.5 w-4', visor: 'h-1.5 w-2.5 top-1', hatText: 'text-[9px] -top-1.5' };

  return (
    <span className="relative inline-flex shrink-0 items-center justify-center align-middle">
      {hatOpt && (
        <span
          className={`pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 leading-none drop-shadow-2xs ${dims.hatText}`}
        >
          {hatOpt.icon}
        </span>
      )}
      <span
        className={`relative inline-block rounded-t-full rounded-b-md border-[1.5px] border-stone-900/80 shadow-2xs ${dims.wrap}`}
        style={{
          background: `linear-gradient(155deg, ${suit.body} 55%, ${suit.shade} 100%)`,
        }}
      >
        <span
          className={`absolute right-0.5 rounded-full border border-stone-900/70 bg-gradient-to-b from-sky-200 to-sky-400 ${dims.visor}`}
        />
      </span>
    </span>
  );
};
