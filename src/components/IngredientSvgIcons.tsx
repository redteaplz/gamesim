import React from 'react';

/**
 * Hand-crafted cohesive vector SVG icons for all remaining hotpot & pet ingredients,
 * eliminating cross-platform emoji inconsistency across iOS, Android, and desktop.
 */
export function renderExtraIngredientSvg(
  id: string,
  className: string
): React.ReactElement | null {
  switch (id) {
    case 'ise_lobster':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M9 12 C5 8, 5 4, 9 4 C11 6, 12 8, 12 10 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M23 12 C27 8, 27 4, 23 4 C21 6, 20 8, 20 10 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M13 8 Q9 2 4 3" fill="none" stroke="#991b1b" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M19 8 Q23 2 28 3" fill="none" stroke="#991b1b" strokeWidth="1.1" strokeLinecap="round" />
          <ellipse cx="16" cy="14" rx="6.2" ry="6.6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.4" />
          <path d="M11 19.5 L21 19.5 L19.5 23 L12.5 23 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.3" />
          <path d="M12.5 23 L19.5 23 L18 26 L14 26 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
          <path d="M14 26 L10.5 29 L16 27.6 L21.5 29 L18 26 Z" fill="#f97316" stroke="#7f1d1d" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="13.8" cy="10.2" r="1.2" fill="#0f172a" />
          <circle cx="18.2" cy="10.2" r="1.2" fill="#0f172a" />
          <ellipse cx="14" cy="14" rx="1.6" ry="3.2" fill="#fca5a5" opacity="0.55" />
        </svg>
      );
    case 'sake':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M13 5 L19 5 L19.5 9.5 C23.5 11.5 24.5 17 23.5 23 C22.8 27 20 28.5 16 28.5 C12 28.5 9.2 27 8.5 23 C7.5 17 8.5 11.5 12.5 9.5 Z" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="12.2" y="3.5" width="7.6" height="3" rx="1.2" fill="#fde68a" stroke="#92400e" strokeWidth="1.2" />
          <rect x="10.2" y="15" width="11.6" height="9" rx="1.2" fill="#dbeafe" stroke="#1d4ed8" strokeWidth="1.1" />
          <path d="M13 18.5 L19 18.5 M16 17 L16 22" stroke="#1e3a8a" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M11 12.5 C10 15, 10 19, 10.6 23" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
        </svg>
      );
    case 'wagyu':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="wagyuPlate" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="wagyuMeat" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="45%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#9f1239" />
            </linearGradient>
          </defs>
          {/* Dark slate luxury platter with gold rim */}
          <ellipse cx="16" cy="20.5" rx="13.5" ry="7.8" fill="url(#wagyuPlate)" stroke="#facc15" strokeWidth="1.2" />
          <ellipse cx="16" cy="20.2" rx="11.5" ry="6.1" fill="none" stroke="#fef08a" strokeWidth="0.45" opacity="0.55" />
          {/* 3D steak side thickness */}
          <path d="M6.2 15.8 C6 18.8, 7.6 22.8, 13 23.6 C19.5 24.6, 25.4 22.4, 25.8 18.6 L25.8 16.2 C24.8 19.6, 19.2 21.6, 13 20.6 C8.2 19.8, 6.4 17.5, 6.2 15.8 Z" fill="#6b0f2b" stroke="#3b0716" strokeWidth="1.0" strokeLinejoin="round" />
          {/* A5 Wagyu top cut silhouette */}
          <path d="M6.2 15.8 C6.4 10.6, 12.2 8.2, 18.8 9.2 C23.8 10, 26.2 12.8, 25.8 16.2 C25.2 19.8, 19.5 21.8, 13.2 20.8 C8.5 20, 6 18.2, 6.2 15.8 Z" fill="url(#wagyuMeat)" stroke="#4c0519" strokeWidth="1.25" strokeLinejoin="round" />
          {/* Outer delicate fat cap sheen */}
          <path d="M7.6 14.5 C8.5 11.2, 13 9.7, 18.5 10.5 C22.5 11.1, 24.3 13, 24.2 15.2" fill="none" stroke="#fff1f2" strokeWidth="1.45" strokeLinecap="round" opacity="0.88" />
          {/* Intricate A5 snowflake marbling (霜降油花) */}
          <path d="M9 13.8 Q12.8 11.6 16.6 13.1 T23 12.9" fill="none" stroke="#fff1f2" strokeWidth="1.05" strokeLinecap="round" opacity="0.92" />
          <path d="M8.5 16.4 Q12.4 14.4 16.2 15.8 T23.8 15.2" fill="none" stroke="#ffe4e6" strokeWidth="1.0" strokeLinecap="round" opacity="0.92" />
          <path d="M10.2 18.6 Q14.2 16.8 18.5 18.1 T22.6 17.5" fill="none" stroke="#fecdd3" strokeWidth="0.95" strokeLinecap="round" opacity="0.9" />
          <path d="M11.6 11.2 L12.8 14.8 L11.4 18.2 M16.4 10.6 L17.3 14.6 L16.2 19.1 M20.6 11.8 L19.8 15.4 L20.9 18.3" fill="none" stroke="#fff1f2" strokeWidth="0.72" strokeLinecap="round" opacity="0.85" />
          <path d="M14.2 12.5 L15.4 14.2 M18.6 13.5 L19.6 15.6 M13.8 16.6 L15.1 18.4" fill="none" stroke="#ffffff" strokeWidth="0.6" strokeLinecap="round" opacity="0.85" />
          {/* Edible gold leaf accent on top */}
          <path d="M14.4 13.1 L16.4 12.4 L17.2 14.0 L15.0 14.8 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="0.5" opacity="0.95" />
          {/* Tiny wasabi garnish */}
          <circle cx="24.8" cy="21.2" r="2.0" fill="#84cc16" stroke="#3f6212" strokeWidth="0.65" />
          <circle cx="24.3" cy="20.6" r="0.6" fill="#d9f99d" />
          {/* Luxury gold sparkles */}
          <path d="M5.2 5.2 L6.1 7.4 L8.3 8.3 L6.1 9.2 L5.2 11.4 L4.3 9.2 L2.1 8.3 L4.3 7.4 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.65" />
          <path d="M26.8 4.4 L27.4 5.9 L29 6.5 L27.4 7.1 L26.8 8.6 L26.2 7.1 L24.6 6.5 L26.2 5.9 Z" fill="#ffffff" stroke="#d97706" strokeWidth="0.55" />
        </svg>
      );
    case 'gold_cabbage':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <ellipse cx="16" cy="17" rx="11.2" ry="10.2" fill="#facc15" stroke="#854d0e" strokeWidth="1.6" />
          <path d="M7.5 14 C10 8, 16 7.5, 16 14 C16 7.5, 22 8, 24.5 14" fill="#fef08a" stroke="#a16207" strokeWidth="1.2" />
          <path d="M10.5 24 C10 18, 13 13.5, 16 12 C19 13.5, 22 18, 21.5 24" fill="#fde047" stroke="#a16207" strokeWidth="1.2" />
          <path d="M16 12 L16 25.5" stroke="#fef9c3" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M7 6 L8.2 8.2 L10.5 9 L8.2 9.8 L7 12 L5.8 9.8 L3.5 9 L5.8 8.2 Z" fill="#fef08a" stroke="#a16207" strokeWidth="0.8" />
          <path d="M25.5 4.5 L26.3 6.2 L28 6.8 L26.3 7.5 L25.5 9.2 L24.7 7.5 L23 6.8 L24.7 6.2 Z" fill="#ffffff" stroke="#ca8a04" strokeWidth="0.7" />
        </svg>
      );
    case 'matsutake':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M12 15 L20 15 L21.2 26 C21.4 28, 19 29.2, 16 29.2 C13 29.2, 10.6 28, 10.8 26 Z" fill="#fef3c7" stroke="#78350f" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M6.5 14.8 C7 7, 11.2 4.5, 16 4.5 C20.8 4.5, 25 7, 25.5 14.8 C22.5 16.5, 9.5 16.5, 6.5 14.8 Z" fill="#92400e" stroke="#451a03" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M9.5 10.5 Q16 7 22.5 10.5" fill="none" stroke="#d97706" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
          <path d="M13 18.5 L19 18.5" stroke="#d6b992" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M12.5 22 L19.5 22" stroke="#d6b992" strokeWidth="1.2" strokeLinecap="round" />
          <ellipse cx="12.5" cy="9" rx="2.5" ry="1.2" transform="rotate(-18 12.5 9)" fill="#fde68a" opacity="0.45" />
        </svg>
      );
    case 'dragon_bone_broth':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M11 8 Q10 4 12.5 3.5" fill="none" stroke="#fef3c7" strokeWidth="1.4" strokeLinecap="round" opacity="0.9" />
          <path d="M16 7.5 Q15.5 3 17.5 2.5" fill="none" stroke="#fef3c7" strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
          <path d="M21 8 Q20 4 22.2 3.5" fill="none" stroke="#fef3c7" strokeWidth="1.4" strokeLinecap="round" opacity="0.9" />
          <path d="M4.5 14 L27.5 14 C27 23.5, 22.5 28, 16 28 C9.5 28, 5 23.5, 4.5 14 Z" fill="#b45309" stroke="#451a03" strokeWidth="1.5" strokeLinejoin="round" />
          <ellipse cx="16" cy="14" rx="11.5" ry="4.4" fill="#fef3c7" stroke="#78350f" strokeWidth="1.4" />
          <ellipse cx="16" cy="14" rx="9" ry="2.8" fill="#fffbeb" />
          <circle cx="13" cy="13.8" r="1.3" fill="#facc15" opacity="0.8" />
          <circle cx="19.5" cy="14.5" r="1.1" fill="#f59e0b" opacity="0.75" />
          <path d="M8.5 19.5 Q16 22.5 23.5 19.5" fill="none" stroke="#fde68a" strokeWidth="1.2" opacity="0.75" />
        </svg>
      );
    case 'magikarp':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M11 7 L15 2.5 L18 7.5 Z" fill="#fef08a" stroke="#92400e" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M22.5 16 L28.5 10.5 L27 16 L28.5 21.5 Z" fill="#fef08a" stroke="#92400e" strokeWidth="1.2" strokeLinejoin="round" />
          <ellipse cx="14.5" cy="16.5" rx="9.8" ry="8" fill="#f97316" stroke="#7c2d12" strokeWidth="1.5" />
          <path d="M11.5 22 L15 27.5 L18 22.5 Z" fill="#fef08a" stroke="#92400e" strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="9.2" cy="14.2" r="2.7" fill="#ffffff" stroke="#7c2d12" strokeWidth="1.1" />
          <circle cx="9.2" cy="14.2" r="1.1" fill="#0f172a" />
          <path d="M6.5 18.8 Q9 22 12 19.8" fill="none" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M14.5 11.5 Q16.8 16.5 14.5 21.5" fill="none" stroke="#fed7aa" strokeWidth="1.4" opacity="0.7" />
          <path d="M18 12.2 Q20 16.5 18 20.8" fill="none" stroke="#fed7aa" strokeWidth="1.3" opacity="0.65" />
        </svg>
      );
    case 'king_crab':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M9 19 L4 24 L6 28" fill="none" stroke="#b91c1c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11 21 L7.5 27.5" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
          <path d="M23 19 L28 24 L26 28" fill="none" stroke="#b91c1c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 21 L24.5 27.5" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
          <path d="M9.5 13 C5 10, 4.5 5.5, 9 5.5 C11 7.5, 11.5 9.5, 12 11.5 Z" fill="#f97316" stroke="#7f1d1d" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M22.5 13 C27 10, 27.5 5.5, 23 5.5 C21 7.5, 20.5 9.5, 20 11.5 Z" fill="#f97316" stroke="#7f1d1d" strokeWidth="1.3" strokeLinejoin="round" />
          <ellipse cx="16" cy="17.5" rx="9" ry="6.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
          <path d="M12.5 10.5 L14 13 L16 9.5 L18 13 L19.5 10.5" fill="#facc15" stroke="#854d0e" strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="13" cy="16.2" r="1.3" fill="#0f172a" />
          <circle cx="19" cy="16.2" r="1.3" fill="#0f172a" />
        </svg>
      );
    case 'dog_food':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <g transform="rotate(-32 16 16)">
            <rect x="7" y="12.5" width="18" height="7" rx="2.5" fill="#fef3c7" stroke="#78350f" strokeWidth="1.5" />
            <circle cx="7" cy="12" r="3.8" fill="#fef9c3" stroke="#78350f" strokeWidth="1.5" />
            <circle cx="7" cy="19.5" r="3.8" fill="#fef3c7" stroke="#78350f" strokeWidth="1.5" />
            <circle cx="25" cy="12" r="3.8" fill="#fef9c3" stroke="#78350f" strokeWidth="1.5" />
            <circle cx="25" cy="19.5" r="3.8" fill="#fef3c7" stroke="#78350f" strokeWidth="1.5" />
            <rect x="6.5" y="13.2" width="19" height="5.6" fill="#fef9c3" />
            <path d="M10.5 14.5 L21 14.5" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
          </g>
        </svg>
      );
    case 'pufferfish':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <polygon
              key={deg}
              points="16,2.5 18.2,7.2 13.8,7.2"
              transform={`rotate(${deg} 16 16.5)`}
              fill="#d97706"
              stroke="#78350f"
              strokeWidth="0.9"
            />
          ))}
          <circle cx="16" cy="16.5" r="9.6" fill="#fde68a" stroke="#78350f" strokeWidth="1.5" />
          <path d="M7.5 18.5 Q16 25.5 24.5 18.5 C24 23 20.5 26 16 26 C11.5 26 8 23 7.5 18.5 Z" fill="#fef9c3" />
          <circle cx="12.2" cy="15.2" r="1.8" fill="#0f172a" />
          <circle cx="19.8" cy="15.2" r="1.8" fill="#0f172a" />
          <circle cx="11.6" cy="14.6" r="0.65" fill="#ffffff" />
          <circle cx="19.2" cy="14.6" r="0.65" fill="#ffffff" />
          <circle cx="16" cy="19.2" r="1.8" fill="#fb7185" stroke="#9f123c" strokeWidth="0.9" />
          <circle cx="10.5" cy="11.5" r="1.2" fill="#b45309" opacity="0.55" />
          <circle cx="21" cy="12" r="1" fill="#b45309" opacity="0.5" />
        </svg>
      );
    case 'cabbage':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <ellipse cx="16" cy="16.8" rx="11.2" ry="10.2" fill="#4ade80" stroke="#166534" strokeWidth="1.6" />
          <path d="M8 14.5 C10.5 8.5, 16 8, 16 14.5 C16 8, 21.5 8.5, 24 14.5" fill="#86efac" stroke="#15803d" strokeWidth="1.2" />
          <path d="M10.5 24.2 C10.5 18.2, 13.2 13.8, 16 12.2 C18.8 13.8, 21.5 18.2, 21.5 24.2" fill="#bbf7d0" stroke="#15803d" strokeWidth="1.2" />
          <path d="M16 12.2 L16 25.5" stroke="#f0fdf4" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'corn':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <g transform="rotate(24 16 16)">
            <ellipse cx="16" cy="13.5" rx="6.2" ry="10.2" fill="#facc15" stroke="#854d0e" strokeWidth="1.5" />
            <path d="M12 9 L20 9 M10.5 13 L21.5 13 M10.8 17 L21.2 17 M12.2 21 L19.8 21" stroke="#ca8a04" strokeWidth="1.1" />
            <path d="M16 4.2 L16 22.8" stroke="#ca8a04" strokeWidth="1.1" />
            <path d="M10 18 C7.5 24, 11 28.5, 16 28.5 C13 24, 12.5 20.5, 12.5 16 Z" fill="#22c55e" stroke="#166534" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M22 18 C24.5 24, 21 28.5, 16 28.5 C19 24, 19.5 20.5, 19.5 16 Z" fill="#16a34a" stroke="#166534" strokeWidth="1.3" strokeLinejoin="round" />
          </g>
        </svg>
      );
    case 'carrot':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <g transform="rotate(36 16 16)">
            <path d="M16 9 C13.5 5, 10.5 4.5, 11.5 7.5 C12.5 8.5, 14.5 9, 16 9 Z" fill="#22c55e" stroke="#166534" strokeWidth="1.2" />
            <path d="M16 9 C16 3.5, 17 2.5, 18.2 4 C18.5 5.8, 17.5 8, 16 9 Z" fill="#4ade80" stroke="#166534" strokeWidth="1.1" />
            <path d="M16 9 C19 5, 22 5.5, 20.5 8.5 C19 9.5, 17 9, 16 9 Z" fill="#16a34a" stroke="#166534" strokeWidth="1.2" />
            <path d="M10.5 12 C10.5 8.8, 21.5 8.8, 21.5 12 L17.6 27.2 C17 29.2, 15 29.2, 14.4 27.2 Z" fill="#f97316" stroke="#9a3412" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M12.2 14.5 L16 14.5 M16.5 19 L19.2 19 M13.8 22.8 L16.2 22.8" stroke="#c2410c" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        </svg>
      );
    case 'hotpot_mix':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="6" y1="27" x2="26" y2="5" stroke="#78350f" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="11.5" cy="21" r="4.6" fill="#fef3c7" stroke="#92400e" strokeWidth="1.4" />
          <polygon points="11.5,10 21,10 21,18.5" fill="#d6b992" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="21" cy="10.2" r="4.4" fill="#fbcfe8" stroke="#be185d" strokeWidth="1.4" />
          <path d="M19.5 10.2 A1.5 1.5 0 1 1 22.5 10.2 A2.4 2.4 0 1 1 18.2 11.2" fill="none" stroke="#e11d48" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'pork':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M5.5 16.5 C5 10, 11.8 6.8, 19.5 8.5 C26.2 10, 27.8 15.8, 24.5 21.5 C21.2 26.8, 11.8 27, 7.8 23.2 C6 21.5, 5.6 19, 5.5 16.5 Z" fill="#fb7185" stroke="#9f123c" strokeWidth="1.5" />
          <path d="M8.5 15.5 C12 11.2, 19 10.8, 23 14" fill="none" stroke="#fff1f2" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M8.5 20.5 C12.5 17, 19 16.5, 22.8 19.8" fill="none" stroke="#ffe4e6" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'sea_bream':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M22.5 16 L29 10.5 L27.2 16 L29 21.5 Z" fill="#fda4af" stroke="#9f123c" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M11.5 9.5 L15.5 5.8 L19.5 10 Z" fill="#fda4af" stroke="#9f123c" strokeWidth="1.2" strokeLinejoin="round" />
          <ellipse cx="14" cy="16" rx="10.2" ry="6.8" fill="#fb7185" stroke="#9f123c" strokeWidth="1.5" />
          <ellipse cx="13.5" cy="18.2" rx="7.5" ry="3.2" fill="#ffe4e6" opacity="0.82" />
          <circle cx="8.5" cy="14.5" r="1.5" fill="#0f172a" />
          <circle cx="8" cy="14" r="0.55" fill="#ffffff" />
          <path d="M12.5 12 Q14.5 16 12.5 20" fill="none" stroke="#be123c" strokeWidth="1.1" opacity="0.55" />
        </svg>
      );
    case 'shrimp':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M24 22 C28 19, 27 11, 20 8.5 C12.5 5.8, 6.5 10.5, 7.5 16.5 C8.2 20.5, 11.5 22.8, 15.5 22.2 C13 18.8, 13.8 14, 18.2 14 C21.5 14, 22.2 18.2, 20.2 21.2 Z" fill="#fb923c" stroke="#9a3412" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M20.2 21.2 L25 25 L20.5 26.8 L16.8 22.6 Z" fill="#f97316" stroke="#9a3412" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M9.5 12.5 Q5 8 4 12" fill="none" stroke="#9a3412" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="11.2" cy="11.2" r="1.2" fill="#0f172a" />
          <path d="M15.5 8 L15.5 13.8 M20.5 9.5 L19.2 14.2 M24.8 14 L21.2 16" stroke="#c2410c" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'clam':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M6 19 C5.5 10.5, 10.5 6.5, 16 6.5 C21.5 6.5, 26.5 10.5, 26 19 C25.5 23.5, 21.5 26, 16 26 C10.5 26, 6.5 23.5, 6 19 Z" fill="#e7e5e4" stroke="#44403c" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M16 24.5 L16 7.5 M16 24.5 L11.5 9 M16 24.5 L20.5 9 M16 24.5 L8 13 M16 24.5 L24 13" stroke="#78716c" strokeWidth="1.1" strokeLinecap="round" opacity="0.65" />
          <ellipse cx="16" cy="24.2" rx="4.2" ry="2.2" fill="#d6d3d1" stroke="#44403c" strokeWidth="1.2" />
        </svg>
      );
    case 'squid':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M16 4 L23 11 L16 14 L9 11 Z" fill="#fecdd3" stroke="#9f123c" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M11 10 C10.5 16.5, 11.5 19.5, 16 19.5 C20.5 19.5, 21.5 16.5, 21 10 C19 8.5, 13 8.5, 11 10 Z" fill="#fff1f2" stroke="#9f123c" strokeWidth="1.4" />
          <circle cx="13.8" cy="15.8" r="1.15" fill="#0f172a" />
          <circle cx="18.2" cy="15.8" r="1.15" fill="#0f172a" />
          <path d="M12.5 19.2 L10.2 27.5 M14.8 19.5 L14 28.5 M17.2 19.5 L18 28.5 M19.5 19.2 L21.8 27.5" stroke="#fb7185" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}
