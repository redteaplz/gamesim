import React from 'react';
import { getHatOption } from '../platform/utils';

interface HatGraphicDef {
  topClass: string;
  svg: React.ReactNode;
}

const HAT_GRAPHICS: Record<string, HatGraphicDef> = {
  crown: {
    topClass: '-top-3.5',
    svg: (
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
    ),
  },
  tophat: {
    topClass: '-top-4',
    svg: (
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
    ),
  },
  cap: {
    topClass: '-top-2.5',
    svg: (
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
    ),
  },
  bow: {
    topClass: '-top-3',
    svg: (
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
    ),
  },
  cat_ears: {
    topClass: '-top-3',
    svg: (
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
    ),
  },
  bunny_ears: {
    topClass: '-top-5',
    svg: (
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
    ),
  },
  sprout: {
    topClass: '-top-3.5',
    svg: (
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
    ),
  },
  headphones: {
    topClass: '-top-2.5',
    svg: (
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
    ),
  },
  grad_cap: {
    topClass: '-top-3.5',
    svg: (
      <svg width="32" height="18" viewBox="0 0 32 18" fill="none">
        <rect
          x="8"
          y="9"
          width="16"
          height="6"
          rx="1.5"
          fill="#1E293B"
          stroke="#0F172A"
          strokeWidth="1.3"
        />
        <path
          d="M16 2L30 7L16 12L2 7L16 2Z"
          fill="#334155"
          stroke="#0F172A"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M25.5 8.8V15.2"
          stroke="#FACC15"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="25.5" cy="15.8" r="1.6" fill="#FACC15" />
      </svg>
    ),
  },
  cowboy: {
    topClass: '-top-3.5',
    svg: (
      <svg width="34" height="18" viewBox="0 0 34 18" fill="none">
        <path
          d="M9 12C9.5 3 14 2 17 4.5C20 2 24.5 3 25 12H9Z"
          fill="#92400E"
          stroke="#451A03"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <rect x="9.5" y="10" width="15" height="2.4" fill="#D97706" />
        <path
          d="M2 11C5 16 29 16 32 11C30 14 4 14 2 11Z"
          fill="#78350F"
          stroke="#451A03"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  wizard: {
    topClass: '-top-4.5',
    svg: (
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
    ),
  },
  halo: {
    topClass: '-top-3.5',
    svg: (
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
    ),
  },
  devil_horns: {
    topClass: '-top-3',
    svg: (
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
    ),
  },
  party_hat: {
    topClass: '-top-4.5',
    svg: (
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
    ),
  },
  chef: {
    topClass: '-top-4.5',
    svg: (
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
    ),
  },
  flower: {
    topClass: '-top-3',
    svg: (
      <svg width="24" height="18" viewBox="0 0 24 18" fill="none">
        <circle cx="12" cy="5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
        <circle cx="7.5" cy="8.5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
        <circle cx="16.5" cy="8.5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
        <circle cx="9.5" cy="12.5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
        <circle cx="14.5" cy="12.5" r="3.5" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.2" />
        <circle cx="12" cy="9" r="2.8" fill="#FACC15" stroke="#B45309" strokeWidth="1.1" />
      </svg>
    ),
  },
  beret: {
    topClass: '-top-3',
    svg: (
      <svg width="28" height="16" viewBox="0 0 28 16" fill="none">
        <path
          d="M3 12C3 6.5 8 4 15 4.5C21.5 5 25.5 7.5 25 11.5C24.5 14 19 13.5 14 13.5C8 13.5 3 14.5 3 12Z"
          fill="#E11D48"
          stroke="#881337"
          strokeWidth="1.5"
        />
        <path d="M14 4.5L15.5 1.8" stroke="#881337" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  pirate: {
    topClass: '-top-3.5',
    svg: (
      <svg width="32" height="18" viewBox="0 0 32 18" fill="none">
        <path
          d="M2 13C6 4 13 2 16 5C19 2 26 4 30 13C24 16 8 16 2 13Z"
          fill="#18181B"
          stroke="#09090B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <line x1="12" y1="8" x2="20" y2="12" stroke="#F8FAFC" strokeWidth="1.2" strokeLinecap="round" />
        <line x1="12" y1="12" x2="20" y2="8" stroke="#F8FAFC" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="16" cy="9.5" r="2.2" fill="#F8FAFC" />
        <rect x="14.8" y="11" width="2.4" height="1.6" rx="0.5" fill="#F8FAFC" />
      </svg>
    ),
  },
  santa_hat: {
    topClass: '-top-4.5',
    svg: (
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
    ),
  },
  reindeer_antlers: {
    topClass: '-top-4.5',
    svg: (
      <svg width="36" height="20" viewBox="0 0 36 20" fill="none">
        <path
          d="M11 18L7.5 11L4 7.5M7.5 11L10.5 6.5M6.2 9.5L4.5 11.5"
          stroke="#78350F"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M25 18L28.5 11L32 7.5M28.5 11L25.5 6.5M29.8 9.5L31.5 11.5"
          stroke="#78350F"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <ellipse cx="14.5" cy="16.5" rx="3.2" ry="1.8" transform="rotate(-18 14.5 16.5)" fill="#16A34A" stroke="#14532D" strokeWidth="1" />
        <ellipse cx="21.5" cy="16.5" rx="3.2" ry="1.8" transform="rotate(18 21.5 16.5)" fill="#16A34A" stroke="#14532D" strokeWidth="1" />
        <circle cx="18" cy="16.2" r="1.7" fill="#DC2626" stroke="#7F1D1D" strokeWidth="0.8" />
      </svg>
    ),
  },
  elf_hat: {
    topClass: '-top-4.5',
    svg: (
      <svg width="32" height="22" viewBox="0 0 32 22" fill="none">
        <path
          d="M5 17C6 10.5 10.5 4.5 18 3C21.5 2.5 24 4.5 25.5 8C23 7 20.5 8 19.5 10.5L22 17H5Z"
          fill="#16A34A"
          stroke="#14532D"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M4 17L7.5 12.5L10.5 17L13.5 12.5L16.5 17L19.5 12.5L23 17H4Z"
          fill="#DC2626"
          stroke="#7F1D1D"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <circle cx="26" cy="8.5" r="2.6" fill="#FACC15" stroke="#92400E" strokeWidth="1.2" />
        <circle cx="25.3" cy="7.8" r="0.7" fill="#FEF08A" />
      </svg>
    ),
  },
  xmas_tree_hat: {
    topClass: '-top-5.5',
    svg: (
      <svg width="28" height="26" viewBox="0 0 28 26" fill="none">
        <path
          d="M14 1.2L15.1 3.7L17.8 4L15.7 5.7L16.3 8.3L14 6.9L11.7 8.3L12.3 5.7L10.2 4L12.9 3.7L14 1.2Z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <path d="M5 23L14 12L23 23H5Z" fill="#15803D" stroke="#14532D" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M7.5 16.5L14 8.5L20.5 16.5H7.5Z" fill="#16A34A" stroke="#14532D" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="11.5" cy="14.5" r="1.3" fill="#EF4444" />
        <circle cx="16.2" cy="13.5" r="1.2" fill="#FACC15" />
        <circle cx="9.8" cy="20.5" r="1.4" fill="#38BDF8" />
        <circle cx="14.5" cy="19.5" r="1.3" fill="#F43F5E" />
        <circle cx="18.8" cy="20.5" r="1.3" fill="#FDE047" />
      </svg>
    ),
  },
  snowman_hat: {
    topClass: '-top-4.5',
    svg: (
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
        <path
          d="M7 5.5C7 3.8 8.3 2.5 10 2.5H20C21.7 2.5 23 3.8 23 5.5C21.5 6.8 19.8 5.2 18 6.4C16 7.5 14 5.2 12 6.5C10.2 7.5 8.4 6.3 7 5.5Z"
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="1"
        />
        <rect x="7" y="12" width="16" height="3.2" fill="#DC2626" />
        <ellipse
          cx="15"
          cy="17"
          rx="12.5"
          ry="2.8"
          fill="#1E293B"
          stroke="#0F172A"
          strokeWidth="1.4"
        />
        <circle cx="19.5" cy="13.6" r="1.3" fill="#FACC15" stroke="#92400E" strokeWidth="0.7" />
      </svg>
    ),
  },
  glasses_2027: {
    topClass: '-top-3.5',
    svg: (
      <svg width="34" height="18" viewBox="0 0 34 18" fill="none">
        <rect x="2" y="5" width="12" height="9.5" rx="3" fill="#1E1B4B" stroke="#FACC15" strokeWidth="2" />
        <rect x="20" y="5" width="12" height="9.5" rx="3" fill="#1E1B4B" stroke="#FACC15" strokeWidth="2" />
        <rect x="14" y="8.5" width="6" height="2.4" fill="#FACC15" />
        <line x1="5" y1="12" x2="9" y2="7.5" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="23" y1="12" x2="27" y2="7.5" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="17" cy="3.5" r="2.2" fill="#F43F5E" stroke="#FEF08A" strokeWidth="1" />
      </svg>
    ),
  },
  ingot_hat: {
    topClass: '-top-4',
    svg: (
      <svg width="32" height="20" viewBox="0 0 32 20" fill="none">
        <path
          d="M2 13C3 18.5 29 18.5 30 13C27 9 22 12 21 8C19 3.5 13 3.5 11 8C10 12 5 9 2 13Z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <ellipse cx="16" cy="8.5" rx="4.5" ry="2.4" fill="#FEF08A" stroke="#D97706" strokeWidth="0.9" />
        <circle cx="16" cy="14" r="1.8" fill="#DC2626" />
      </svg>
    ),
  },
  gold_tiara: {
    topClass: '-top-4.5',
    svg: (
      <svg width="30" height="22" viewBox="0 0 30 22" fill="none">
        <path d="M4 19C6 12.5 24 12.5 26 19" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="9" y1="14" x2="7" y2="7" stroke="#FDE047" strokeWidth="1.6" />
        <line x1="15" y1="13" x2="15" y2="4" stroke="#FDE047" strokeWidth="1.8" />
        <line x1="21" y1="14" x2="23" y2="7" stroke="#FDE047" strokeWidth="1.6" />
        <circle cx="7" cy="6.5" r="2.3" fill="#F43F5E" stroke="#FEF08A" strokeWidth="0.9" />
        <circle cx="15" cy="3.8" r="2.8" fill="#FACC15" stroke="#FFFFFF" strokeWidth="1" />
        <circle cx="23" cy="6.5" r="2.3" fill="#38BDF8" stroke="#FEF08A" strokeWidth="0.9" />
      </svg>
    ),
  },
  lantern_band: {
    topClass: '-top-4.5',
    svg: (
      <svg width="32" height="22" viewBox="0 0 32 22" fill="none">
        <path d="M5 19C7 13 25 13 27 19" stroke="#991B1B" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="10" y1="15" x2="7.5" y2="10" stroke="#FACC15" strokeWidth="1.5" />
        <line x1="22" y1="15" x2="24.5" y2="10" stroke="#FACC15" strokeWidth="1.5" />
        <ellipse cx="7.5" cy="8" rx="3.8" ry="4.4" fill="#EF4444" stroke="#FACC15" strokeWidth="1.1" />
        <ellipse cx="24.5" cy="8" rx="3.8" ry="4.4" fill="#EF4444" stroke="#FACC15" strokeWidth="1.1" />
        <rect x="5.7" y="2.6" width="3.6" height="1.5" fill="#FACC15" />
        <rect x="22.7" y="2.6" width="3.6" height="1.5" fill="#FACC15" />
      </svg>
    ),
  },
};

export function getHatGraphic(hatId: string | null | undefined): HatGraphicDef | null {
  if (!hatId || hatId === 'none') return null;
  return HAT_GRAPHICS[hatId] || null;
}

interface HatThumbnailProps {
  hat?: string | null;
  className?: string;
}

/**
 * Centered real vector hat graphic for wardrobe buttons and preview chips (replaces emojis).
 */
export const HatThumbnail: React.FC<HatThumbnailProps> = ({ hat, className = 'h-7 w-9' }) => {
  const graphic = getHatGraphic(hat);
  if (graphic) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full ${className}`}
      >
        {graphic.svg}
      </span>
    );
  }
  const opt = getHatOption(hat);
  if (!opt) return null;
  return <span className="text-lg leading-none">{opt.icon}</span>;
};
