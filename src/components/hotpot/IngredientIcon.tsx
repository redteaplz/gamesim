import React from 'react';
import { renderExtraIngredientSvg } from '../IngredientSvgIcons';

/**
 * Renders an ingredient icon: custom SVG artwork for taro, poison_potato, and mushroom (enoki)
 * (cleanly replacing plain emojis), emoji for all others.
 */
export const IngredientIcon: React.FC<{
  id: string;
  emoji: string;
  className?: string;
}> = ({ id, emoji, className = 'inline-block h-[1.15em] w-[1.15em] align-[-0.18em]' }) => {
  if (id === 'taro') {
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        aria-hidden="true"
      >
        {/* Little green taro sprout */}
        <path d="M16 9 C13 4, 8 4, 9 8 C11 10, 14 10, 16 9 Z" fill="#4ade80" stroke="#166534" strokeWidth="1.2" />
        <path d="M16 9 C19 3, 24 4, 23 8 C21 10, 18 10, 16 9 Z" fill="#22c55e" stroke="#166534" strokeWidth="1.2" />
        {/* Plump taro tuber body */}
        <ellipse cx="16" cy="19.5" rx="9.5" ry="10.5" fill="#7c5678" stroke="#3b233a" strokeWidth="1.8" />
        {/* Horizontal fibrous taro rings */}
        <path d="M8 15.5 Q16 17.5 24 15.5" fill="none" stroke="#4f304c" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <path d="M7.5 20 Q16 22 24.5 20" fill="none" stroke="#4f304c" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <path d="M9.5 24.5 Q16 26 22.5 24.5" fill="none" stroke="#4f304c" strokeWidth="1.1" strokeLinecap="round" opacity="0.6" />
        {/* Creamy lavender cut flesh slice */}
        <ellipse cx="12.5" cy="19" rx="4.2" ry="5.2" fill="#e9d5ff" stroke="#6b21a8" strokeWidth="1.2" />
        {/* Taro purple speckles inside flesh */}
        <circle cx="11.5" cy="17.2" r="0.7" fill="#7e22ce" opacity="0.75" />
        <circle cx="13.5" cy="19.2" r="0.75" fill="#7e22ce" opacity="0.75" />
        <circle cx="12" cy="21.5" r="0.65" fill="#7e22ce" opacity="0.65" />
      </svg>
    );
  }
  if (id === 'poison_potato') {
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        aria-hidden="true"
      >
        {/* Toxic curved sprout */}
        <path d="M16 9 Q15 4 19 3.5" fill="none" stroke="#84cc16" strokeWidth="2" strokeLinecap="round" />
        <circle cx="19.5" cy="3.5" r="1.5" fill="#a3e635" stroke="#3f6212" strokeWidth="0.9" />
        {/* Lumpy greenish-olive potato body */}
        <path
          d="M11 10 C17 7.5, 25 10.5, 25.5 18 C26 24.5, 21 28.5, 14.5 28 C8.5 27.5, 5.5 23, 6.5 16.5 C7 13, 8.5 11, 11 10 Z"
          fill="#a3b14d"
          stroke="#365314"
          strokeWidth="1.8"
        />
        {/* Soft highlight */}
        <ellipse cx="12.5" cy="14" rx="3.2" ry="1.8" transform="rotate(-20 12.5 14)" fill="#d9f99d" opacity="0.55" />
        {/* Dark toxic blotches / eyes */}
        <circle cx="18.5" cy="16" r="2.2" fill="#581c87" opacity="0.82" />
        <circle cx="12" cy="22.5" r="2.4" fill="#3f6212" opacity="0.85" />
        <circle cx="20.5" cy="23.5" r="1.5" fill="#6b21a8" opacity="0.78" />
        <circle cx="14.8" cy="18.5" r="1.1" fill="#4d7c0f" opacity="0.9" />
      </svg>
    );
  }
  if (id === 'mushroom') {
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        aria-hidden="true"
      >
        {/* Root base clump */}
        <path
          d="M10.5 24 C10.5 27.8, 12.2 29, 16 29 C19.8 29, 21.5 27.8, 21.5 24 C21.5 22.8, 19.5 22, 16 22 C12.5 22, 10.5 22.8, 10.5 24 Z"
          fill="#e7d3b7"
          stroke="#785a3a"
          strokeWidth="1.5"
        />
        {/* Subtle shading at bottom of clump */}
        <path d="M12.5 26.8 Q16 27.9 19.5 26.8" fill="none" stroke="#9c7a54" strokeWidth="1" strokeLinecap="round" opacity="0.65" />
        {/* Slender fanning white enoki stems */}
        <path d="M13 24 C11.8 18.5, 9.8 14, 7.6 10.2" fill="none" stroke="#785a3a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M13 24 C11.8 18.5, 9.8 14, 7.6 10.2" fill="none" stroke="#fffdf7" strokeWidth="2" strokeLinecap="round" />

        <path d="M14.4 24 C13.5 17.5, 12.3 12.5, 11.4 7.8" fill="none" stroke="#785a3a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M14.4 24 C13.5 17.5, 12.3 12.5, 11.4 7.8" fill="none" stroke="#fefce8" strokeWidth="2" strokeLinecap="round" />

        <path d="M16 24 C16 17.5, 15.8 11.5, 16 6.2" fill="none" stroke="#785a3a" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M16 24 C16 17.5, 15.8 11.5, 16 6.2" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" />

        <path d="M17.6 24 C18.5 17.5, 19.7 12.5, 20.6 7.8" fill="none" stroke="#785a3a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M17.6 24 C18.5 17.5, 19.7 12.5, 20.6 7.8" fill="none" stroke="#fefce8" strokeWidth="2" strokeLinecap="round" />

        <path d="M19 24 C20.2 18.5, 22.2 14, 24.4 10.2" fill="none" stroke="#785a3a" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M19 24 C20.2 18.5, 22.2 14, 24.4 10.2" fill="none" stroke="#fffdf7" strokeWidth="2" strokeLinecap="round" />

        {/* Small front shorter stem */}
        <path d="M15.2 24.2 C14.6 19.8, 14 16.5, 13.7 13.5" fill="none" stroke="#785a3a" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M15.2 24.2 C14.6 19.8, 14 16.5, 13.7 13.5" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />

        <path d="M17 24.2 C17.8 20.2, 18.5 17, 18.8 14.2" fill="none" stroke="#785a3a" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M17 24.2 C17.8 20.2, 18.5 17, 18.8 14.2" fill="none" stroke="#fefce8" strokeWidth="1.8" strokeLinecap="round" />

        {/* Tiny cute round creamy-tan enoki caps */}
        <ellipse cx="7.4" cy="9.6" rx="2.5" ry="2" fill="#f5e6c8" stroke="#785a3a" strokeWidth="1.2" />
        <ellipse cx="11.3" cy="7.2" rx="2.6" ry="2.1" fill="#faefd9" stroke="#785a3a" strokeWidth="1.2" />
        <ellipse cx="16" cy="5.5" rx="2.9" ry="2.3" fill="#fffaf0" stroke="#785a3a" strokeWidth="1.3" />
        <ellipse cx="20.7" cy="7.2" rx="2.6" ry="2.1" fill="#faefd9" stroke="#785a3a" strokeWidth="1.2" />
        <ellipse cx="24.6" cy="9.6" rx="2.5" ry="2" fill="#f5e6c8" stroke="#785a3a" strokeWidth="1.2" />
        <ellipse cx="13.7" cy="12.9" rx="2.2" ry="1.8" fill="#fffaf0" stroke="#785a3a" strokeWidth="1.1" />
        <ellipse cx="18.9" cy="13.6" rx="2.2" ry="1.8" fill="#f5e6c8" stroke="#785a3a" strokeWidth="1.1" />
      </svg>
    );
  }
  if (id === 'chicken_cube') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Isometric golden bouillon cube */}
        <polygon points="16,5 27,11 16,17 5,11" fill="#fde047" stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="5,11 16,17 16,27 5,21" fill="#f59e0b" stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="27,11 16,17 16,27 27,21" fill="#d97706" stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
        <ellipse cx="16" cy="10.8" rx="4.5" ry="1.9" fill="#fef9c3" opacity="0.7" />
        <circle cx="10.5" cy="18.5" r="1" fill="#fef08a" opacity="0.75" />
        <circle cx="21.5" cy="19.5" r="1" fill="#78350f" opacity="0.45" />
      </svg>
    );
  }
  if (id === 'baby_bok_choy') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Creamy jade leaves */}
        <ellipse cx="11" cy="10.5" rx="5.5" ry="7.2" transform="rotate(-22 11 10.5)" fill="#4ade80" stroke="#166534" strokeWidth="1.5" />
        <ellipse cx="21" cy="10.5" rx="5.5" ry="7.2" transform="rotate(22 21 10.5)" fill="#22c55e" stroke="#166534" strokeWidth="1.5" />
        <ellipse cx="16" cy="9.2" rx="5.2" ry="6.8" fill="#86efac" stroke="#166534" strokeWidth="1.4" />
        {/* Crisp creamy-white bulb stems */}
        <path d="M9.5 16 C8.5 23, 11 28, 16 28 C21 28, 23.5 23, 22.5 16 C20 14.8, 12 14.8, 9.5 16 Z" fill="#fefce8" stroke="#65a30d" strokeWidth="1.5" />
        <path d="M13 16.2 C12.5 21, 13.5 24.5, 16 26.5" fill="none" stroke="#d9f99d" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M19 16.2 C19.5 21, 18.5 24.5, 16 26.5" fill="none" stroke="#d9f99d" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'fresh_beef') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Ruby-red Taiwanese fresh beef slice with silky marbling */}
        <path d="M5.5 17 C5 10.5, 11.5 6.5, 19.5 8 C26 9.2, 28 14.5, 25.5 20.5 C23 26.2, 14 26.5, 9 23.5 C6.5 22, 5.8 19.8, 5.5 17 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.6" />
        <path d="M8.5 16.5 C8.5 12, 13 9.5, 18.8 10.8 C23.2 11.8, 24.5 15.2, 22.8 19.2 C21 23, 14.5 23.2, 10.8 21.2 Z" fill="#ef4444" />
        {/* Delicate pink-white marbling ribbons */}
        <path d="M10 15.2 Q15 13 21.5 14.5" fill="none" stroke="#fecdd3" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M11 19 Q16.5 16.5 21 19.2" fill="none" stroke="#ffe4e6" strokeWidth="1.3" strokeLinecap="round" />
        <ellipse cx="14.5" cy="12.2" rx="2.6" ry="1.1" transform="rotate(-12 14.5 12.2)" fill="#fff1f2" opacity="0.7" />
      </svg>
    );
  }
  if (id === 'cat_food') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* Soft drop bottom rim */}
        <ellipse cx="16" cy="24.5" rx="11.5" ry="4.2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
        {/* Warm coral-orange tin body */}
        <path
          d="M4.5 11.2 L4.5 24.5 C4.5 26.8 9.6 28.7 16 28.7 C22.4 28.7 27.5 26.8 27.5 24.5 L27.5 11.2 Z"
          fill="#fb923c"
          stroke="#7c2d12"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Subtle shading stripe on right side */}
        <path
          d="M22.2 12.2 L22.2 27.5 C25.2 26.8 27 25.7 27 24.4 L27 11.4 Z"
          fill="#ea580c"
          opacity="0.65"
        />
        {/* Cream wrap label band */}
        <path
          d="M5.2 15.2 C5.2 17.2 10 18.7 16 18.7 C22 18.7 26.8 17.2 26.8 15.2 L26.8 21.8 C26.8 23.8 22 25.3 16 25.3 C10 25.3 5.2 23.8 5.2 21.8 Z"
          fill="#fff7ed"
          stroke="#9a3412"
          strokeWidth="0.9"
        />
        {/* Cute sky-blue fish emblem on label */}
        <ellipse cx="14.2" cy="21.5" rx="4.4" ry="2.2" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.9" />
        <polygon points="18.2,21.5 21.8,19.4 21.8,23.6" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.85" strokeLinejoin="round" />
        <circle cx="12.2" cy="21.1" r="0.65" fill="#fff" />
        {/* Tiny cat ear silhouette accent on left */}
        <circle cx="8.6" cy="20.4" r="1.4" fill="#fb923c" opacity="0.85" />
        {/* Metallic silver top rim */}
        <ellipse cx="16" cy="11.2" rx="11.5" ry="4.4" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
        {/* Inner top lid recess */}
        <ellipse cx="16" cy="11.1" rx="9.1" ry="3.1" fill="#f1f5f9" stroke="#64748b" strokeWidth="1" />
        {/* Lid score arc & sheen */}
        <path d="M9.5 11.4 Q16 13.6 22.5 11.4" fill="none" stroke="#94a3b8" strokeWidth="0.9" strokeLinecap="round" />
        {/* Pull-tab ring on top */}
        <ellipse cx="17.8" cy="10.4" rx="3.4" ry="1.5" fill="none" stroke="#475569" strokeWidth="1.35" />
        <circle cx="13.8" cy="10.6" r="1.15" fill="#94a3b8" stroke="#334155" strokeWidth="0.9" />
        {/* Left vertical glossy highlight on can */}
        <path d="M7.6 15.6 L7.6 23.2" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      </svg>
    );
  }
  const extraSvg = renderExtraIngredientSvg(id, className);
  if (extraSvg) return extraSvg;
  return <>{emoji}</>;
};
