import React from 'react';
import { getAnimeOutfitById } from './animeOutfits';

/**
 * Shared tunic silhouette hugging Crewmate torso:
 * roundRect(-14.5, -37.5, 29, 32, 13.5), lower body from y=-21.0 down to y=-5.5.
 */
const TUNIC_D =
  'M-14.6,-20.8 L14.6,-20.8 L14.6,-19 C14.6,-10.2 8.2,-5.5 0,-5.5 C-8.2,-5.5 -14.6,-10.2 -14.6,-19 Z';

/**
 * Back layer rendered behind the crewmate torso & backpack.
 * Unified coordinate system: viewBox="-26 -46 52 54".
 */
const renderOutfitBackSvg = (outfitId: string): React.ReactNode => {
  switch (outfitId) {
    case 'ani_frieren_mage':
      return (
        <g>
          {/* Frieren's iconic crimson-orb golden crescent staff slung diagonally behind */}
          <line x1="-18.5" y1="-41.5" x2="14.5" y2="-1.5" stroke="#92400e" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="-18.5" y1="-41.5" x2="14.5" y2="-1.5" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
          {/* Golden crescent staff head */}
          <path
            d="M-21.5,-38 A5.2,5.2 0 1,1 -14.2,-42.5"
            fill="none"
            stroke="#d97706"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M-21.5,-38 A5.2,5.2 0 1,1 -14.2,-42.5"
            fill="none"
            stroke="#fde047"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="-18.4" cy="-40.8" r="2.7" fill="#dc2626" stroke="#fbbf24" strokeWidth="0.9" />
          <circle cx="-19.2" cy="-41.6" r="0.8" fill="#fecaca" />

          {/* Long silver-white twin-tails tied with black ribbons */}
          <path
            d="M-12,-33 Q-22,-28 -22,-14 Q-20,-9 -17,-10 Q-17,-22 -11,-28 Z"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M12,-33 Q22,-28 22,-14 Q20,-9 17,-10 Q17,-22 11,-28 Z"
            fill="#e2e8f0"
            stroke="#64748b"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Black hair tie ribbons */}
          <path d="M-14.5,-29 L-18.8,-26.5 L-17.5,-31.5 Z" fill="#18181b" />
          <path d="M14.5,-29 L18.8,-26.5 L17.5,-31.5 Z" fill="#18181b" />

          {/* Pointed elf ears peeking out sideways */}
          <polygon points="-13.5,-27 -21.5,-29.2 -13.8,-23.6" fill="#fde2c4" stroke="#78350f" strokeWidth="1" strokeLinejoin="round" />
          <polygon points="13.5,-27 21.5,-29.2 13.8,-23.6" fill="#fde2c4" stroke="#78350f" strokeWidth="1" strokeLinejoin="round" />

          {/* White mage skirt flare behind lower body */}
          <path
            d="M-14,-15 L-17.5,-5.5 Q0,-2.5 17.5,-5.5 L14,-15 Z"
            fill="#fafaf9"
            stroke="#1c1917"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M-16.8,-6.8 Q0,-3.8 16.8,-6.8" fill="none" stroke="#eab308" strokeWidth="1.8" />
        </g>
      );

    case 'ani_jujutsu_sorcerer':
      return (
        <g>
          {/* Itadori's spiky coral-pink hair outer silhouette behind head */}
          <path
            d="M-14.8,-29 L-18.2,-35.5 L-12.5,-36.5 L-13.5,-43.2 L-6.2,-38.8 L-2,-44.8 L2.5,-39 L8.2,-44 L9.5,-38 L15.8,-40 L13.8,-33.8 L17.5,-30.5 L12.5,-28 Z"
            fill="#f4978e"
            stroke="#7f1d1d"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          {/* Dark brown undercut peeking at lower hair back */}
          <path
            d="M-14.5,-28 Q-16.5,-25 -14.2,-22 L14.2,-22 Q16.5,-25 14.5,-28 Z"
            fill="#3b2322"
          />
          {/* Puffy crimson hoodie folded behind neck & upper shoulders */}
          <path
            d="M-14.5,-22 Q-18.5,-20 -17.8,-14 Q-12,-14 -8,-17 L8,-17 Q12,-14 17.8,-14 Q18.5,-20 14.5,-22 Z"
            fill="#b91c1c"
            stroke="#450a0a"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M-14.2,-17.5 Q-10,-15 -6,-17" fill="none" stroke="#fca5a5" strokeWidth="0.9" opacity="0.5" />
        </g>
      );

    case 'ani_eva_plugsuit':
      return (
        <g>
          {/* EVA-01 tall iconic purple shoulder pylons with neon-lime & white 01 markings */}
          <path
            d="M-12.5,-17 L-20.5,-19.5 L-22.5,-39.5 L-16.2,-40.5 L-13.2,-23 Z"
            fill="#5f3587"
            stroke="#1e1b4b"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <rect x="-20.4" y="-37.5" width="3.2" height="15" rx="0.6" transform="rotate(-5 -18.8 -30)" fill="#18181b" />
          <rect x="-19.8" y="-36.2" width="1.4" height="11.5" rx="0.4" transform="rotate(-5 -19.1 -30)" fill="#a3e635" />
          <line x1="-21.4" y1="-26.5" x2="-15.4" y2="-26" stroke="#f97316" strokeWidth="1.8" />

          <path
            d="M12.5,-17 L20.5,-19.5 L22.5,-39.5 L16.2,-40.5 L13.2,-23 Z"
            fill="#5f3587"
            stroke="#1e1b4b"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <rect x="17.2" y="-37.5" width="3.2" height="15" rx="0.6" transform="rotate(5 18.8 -30)" fill="#18181b" />
          <rect x="18.4" y="-36.2" width="1.4" height="11.5" rx="0.4" transform="rotate(5 19.1 -30)" fill="#a3e635" />
          <line x1="21.4" y1="-26.5" x2="15.4" y2="-26" stroke="#f97316" strokeWidth="1.8" />
          {/* Iconic "EVA 01" shoulder text dot lines */}
          <line x1="-19.4" y1="-22.2" x2="-16.4" y2="-22.2" stroke="#f8fafc" strokeWidth="1.1" strokeLinecap="round" />
          <line x1="16.4" y1="-22.2" x2="19.4" y2="-22.2" stroke="#f8fafc" strokeWidth="1.1" strokeLinecap="round" />

          {/* Central forehead crest horn peeking up behind head */}
          <polygon
            points="-2.8,-36 0,-45.2 2.8,-36"
            fill="#5f3587"
            stroke="#1e1b4b"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <polygon points="-1.1,-36.8 0,-42.5 1.1,-36.8" fill="#a3e635" />
        </g>
      );

    case 'ani_demon_check':
      return (
        <g>
          {/* Black Nichirin katana hilt & scabbard slung diagonally behind */}
          <line x1="-16.5" y1="-39.5" x2="14.5" y2="-2.5" stroke="#18181b" strokeWidth="3.6" strokeLinecap="round" />
          <line x1="-16.5" y1="-39.5" x2="-11.5" y2="-33.5" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
          {/* Circular black-gold wheel guard (tsuba) */}
          <ellipse cx="-11.2" cy="-33.2" rx="3.4" ry="1.6" transform="rotate(-40 -11.2 -33.2)" fill="#18181b" stroke="#fbbf24" strokeWidth="0.9" />

          {/* Tanjiro's dark burgundy spiky hair silhouette */}
          <path
            d="M-15,-29.5 L-18,-34.5 L-13.2,-35.5 L-14.5,-41.5 L-7.5,-38 L-3,-43.2 L2,-38.5 L7.5,-42.8 L9,-37.5 L15,-39 L13.5,-33.5 L17,-30.5 Z"
            fill="#5c1d24"
            stroke="#270a0d"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Wide boxy Ichimatsu kimono sleeves hanging off both sides */}
          <path
            d="M-13,-20.5 L-21.5,-17.5 L-21,-4.8 L-12,-6.8 Z"
            fill="#1ea87c"
            stroke="#09090b"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <rect x="-20.8" y="-17.1" width="4.4" height="4.8" fill="#121514" />
          <rect x="-16.4" y="-12.3" width="4.4" height="4.8" fill="#121514" />

          <path
            d="M13,-20.5 L21.5,-17.5 L21,-4.8 L12,-6.8 Z"
            fill="#121514"
            stroke="#09090b"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <rect x="16.4" y="-17.1" width="4.4" height="4.8" fill="#1ea87c" />
          <rect x="12.4" y="-12.3" width="4.4" height="4.8" fill="#1ea87c" />
        </g>
      );

    case 'ani_survey_cape':
      return (
        <g>
          {/* Twin silver ODM steel box blade sheaths peeking out behind hips */}
          <polygon points="-14,-16 -22.5,-11.5 -20.5,-3.2 -12,-7.5" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.15" strokeLinejoin="round" />
          <line x1="-20.8" y1="-9.5" x2="-13.6" y2="-13.2" stroke="#e2e8f0" strokeWidth="1.0" />
          <polygon points="14,-16 22.5,-11.5 20.5,-3.2 12,-7.5" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.15" strokeLinejoin="round" />
          <line x1="20.8" y1="-9.5" x2="13.6" y2="-13.2" stroke="#e2e8f0" strokeWidth="1.0" />

          {/* Authentic muted forest-green Scout Regiment hooded cape */}
          <path
            d="M-13.5,-22 Q-21.5,-15.5 -21,-0.8 Q-11,-3.2 -5,-4.8 L5,-4.8 Q11,-3.2 21,-0.8 Q21.5,-15.5 13.5,-22 Z"
            fill="#2f5d3a"
            stroke="#132a1a"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Natural fabric fold shadow lines */}
          <path d="M-16,-12 L-17.5,-2.5 M16,-12 L17.5,-2.5" stroke="#1d3b24" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M-19,-3.2 Q0,-0.4 19,-3.2" fill="none" stroke="#1e3f27" strokeWidth="1.1" />
        </g>
      );

    case 'ani_straw_captain':
      return (
        <g>
          {/* Straw hat rear wide brim shadow behind top of head */}
          <ellipse cx="0" cy="-34.2" rx="22.8" ry="4.6" fill="#ca8a04" stroke="#713f12" strokeWidth="1.3" />
          {/* Spiky jet-black hair peeking right beneath brim sides */}
          <path d="M-14.2,-33 L-16.8,-29.2 L-13.2,-29.5 L-15,-26 L-12,-27 Z" fill="#18181b" />
          <path d="M14.2,-33 L16.8,-29.2 L13.2,-29.5 L15,-26 L12,-27 Z" fill="#18181b" />
          {/* Open red sleeves / cuffs peeking at sides */}
          <path d="M-13.2,-20 L-19.5,-15 L-17.5,-8.5 L-12.5,-11 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M13.2,-20 L19.5,-15 L17.5,-8.5 L12.5,-11 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.1" strokeLinejoin="round" />
        </g>
      );

    case 'ani_turtle_martial':
      return (
        <g>
          {/* Goku's unmistakable spiky jet-black hair silhouette fanned behind upper head */}
          <path
            d="M-14.5,-28.5 L-23.5,-27 L-17,-32.5 L-24.2,-37.5 L-14.8,-37.2 L-16.5,-44.5 L-7.8,-39.5 L-2.5,-45.2 L2.5,-39.5 L9.5,-44.2 L8.8,-37.5 L20.5,-39.2 L14.5,-33.2 L23.5,-31 L14.5,-27.2 Z"
            fill="#111827"
            stroke="#020617"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          {/* Classic royal-blue wristbands peeking on sides */}
          <rect x="-18.2" y="-13.8" width="4.4" height="5.6" rx="1.8" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1" />
          <rect x="13.8" y="-13.8" width="4.4" height="5.6" rx="1.8" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1" />
        </g>
      );

    case 'ani_leaf_shinobi':
      return (
        <g>
          {/* Iconic Konoha red-and-cream ninja scroll strapped behind waist */}
          <rect
            x="-21.5"
            y="-14.5"
            width="16"
            height="5.2"
            rx="2.4"
            transform="rotate(-16 -13.5 -12)"
            fill="#f5f5f4"
            stroke="#44403c"
            strokeWidth="1.15"
          />
          <rect
            x="-20.2"
            y="-14.5"
            width="3.6"
            height="5.2"
            rx="1"
            transform="rotate(-16 -18.4 -12)"
            fill="#dc2626"
          />
          <rect
            x="-9.8"
            y="-14.5"
            width="3.4"
            height="5.2"
            rx="1"
            transform="rotate(-16 -8.1 -12)"
            fill="#dc2626"
          />
          {/* Gravity-defying silver-white Jonin hair spikes peeking behind headband */}
          <path
            d="M-12,-36 L-14.5,-42 L-7,-39.5 L-4,-45 L2.5,-39.8 L8.5,-45.2 L9.5,-39 L15.5,-41.5 L12.5,-35.5 Z"
            fill="#e2e8f0"
            stroke="#64748b"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Navy headband ribbon tails fluttering on left */}
          <path d="M-14.5,-33.5 L-22,-31 L-21,-28.2 L-13.5,-31.8 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="1" strokeLinejoin="round" />
          <path d="M-14.5,-32.5 L-20.5,-26.5 L-17.8,-25.4 L-13,-31 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="1" strokeLinejoin="round" />
        </g>
      );

    case 'ani_sao_swordsman':
      return (
        <g>
          {/* Wispy jet-black Kirito hair framing upper head */}
          <path
            d="M-15,-29 L-17,-35 L-12,-37.5 L-8,-42.2 L-1,-39 L4,-42.5 L9.5,-38 L15.5,-37 L14.2,-30.5 Z"
            fill="#14161d"
            stroke="#020617"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Crossed twin iconic Aincrad swords */}
          {/* Elucidator (pitch black blade with crisp silver rim & guard) */}
          <line x1="-19" y1="-39" x2="12.5" y2="-2.5" stroke="#09090b" strokeWidth="4.2" strokeLinecap="round" />
          <line x1="-19" y1="-39" x2="-13" y2="-32" stroke="#cbd5e1" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="-17.2" y1="-30.5" x2="-10.2" y2="-36.5" stroke="#94a3b8" strokeWidth="2.0" strokeLinecap="round" />
          <line x1="-11.8" y1="-31" x2="11.5" y2="-4" stroke="#64748b" strokeWidth="1.0" strokeLinecap="round" />

          {/* Dark Repulser (unmistakable aqua-turquoise crystal blade & teal guard) */}
          <line x1="19" y1="-39" x2="-12.5" y2="-2.5" stroke="#0f766e" strokeWidth="4.2" strokeLinecap="round" />
          <line x1="18.2" y1="-38" x2="-11.8" y2="-3.5" stroke="#5eead4" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="10.2" y1="-36.5" x2="17.2" y2="-30.5" stroke="#ccfbf1" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="19" y1="-39" x2="13.5" y2="-32.5" stroke="#f0fdfa" strokeWidth="2.3" strokeLinecap="round" />

          {/* Blackwyrm flaring long overcoat tails behind legs */}
          <path
            d="M-13.5,-13 L-19.2,-3.2 L-8.5,-5.5 L-4,-8 L4,-8 L8.5,-5.5 L19.2,-3.2 L13.5,-13 Z"
            fill="#14161d"
            stroke="#020617"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="-18" y1="-4.5" x2="-8.5" y2="-6.5" stroke="#475569" strokeWidth="1.0" />
          <line x1="18" y1="-4.5" x2="8.5" y2="-6.5" stroke="#475569" strokeWidth="1.0" />
        </g>
      );

    case 'ani_spy_assassin':
      return (
        <g>
          {/* Classic brown leather spy briefcase peeking cleanly on left side */}
          <rect x="-22.2" y="-12.8" width="9.8" height="8.2" rx="1.2" fill="#78350f" stroke="#292524" strokeWidth="1.2" />
          <path d="M-19.2,-12.8 L-19.2,-14.8 L-15.4,-14.8 L-15.4,-12.8" fill="none" stroke="#451a03" strokeWidth="1.3" strokeLinecap="round" />
          <rect x="-18.3" y="-9.6" width="2.0" height="1.5" rx="0.3" fill="#facc15" />

          {/* Loid Forger's sleek neatly parted blond-gold hair silhouette */}
          <path
            d="M-14.6,-29.5 L-16.2,-35.5 L-10.5,-38.8 L-3,-41.8 L5,-41.2 L11.5,-38 L16.2,-34 L14.2,-29.2 Z"
            fill="#e6c373"
            stroke="#92400e"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'ani_gojo_blindfold':
      return (
        <g>
          {/* Floating azure Limitless halo aura */}
          <circle cx="13.5" cy="-29.5" r="9.5" fill="#38bdf8" opacity="0.22" />
          <circle cx="13.5" cy="-29.5" r="7.6" fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.72" />
          <circle cx="13.5" cy="-29.5" r="5.2" fill="none" stroke="#e0f2fe" strokeWidth="0.9" opacity="0.85" />
          <circle cx="18.5" cy="-36.5" r="1.3" fill="#7dd3fc" />
          <circle cx="-16.5" cy="-37.0" r="1.0" fill="#bae6fd" />
          {/* Tall gravity-defying silver-white spiky hair */}
          <polygon
            points="-14.5,-30 -19.2,-36.5 -13.2,-38.5 -15.8,-45.2 -8.0,-40.2 -4.5,-46.8 0.5,-41.0 5.8,-46.5 8.8,-40.5 15.8,-44.2 13.8,-37.5 19.0,-34.8 13.2,-29.5"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <line x1="-4.5" y1="-46.8" x2="-2.5" y2="-39.5" stroke="#cbd5e1" strokeWidth="0.9" />
          <line x1="5.8" y1="-46.5" x2="3.8" y2="-39.2" stroke="#cbd5e1" strokeWidth="0.9" />
        </g>
      );

    case 'ani_anya_eden':
      return (
        <g>
          {/* Pastel pink fluffy bob hair */}
          <path d="M-12.5,-34 Q-20.2,-26 -18.2,-14.5 Q-13.8,-11.5 -10.5,-14.0 L-10.5,-32 Z" fill="#f9a8d4" stroke="#9d174d" strokeWidth="1.15" strokeLinejoin="round" />
          <path d="M12.5,-34 Q20.2,-26 18.2,-14.5 Q13.8,-11.5 10.5,-14.0 L10.5,-32 Z" fill="#f472b6" stroke="#9d174d" strokeWidth="1.15" strokeLinejoin="round" />
          {/* Signature twin black-and-gold conical hair horns */}
          <polygon points="-13.5,-33.5 -17.5,-45.0 -7.8,-36.8" fill="#18181b" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="-12.4,-34.2 -15.6,-42.2 -9.2,-36.5" fill="none" stroke="#facc15" strokeWidth="1.0" strokeLinejoin="round" />
          <polygon points="13.5,-33.5 17.5,-45.0 7.8,-36.8" fill="#18181b" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="12.4,-34.2 15.6,-42.2 9.2,-36.5" fill="none" stroke="#facc15" strokeWidth="1.0" strokeLinejoin="round" />
          {/* Pleated black skirt flare */}
          <path d="M-14.2,-14 L-17.4,-5.5 Q0,-2.8 17.4,-5.5 L14.2,-14 Z" fill="#1c1917" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M-16.6,-7.0 Q0,-4.2 16.6,-7.0" fill="none" stroke="#eab308" strokeWidth="1.5" />
        </g>
      );

    case 'ani_nezuko_kimono':
      return (
        <g>
          {/* Long jet-black hair with fiery coral-orange dipped tips */}
          <path d="M-12.5,-34 Q-21.2,-26 -21.0,-11.5 Q-18.5,-6.5 -14.2,-7.8 L-12.0,-28 Z" fill="#18181b" stroke="#09090b" strokeWidth="1.15" strokeLinejoin="round" />
          <path d="M12.5,-34 Q21.2,-26 21.0,-11.5 Q18.5,-6.5 14.2,-7.8 L12.0,-28 Z" fill="#18181b" stroke="#09090b" strokeWidth="1.15" strokeLinejoin="round" />
          <polygon points="-20.9,-15.5 -15.0,-15.5 -14.2,-7.8 -18.5,-6.5 -21.0,-11.5" fill="#f97316" />
          <polygon points="20.9,-15.5 15.0,-15.5 14.2,-7.8 18.5,-6.5 21.0,-11.5" fill="#f97316" />
          {/* Flared dark haori coat sleeves */}
          <polygon points="-14.5,-18.5 -18.8,-6.2 -13.8,-5.5 -13.5,-16.5" fill="#271c19" stroke="#09090b" strokeWidth="1.1" strokeLinejoin="round" />
          <polygon points="14.5,-18.5 18.8,-6.2 13.8,-5.5 13.5,-16.5" fill="#271c19" stroke="#09090b" strokeWidth="1.1" strokeLinejoin="round" />
        </g>
      );

    case 'ani_pikachu_kigurumi':
      return (
        <g>
          {/* Classic zigzag lightning bolt tail */}
          <polygon
            points="-12,-11 -18.5,-14.5 -16.5,-20.5 -23.5,-25.0 -21.5,-34.5 -14.2,-31.8 -16.2,-25.8 -11.5,-21.8 -14.0,-16.8 -10.5,-13.5"
            fill="#facc15"
            stroke="#713f12"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <polygon points="-12,-11 -16.8,-13.6 -15.2,-16.5 -10.5,-13.5" fill="#92400e" />
          {/* Tall ears with black tips */}
          <path d="M-9.5,-34.5 Q-18.5,-42.5 -16.2,-46.2 Q-11.2,-45.5 -4.5,-36.5 Z" fill="#facc15" stroke="#713f12" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M-13.8,-41.2 Q-17.0,-44.2 -16.2,-46.2 Q-12.6,-45.8 -9.8,-41.8 Z" fill="#18181b" />
          <path d="M9.5,-34.5 Q18.5,-42.5 16.2,-46.2 Q11.2,-45.5 4.5,-36.5 Z" fill="#facc15" stroke="#713f12" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M13.8,-41.2 Q17.0,-44.2 16.2,-46.2 Q12.6,-45.8 9.8,-41.8 Z" fill="#18181b" />
        </g>
      );

    case 'ani_conan_detective':
      return (
        <g>
          {/* Spiky dark-brown hair with cowlick */}
          <polygon
            points="-14.2,-30 -18.5,-35.8 -13.0,-37.2 -14.2,-43.5 -6.5,-38.8 -2.2,-44.2 2.2,-39.5 9.5,-45.2 8.8,-38.5 16.5,-41.0 14.0,-34.2 16.5,-30"
            fill="#452b1f"
            stroke="#1c1917"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M-14.5,-21 Q0,-18 14.5,-21" fill="none" stroke="#1e3a8a" strokeWidth="2.0" />
        </g>
      );

    case 'ani_cooking_master':
      return (
        <g>
          {/* Radiant golden culinary aura */}
          <circle cx="0" cy="-24" r="17.5" fill="#fde047" opacity="0.16" />
          <circle cx="0" cy="-24" r="16.5" fill="none" stroke="#fbbf24" strokeWidth="1.2" opacity="0.6" />
          {/* Fluttering crimson headband tails */}
          <path d="M-12.5,-33.2 Q-20.5,-34.0 -23.5,-26.5 L-20.2,-25.2 Q-17.8,-30.5 -11.5,-30.8 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.0" strokeLinejoin="round" />
          <path d="M-12.0,-31.6 Q-19.0,-29.0 -20.5,-20.5 L-17.4,-20.2 Q-16.2,-26.5 -11.0,-29.5 Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.0" strokeLinejoin="round" />
          {/* Spiky near-black hair silhouette */}
          <polygon
            points="-14.5,-30.5 -19.2,-35.8 -13.5,-37.2 -15.2,-43.5 -7.8,-39.2 -3.2,-45.2 1.5,-39.5 7.6,-44.8 9.2,-38.5 16.2,-41.0 13.8,-34.2 17.0,-30.8"
            fill="#261a16"
            stroke="#111827"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      );

    default:
      return null;
  }
};

/**
 * Front torso & headgear layer rendered over the crewmate torso (below visor in PixiJS & Wardrobe mirror).
 * Unified coordinate system: viewBox="-26 -46 52 54".
 */
const renderOutfitFrontSvg = (outfitId: string): React.ReactNode => {
  switch (outfitId) {
    case 'ani_frieren_mage':
      return (
        <g>
          {/* Silver bangs cleanly crowning top rim above visor */}
          <path
            d="M-13.5,-32.5 Q-13.2,-38.2 0,-38.2 Q13.2,-38.2 13.5,-32.5 Q8.5,-34.8 4.5,-33.4 Q0,-35.8 -4.5,-33.4 Q-9,-35.2 -13.5,-32.5 Z"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="1.0"
            strokeLinejoin="round"
          />
          {/* Tiny dangling red gem earrings */}
          <circle cx="-15.4" cy="-21.8" r="1.45" fill="#dc2626" stroke="#fbbf24" strokeWidth="0.6" />
          <circle cx="15.4" cy="-21.8" r="1.45" fill="#dc2626" stroke="#fbbf24" strokeWidth="0.6" />

          {/* Pure white pleated mage dress & dark inner panel */}
          <path d={TUNIC_D} fill="#fafaf9" stroke="#1c1917" strokeWidth="1.9" strokeLinejoin="round" />
          <rect x="-4.4" y="-20.4" width="8.8" height="10.2" fill="#1e293b" />
          {/* White pleated skirt bottom with thick gold border */}
          <path
            d="M-14.2,-12 L14.2,-12 L13.4,-6.2 Q0,-3.4 -13.4,-6.2 Z"
            fill="#fafaf9"
            stroke="#1c1917"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="-6" y1="-11.5" x2="-6.5" y2="-5.2" stroke="#cbd5e1" strokeWidth="0.9" />
          <line x1="0" y1="-11.5" x2="0" y2="-4.7" stroke="#cbd5e1" strokeWidth="0.9" />
          <line x1="6" y1="-11.5" x2="6.5" y2="-5.2" stroke="#cbd5e1" strokeWidth="0.9" />
          <path d="M-13.2,-7.6 Q0,-4.6 13.2,-7.6" fill="none" stroke="#eab308" strokeWidth="2.1" strokeLinecap="round" />

          {/* Brown leather belt with gold buckle */}
          <path d="M-14.2,-12.5 Q0,-9.6 14.2,-12.5 L13.9,-10.2 Q0,-7.3 -13.9,-10.2 Z" fill="#5c2d16" stroke="#292524" strokeWidth="0.8" />
          <rect x="-2.1" y="-11.0" width="4.2" height="2.8" rx="0.6" fill="#facc15" stroke="#854d0e" strokeWidth="0.7" />

          {/* Iconic white short shoulder capelet (mantle) with twin gold stripes & diamond clasp */}
          <path
            d="M-14.7,-20.8 Q0,-17.8 14.7,-20.8 L15.2,-14.4 Q0,-11.0 -15.2,-14.4 Z"
            fill="#ffffff"
            stroke="#1c1917"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M-14.9,-15.6 Q0,-12.4 14.9,-15.6" fill="none" stroke="#eab308" strokeWidth="1.9" />
          <path d="M-14.5,-19.8 Q0,-16.8 14.5,-19.8" fill="none" stroke="#eab308" strokeWidth="1.5" />
          {/* Gold vertical seam & diamond clasp gem */}
          <line x1="0" y1="-18.6" x2="0" y2="-12.6" stroke="#eab308" strokeWidth="1.3" />
          <polygon points="0,-19.2 2.2,-17 0,-14.8 -2.2,-17" fill="#fbbf24" stroke="#92400e" strokeWidth="0.8" />
          <circle cx="0" cy="-17" r="0.8" fill="#fef08a" />
        </g>
      );

    case 'ani_jujutsu_sorcerer':
      return (
        <g>
          {/* Spiky coral-pink front bangs above visor */}
          <path
            d="M-13.6,-33 Q-12.5,-38.2 0,-38.2 Q12.5,-38.2 13.6,-33 Q9.5,-35 6.8,-32.8 Q3.5,-36 0.2,-33.2 Q-3.2,-36.2 -6.5,-32.8 Q-9.8,-35.5 -13.6,-33 Z"
            fill="#f4978e"
            stroke="#7f1d1d"
            strokeWidth="1.0"
            strokeLinejoin="round"
          />
          {/* Deep indigo-navy Jujutsu High jacket */}
          <path d={TUNIC_D} fill="#1e253f" stroke="#090d16" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M5,-20 L14.1,-20 L14.1,-18.8 C14.1,-10.8 8.6,-6.2 3,-6 C6.5,-10 6.8,-15 5,-20 Z" fill="#13182b" opacity="0.55" />

          {/* Plush red hoodie collar rolled around neck */}
          <path
            d="M-14.6,-20.8 Q0,-16.8 14.6,-20.8 L14.1,-15.8 Q0,-11.8 -14.1,-15.8 Z"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path d="M-12.6,-18.4 Q0,-14.8 12.6,-18.4" fill="none" stroke="#fca5a5" strokeWidth="0.9" opacity="0.5" />
          {/* White hoodie drawstring cords */}
          <path d="M-3.5,-15.2 Q-4,-11.8 -3,-10.5" fill="none" stroke="#f8fafc" strokeWidth="1.0" strokeLinecap="round" />
          <path d="M3.5,-15.2 Q4,-11.8 3,-10.5" fill="none" stroke="#f8fafc" strokeWidth="1.0" strokeLinecap="round" />

          {/* Center jacket placket & signature gold swirl button */}
          <line x1="0" y1="-13.6" x2="0" y2="-5.6" stroke="#090d16" strokeWidth="1.35" />
          <circle cx="-2.6" cy="-11.4" r="1.8" fill="#fbbf24" stroke="#92400e" strokeWidth="0.8" />
          <path d="M-3.2,-11.4 A0.7,0.7 0 1,1 -2,-11.4" fill="none" stroke="#92400e" strokeWidth="0.65" />
          <circle cx="-2.6" cy="-8.2" r="1.5" fill="#fbbf24" stroke="#92400e" strokeWidth="0.7" />
        </g>
      );

    case 'ani_eva_plugsuit':
      return (
        <g>
          {/* EVA-01 purple helmet brow armor above visor with lime-green crest stripe */}
          <path
            d="M-13.8,-32.8 Q-12.5,-38.2 0,-38.2 Q12.5,-38.2 13.8,-32.8 L11.5,-34 L0,-35.6 L-11.5,-34 Z"
            fill="#5f3587"
            stroke="#1e1b4b"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <polygon points="-2.4,-37.8 2.4,-37.8 1.4,-34.4 -1.4,-34.4" fill="#a3e635" />
          <circle cx="0" cy="-35.8" r="0.9" fill="#ef4444" />

          {/* Deep violet armored chest & abdomen */}
          <path d={TUNIC_D} fill="#5f3587" stroke="#1e1b4b" strokeWidth="1.9" strokeLinejoin="round" />
          {/* Dark gunmetal center ribcore plate */}
          <polygon points="-5.6,-20.2 5.6,-20.2 4.2,-6.5 -4.2,-6.5" fill="#27272a" stroke="#18181b" strokeWidth="0.9" />
          {/* Bright orange upper chest collar armor */}
          <path d="M-14.2,-20.6 L14.2,-20.6 L12.5,-17.8 L-12.5,-17.8 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="0.9" />
          {/* Iconic neon yellow-green ribcage armor stripes */}
          <path d="M-12.6,-16.8 L-5.2,-15 L-4.8,-9.2" fill="none" stroke="#a3e635" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.6,-16.8 L5.2,-15 L4.8,-9.2" fill="none" stroke="#a3e635" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M-11.6,-12.2 L-5.8,-11.2 M11.6,-12.2 L5.8,-11.2" stroke="#a3e635" strokeWidth="1.6" strokeLinecap="round" />
          {/* Vertical lime center chevron + glowing amber segment */}
          <polygon points="0,-16.8 3.2,-14.4 -3.2,-14.4" fill="#a3e635" />
          <rect x="-2.2" y="-12.2" width="4.4" height="1.8" rx="0.6" fill="#f97316" />
          <rect x="-2.2" y="-9.4" width="4.4" height="1.8" rx="0.6" fill="#a3e635" />
          {/* Side dark purple lower armor trim */}
          <path d="M-11.2,-8.6 L-5.8,-7.4 M11.2,-8.6 L5.8,-7.4" stroke="#3b0764" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'ani_demon_check':
      return (
        <g>
          <defs>
            <clipPath id="clip-tanjiro-tunic">
              <path d={TUNIC_D} />
            </clipPath>
          </defs>
          {/* Burgundy bangs framing forehead */}
          <path
            d="M-13.5,-32.6 Q-12,-38 0,-38 Q12,-38 13.5,-32.6 Q9,-34.8 5,-33 Q0,-35.6 -5,-33 Q-9.5,-34.8 -13.5,-32.6 Z"
            fill="#5c1d24"
            stroke="#270a0d"
            strokeWidth="1.0"
            strokeLinejoin="round"
          />
          {/* Iconic Hanafuda rectangular earrings (花札耳飾) hanging on sides */}
          <g transform="translate(-15.5, -24.5)">
            <rect x="-2" y="0" width="4" height="6.6" rx="0.5" fill="#ffffff" stroke="#18181b" strokeWidth="0.8" />
            <circle cx="0" cy="2.6" r="1.2" fill="#dc2626" />
            <line x1="-1.4" y1="5.2" x2="1.4" y2="5.2" stroke="#18181b" strokeWidth="0.7" />
          </g>
          <g transform="translate(15.5, -24.5)">
            <rect x="-2" y="0" width="4" height="6.6" rx="0.5" fill="#ffffff" stroke="#18181b" strokeWidth="0.8" />
            <circle cx="0" cy="2.6" r="1.2" fill="#dc2626" />
            <line x1="-1.4" y1="5.2" x2="1.4" y2="5.2" stroke="#18181b" strokeWidth="0.7" />
          </g>

          {/* Base plum-black Demon Slayer Corps uniform */}
          <path d={TUNIC_D} fill="#1f1717" stroke="#09090b" strokeWidth="1.9" strokeLinejoin="round" />

          {/* Exact teal-emerald (#1ea87c) & jet-black (#121514) Ichimatsu checkerboard haori */}
          <g clipPath="url(#clip-tanjiro-tunic)">
            {[-14.5, -10, -5.5].map((x, xi) =>
              [-21, -16.5, -12, -7.5].map((y, yi) => (
                <rect
                  key={`l-${xi}-${yi}`}
                  x={x}
                  y={y}
                  width="4.5"
                  height="4.5"
                  fill={(xi + yi) % 2 === 0 ? '#1ea87c' : '#121514'}
                />
              ))
            )}
            {[3.6, 8.1, 12.6].map((x, xi) =>
              [-21, -16.5, -12, -7.5].map((y, yi) => (
                <rect
                  key={`r-${xi}-${yi}`}
                  x={x}
                  y={y}
                  width="4.5"
                  height="4.5"
                  fill={(xi + yi) % 2 === 1 ? '#1ea87c' : '#121514'}
                />
              ))
            )}
            {/* Center uniform panel */}
            <rect x="-3.8" y="-21" width="7.6" height="16" fill="#1f1717" />
          </g>
          <path d={TUNIC_D} fill="none" stroke="#09090b" strokeWidth="1.9" strokeLinejoin="round" />
          {/* Stand-up collar with white inner rim */}
          <path d="M-4.6,-20.6 L4.6,-20.6 L4.6,-19.1 L-4.6,-19.1 Z" fill="#f8fafc" />
          {/* Brass Corps buttons */}
          <circle cx="0" cy="-16.9" r="0.95" fill="#fbbf24" />
          <circle cx="0" cy="-13.6" r="0.95" fill="#fbbf24" />
          {/* Signature crisp white belt with silver buckle */}
          <path d="M-12.5,-9.8 Q0,-6.6 12.5,-9.8 L12,-7.6 Q0,-4.6 -12,-7.6 Z" fill="#f4f4f0" stroke="#44403c" strokeWidth="0.7" />
          <rect x="-1.8" y="-8.8" width="3.6" height="2.4" rx="0.4" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
        </g>
      );

    case 'ani_survey_cape':
      return (
        <g>
          {/* Cropped tan military jacket over white trousers & white shirt */}
          <path d={TUNIC_D} fill="#f4f4f0" stroke="#1c1917" strokeWidth="1.9" strokeLinejoin="round" />
          {/* Authentic dark-brown leather hip flap (腰布) wrapping waist */}
          <path d="M-13.5,-11.4 Q0,-8.4 13.5,-11.4 L11.5,-5.8 Q0,-3.8 -11.5,-5.8 Z" fill="#5c3822" stroke="#29180d" strokeWidth="0.9" />
          {/* Cropped khaki-tan Scout jacket upper half */}
          <path
            d="M-14.4,-20.6 L14.4,-20.6 L14.1,-12.8 L5.2,-12.6 L4.6,-13.4 L-4.6,-13.4 L-5.2,-12.6 L-14.1,-12.8 Z"
            fill="#c29a62"
            stroke="#3f2712"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* White collared shirt & Levi-style crisp white cravat */}
          <polygon points="-4.6,-20.6 4.6,-20.6 0,-13.2" fill="#f8fafc" />
          <path d="M-1.8,-19.8 L1.8,-19.8 L1.4,-16 L0,-14.8 L-1.4,-16 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.5" />
          {/* Flap breast pockets */}
          <rect x="-11.4" y="-17.5" width="4.8" height="3.2" rx="0.6" fill="#a8804a" stroke="#5c3822" strokeWidth="0.7" />
          <rect x="6.6" y="-17.5" width="4.8" height="3.2" rx="0.6" fill="#a8804a" stroke="#5c3822" strokeWidth="0.7" />
          {/* Rich brown leather ODM harness straps & waist belt */}
          <path d="M-10.2,-19.8 L-8.4,-9.5 M10.2,-19.8 L8.4,-9.5" stroke="#4a2815" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M-13.8,-11.6 Q0,-8.6 13.8,-11.6" fill="none" stroke="#3b1f10" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M-10.5,-15.4 L10.5,-10.2 M10.5,-15.4 L-10.5,-10.2" stroke="#5c321b" strokeWidth="1.35" strokeLinecap="round" />
          <rect x="-1.9" y="-11.2" width="3.8" height="2.4" rx="0.4" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
          {/* Forest-green cape shoulder clasp drape */}
          <path d="M-14.5,-20.8 Q0,-17.8 14.5,-20.8 L14.2,-17.4 Q0,-14.6 -14.2,-17.4 Z" fill="#2f5d3a" stroke="#132a1a" strokeWidth="1.1" />
          {/* Crisp Wings of Freedom shield crest */}
          <polygon points="0,-17.0 2.7,-15.5 2.2,-12.5 0,-11.0 -2.2,-12.5 -2.7,-15.5" fill="#1d4ed8" stroke="#f8fafc" strokeWidth="0.75" />
          <polygon points="-0.2,-16.2 -1.7,-15.0 -0.3,-12.9" fill="#ffffff" />
          <polygon points="0.2,-16.2 1.7,-15.0 0.3,-12.9" fill="#38bdf8" />
        </g>
      );

    case 'ani_straw_captain':
      return (
        <g>
          {/* Iconic golden-yellow Straw Hat with vivid red ribbon band */}
          <path
            d="M-13.2,-34.4 C-13.2,-42.8 13.2,-42.8 13.2,-34.4 Z"
            fill="#facc15"
            stroke="#854d0e"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          {/* Subtle woven straw curves */}
          <path d="M-9,-38.8 Q0,-40.6 9,-38.8" fill="none" stroke="#eab308" strokeWidth="0.9" />
          {/* Bold red ribbon band */}
          <path
            d="M-13.2,-35.6 Q0,-33.8 13.2,-35.6 L13.2,-33.2 Q0,-31.4 -13.2,-33.2 Z"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="0.9"
          />
          {/* Front curved wide brim */}
          <path
            d="M-22.8,-34.2 Q0,-30.0 22.8,-34.2 Q0,-32.6 -22.8,-34.2 Z"
            fill="#fde047"
            stroke="#854d0e"
            strokeWidth="1.2"
          />

          {/* Royal-blue cuffed denim shorts + white fur hems */}
          <path d={TUNIC_D} fill="#2563eb" stroke="#1c1917" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M-12.5,-8.4 Q-6.5,-5.8 -0.8,-7.2" fill="none" stroke="#f8fafc" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M0.8,-7.2 Q6.5,-5.8 12.5,-8.4" fill="none" stroke="#f8fafc" strokeWidth="2.8" strokeLinecap="round" />

          {/* Exposed warm chest with bold unmistakable X-shaped scar */}
          <polygon points="-5.6,-20.6 5.6,-20.6 5.0,-11.2 -5.0,-11.2" fill="#f6c79c" />
          <path d="M-2.8,-18.0 L2.8,-13.8 M2.8,-18.0 L-2.8,-13.8" stroke="#9b3b2c" strokeWidth="1.6" strokeLinecap="round" />

          {/* Open long-sleeved bright red shirt/cardigan with yellow trim & brass buttons */}
          <path d="M-14.5,-20.6 L-5.2,-20.6 L-4.8,-11.2 L-14.0,-11.2 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.0" />
          <path d="M14.5,-20.6 L5.2,-20.6 L4.8,-11.2 L14.0,-11.2 Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.0" />
          <circle cx="-7.2" cy="-17.6" r="1.35" fill="#facc15" stroke="#854d0e" strokeWidth="0.7" />
          <circle cx="-7.2" cy="-14.4" r="1.35" fill="#facc15" stroke="#854d0e" strokeWidth="0.7" />

          {/* Wide folded sunny-yellow waist sash with knotted tail */}
          <path
            d="M-14.3,-12.6 Q0,-9.2 14.3,-12.6 L13.5,-8.8 Q0,-5.4 -13.5,-8.8 Z"
            fill="#f5b700"
            stroke="#854d0e"
            strokeWidth="1.0"
            strokeLinejoin="round"
          />
          <path d="M-9,-10.2 Q0,-7.4 9,-10.2" fill="none" stroke="#fef08a" strokeWidth="0.9" opacity="0.8" />
          <path d="M-1.4,-8.2 L-3.8,-3.5 L-1.2,-4.2 L0,-8.2 Z" fill="#eab308" stroke="#854d0e" strokeWidth="0.6" />
        </g>
      );

    case 'ani_turtle_martial':
      return (
        <g>
          {/* Warm vermilion-orange Turtle Hermit gi */}
          <path d={TUNIC_D} fill="#f26519" stroke="#1c1917" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M5,-20 L14.1,-20 L14.1,-18.8 C14.1,-10.8 8.6,-6.2 3,-6 C6.5,-10 6.8,-15 5,-20 Z" fill="#c4420e" opacity="0.45" />
          {/* Royal blue V-neck undershirt */}
          <polygon points="-6.2,-20.6 6.2,-20.6 0,-13.4" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="0.9" />
          {/* Overlapping gi lapels (left over right) */}
          <path d="M-6.6,-20.6 L1.5,-12.2 M6.6,-20.6 L-0.4,-14.0" stroke="#7c2d12" strokeWidth="1.4" strokeLinecap="round" />
          {/* Long royal blue belt with knot and two fluttering tails */}
          <path d="M-14.2,-12.6 Q0,-9.4 14.2,-12.6 L13.6,-9.3 Q0,-6.2 -13.6,-9.3 Z" fill="#1e40af" stroke="#172554" strokeWidth="0.95" />
          <path d="M-1.5,-8.6 L-4.5,-2.6 L-1.8,-3.4 L0,-8.4 Z" fill="#1d4ed8" stroke="#172554" strokeWidth="0.7" />
          <path d="M1.5,-8.6 L4.2,-2.9 L1.6,-3.5 L0,-8.4 Z" fill="#2563eb" stroke="#172554" strokeWidth="0.7" />
          <rect x="-2.4" y="-10.8" width="4.8" height="3.2" rx="1" fill="#2563eb" stroke="#172554" strokeWidth="0.85" />
          {/* Authentic crisp white circle badge with vector Turtle School glyph */}
          <circle cx="6.2" cy="-16.2" r="3.4" fill="#ffffff" stroke="#1c1917" strokeWidth="1.0" />
          <path
            d="M4.6,-17.8 H7.8 M4.8,-16.7 H7.6 V-15.1 H4.8 Z M6.2,-18.0 V-14.3 M4.4,-15.9 H8.0 M4.6,-14.5 H7.8"
            stroke="#1c1917"
            strokeWidth="0.65"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      );

    case 'ani_leaf_shinobi':
      return (
        <g>
          {/* Classic Konoha forehead protector (護額) neatly crowning upper forehead above visor */}
          <path
            d="M-14.2,-35.8 Q0,-33.4 14.2,-35.8 L13.8,-32.6 Q0,-30.4 -13.8,-32.6 Z"
            fill="#1e293b"
            stroke="#0f172a"
            strokeWidth="1.0"
          />
          <rect x="-6.4" y="-35.6" width="12.8" height="4.2" rx="0.9" fill="#e2e8f0" stroke="#334155" strokeWidth="0.9" />
          {/* Metal rivets & Konoha leaf spiral emblem */}
          <circle cx="-4.8" cy="-33.5" r="0.55" fill="#475569" />
          <circle cx="4.8" cy="-33.5" r="0.55" fill="#475569" />
          <path
            d="M0.8,-33.6 A1.1,1.1 0 1,0 -1.2,-33.4 C-1.2,-32.3 0.9,-32.1 2.2,-32.8 M-0.2,-34.6 L1.9,-34.8"
            fill="none"
            stroke="#1e293b"
            strokeWidth="0.65"
            strokeLinecap="round"
          />

          {/* Navy shinobi bodysuit + tall padded Jonin flak vest */}
          <path d={TUNIC_D} fill="#1f2a44" stroke="#0f172a" strokeWidth="1.9" strokeLinejoin="round" />
          <path
            d="M-14.4,-20.6 L14.4,-20.6 L13.8,-9.8 Q0,-6.4 -13.8,-9.8 Z"
            fill="#536b43"
            stroke="#1f2b18"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Thick padded stand-up collar */}
          <path d="M-13.5,-20.6 Q0,-17.0 13.5,-20.6 L13.0,-18.2 Q0,-14.8 -13.0,-18.2 Z" fill="#627d4e" stroke="#1f2b18" strokeWidth="0.9" />
          {/* Center zipper */}
          <line x1="0" y1="-17.8" x2="0" y2="-7.8" stroke="#1f2b18" strokeWidth="1.3" />
          {/* Two large rectangular scroll pockets with flaps */}
          <rect x="-11.4" y="-16.2" width="8.0" height="5.4" rx="0.8" fill="#465b38" stroke="#1f2b18" strokeWidth="0.9" />
          <line x1="-11.4" y1="-14.2" x2="-3.4" y2="-14.2" stroke="#1f2b18" strokeWidth="0.8" />
          <rect x="3.4" y="-16.2" width="8.0" height="5.4" rx="0.8" fill="#465b38" stroke="#1f2b18" strokeWidth="0.9" />
          <line x1="3.4" y1="-14.2" x2="11.4" y2="-14.2" stroke="#1f2b18" strokeWidth="0.8" />
          {/* Signature Uzumaki crimson swirl crest at waist/chest seam */}
          <circle cx="0" cy="-12.6" r="2.2" fill="#dc2626" stroke="#fee2e2" strokeWidth="0.7" />
          <path d="M0,-12.6 m-0.9,0 a0.9,0.9 0 1,0 1.8,0 a0.6,0.6 0 1,0 -1.2,0" fill="none" stroke="#ffffff" strokeWidth="0.6" />
        </g>
      );

    case 'ani_sao_swordsman':
      return (
        <g>
          {/* Sleek jet-black front hair bangs dipping slightly along brow */}
          <path
            d="M-13.6,-32.6 Q-12.5,-38 0,-38 Q12.5,-38 13.6,-32.6 Q10.2,-34.8 7,-33.2 Q3.2,-35.8 0,-32.8 Q-3.5,-35.6 -7.2,-33.2 Q-10.5,-34.6 -13.6,-32.6 Z"
            fill="#14161d"
            stroke="#020617"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Kirito's sleek Blackwyrm Aincrad overcoat */}
          <path d={TUNIC_D} fill="#181b22" stroke="#09090b" strokeWidth="1.9" strokeLinejoin="round" />
          {/* Structured charcoal lapel panels */}
          <polygon points="-14.0,-20.4 -6.0,-20.4 -4.5,-6.8 -12.6,-11.0" fill="#272b36" stroke="#09090b" strokeWidth="0.7" />
          <polygon points="14.0,-20.4 6.0,-20.4 4.5,-6.8 12.6,-11.0" fill="#1e222b" stroke="#09090b" strokeWidth="0.7" />
          {/* Tall structured collar with crisp slate-silver trim */}
          <path d="M-13.8,-20.6 Q0,-16.8 13.8,-20.6" fill="none" stroke="#64748b" strokeWidth="2.0" strokeLinecap="round" />
          {/* Thick diagonal grey-leather chest harness strap + silver armor plate & buckle */}
          <path d="M-12.0,-19.8 L10.6,-8.6" stroke="#475569" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M-12.0,-19.8 L10.6,-8.6" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="-2.6" y="-15.6" width="5.2" height="3.6" rx="0.7" fill="#e2e8f0" stroke="#334155" strokeWidth="0.8" />
          <line x1="0" y1="-15.6" x2="0" y2="-12.0" stroke="#334155" strokeWidth="0.9" />
          {/* Lower waist belt with silver clasp & coat center split */}
          <path d="M-13.2,-9.8 Q0,-6.8 13.2,-9.8" fill="none" stroke="#334155" strokeWidth="2.0" strokeLinecap="round" />
          <line x1="0" y1="-9.5" x2="0" y2="-5.6" stroke="#64748b" strokeWidth="1.2" />
          {/* Square dark-silver coat lapel snaps */}
          <rect x="-8.6" y="-16.8" width="1.8" height="1.8" fill="#cbd5e1" />
          <rect x="6.8" y="-16.8" width="1.8" height="1.8" fill="#cbd5e1" />
        </g>
      );

    case 'ani_spy_assassin':
      return (
        <g>
          {/* Loid Forger's sleek parted blond-gold hair */}
          <path
            d="M-13.6,-32.6 Q-12.5,-38.2 0,-38.2 Q12.5,-38.2 13.6,-32.6 Q9.8,-34.8 4.8,-33.6 Q1.5,-35.6 -1.8,-36.0 Q-6.8,-34.8 -13.6,-32.6 Z"
            fill="#e6c373"
            stroke="#92400e"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Signature muted dusty sage-green three-piece tailored suit */}
          <path d={TUNIC_D} fill="#486658" stroke="#182b23" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M5,-20 L14.1,-20 L14.1,-18.8 C14.1,-10.8 8.6,-6.2 3,-6 C6.5,-10 6.8,-15 5,-20 Z" fill="#324a3f" opacity="0.55" />
          {/* Matching buttoned inner vest */}
          <polygon points="-6.2,-20.4 6.2,-20.4 4.2,-7.6 -4.2,-7.6" fill="#3b5448" stroke="#182b23" strokeWidth="0.7" />
          {/* Crisp white dress shirt collar V */}
          <polygon points="-4.6,-20.4 4.6,-20.4 0,-12.8" fill="#f8fafc" />
          {/* Sharp notched lapels */}
          <polygon points="-9.6,-20.4 -5.4,-20.4 -0.4,-9.6 -4.0,-10.8" fill="#527565" stroke="#182b23" strokeWidth="0.7" />
          <polygon points="9.6,-20.4 5.4,-20.4 0.4,-9.6 4.0,-10.8" fill="#527565" stroke="#182b23" strokeWidth="0.7" />
          {/* Classic deep crimson-burgundy necktie */}
          <polygon points="-1.5,-20.0 1.5,-20.0 0.9,-18.0 -0.9,-18.0" fill="#881337" />
          <polygon points="-1.0,-18.0 1.0,-18.0 1.8,-12.6 0,-10.6 -1.8,-12.6" fill="#a92838" stroke="#4c0519" strokeWidth="0.55" />
          {/* Vest horn buttons */}
          <circle cx="0" cy="-9.2" r="0.8" fill="#1c1917" />
          <circle cx="0" cy="-7.2" r="0.8" fill="#1c1917" />
          {/* Folded white pocket square & gold WISE lapel pin */}
          <polygon points="6.0,-14.8 9.6,-15.2 9.2,-13.4 6.0,-13.4" fill="#f8fafc" />
          <circle cx="-7.2" cy="-16.4" r="1.35" fill="#facc15" stroke="#854d0e" strokeWidth="0.6" />
          <circle cx="-7.2" cy="-16.4" r="0.5" fill="#fef9c3" />
        </g>
      );

    case 'ani_gojo_blindfold':
      return (
        <g>
          {/* Silver spiky bangs */}
          <polygon
            points="-13.8,-33.2 -12.0,-39.2 -6.5,-36.8 -1.8,-41.5 3.0,-37.0 8.5,-40.2 13.6,-33.4 9.2,-34.6 5.0,-33.4 0,-35.2 -5.0,-33.4 -9.2,-34.8"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Sleek dark Jujutsu high-collar uniform */}
          <path d={TUNIC_D} fill="#111827" stroke="#030712" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M5,-20 L14.1,-20 L14.1,-18.8 C14.1,-10.8 8.6,-6.2 3,-6 C6.5,-10 6.8,-15 5,-20 Z" fill="#1e293b" opacity="0.7" />
          <path d="M-12.8,-20.4 L-10.5,-16.8 L10.5,-16.8 L12.8,-20.4 Q0,-18.2 -12.8,-20.4 Z" fill="#1f2937" stroke="#030712" strokeWidth="1.0" />
          <line x1="0" y1="-18.0" x2="0" y2="-5.6" stroke="#030712" strokeWidth="1.4" />
          <circle cx="-2.4" cy="-13.6" r="1.3" fill="#475569" stroke="#030712" strokeWidth="0.6" />
          <circle cx="-2.4" cy="-9.6" r="1.3" fill="#475569" stroke="#030712" strokeWidth="0.6" />
          {/* Iconic black cloth blindfold */}
          <rect x="-14.6" y="-34.2" width="29.2" height="6.2" rx="2.2" fill="#0b0f19" stroke="#020617" strokeWidth="1.0" />
          <path d="M-10.5,-32.4 Q0,-33.2 10.5,-32.4" fill="none" stroke="#334155" strokeWidth="0.85" strokeLinecap="round" />
          <path d="M-6.5,-29.8 Q2.5,-29.2 11.5,-30.2" fill="none" stroke="#1e293b" strokeWidth="0.75" strokeLinecap="round" />
        </g>
      );

    case 'ani_anya_eden':
      return (
        <g>
          {/* Pink bob bangs */}
          <path
            d="M-13.6,-32.8 Q-13.2,-38.4 0,-38.4 Q13.2,-38.4 13.6,-32.8 Q9.2,-34.5 5.2,-33.2 Q1.8,-35.8 -1.0,-32.9 Q-5.2,-35.5 -9.0,-33.3 Q-11.4,-34.8 -13.6,-32.8 Z"
            fill="#f9a8d4"
            stroke="#9d174d"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Black & gold Eden Academy uniform dress */}
          <path d={TUNIC_D} fill="#1c1917" stroke="#09090b" strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="-7.8,-20.6 7.8,-20.6 0,-14.2" fill="#f8fafc" stroke="#1c1917" strokeWidth="0.8" />
          <path d="M-14.2,-16.8 Q0,-13.8 14.2,-16.8" fill="none" stroke="#facc15" strokeWidth="1.25" />
          <line x1="-5.8" y1="-19.8" x2="-5.2" y2="-6.2" stroke="#facc15" strokeWidth="1.1" />
          <line x1="5.8" y1="-19.8" x2="5.2" y2="-6.2" stroke="#facc15" strokeWidth="1.1" />
          <path d="M-13.0,-7.8 Q0,-4.8 13.0,-7.8" fill="none" stroke="#facc15" strokeWidth="1.8" />
          {/* Crimson ribbon bow tie */}
          <polygon points="0,-17.6 -5.2,-19.4 -4.4,-15.2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.7" />
          <polygon points="0,-17.6 5.2,-19.4 4.4,-15.2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.7" />
          <polygon points="-1.0,-16.5 -3.2,-11.4 -0.4,-12.8" fill="#b91c1c" />
          <polygon points="1.0,-16.5 3.2,-11.4 0.4,-12.8" fill="#b91c1c" />
          <circle cx="0" cy="-17.3" r="1.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.7" />
          <circle cx="-3.0" cy="-11.2" r="1.0" fill="#facc15" />
          <circle cx="3.0" cy="-11.2" r="1.0" fill="#facc15" />
          <circle cx="-3.0" cy="-8.5" r="1.0" fill="#facc15" />
          <circle cx="3.0" cy="-8.5" r="1.0" fill="#facc15" />
        </g>
      );

    case 'ani_nezuko_kimono':
      return (
        <g>
          {/* Black bangs + pink hair ribbon */}
          <path
            d="M-13.6,-32.8 Q-12.8,-38.4 0,-38.4 Q12.8,-38.4 13.6,-32.8 Q9.0,-35.2 4.4,-33.2 Q0,-35.8 -4.4,-33.2 Q-9.0,-35.2 -13.6,-32.8 Z"
            fill="#18181b"
            stroke="#09090b"
            strokeWidth="0.95"
          />
          <polygon points="-8.8,-35.8 -13.0,-38.2 -12.6,-33.8" fill="#f472b6" stroke="#9d174d" strokeWidth="0.7" />
          <polygon points="-8.8,-35.8 -5.2,-37.8 -5.4,-33.8" fill="#f9a8d4" stroke="#9d174d" strokeWidth="0.7" />
          <circle cx="-8.8" cy="-35.8" r="1.1" fill="#ec4899" />

          {/* Pink asanoha kimono */}
          <path d={TUNIC_D} fill="#f9a8d4" stroke="#1c1917" strokeWidth="1.9" strokeLinejoin="round" />
          {[-6, 0, 6].map((cx) => (
            <g key={cx}>
              <polygon
                points={`${cx},-18.5 ${cx + 3},-14.2 ${cx},-9.8 ${cx - 3},-14.2`}
                fill="none"
                stroke="#ec4899"
                strokeWidth="0.75"
                opacity="0.65"
              />
              <line x1={cx} y1="-18.5" x2={cx} y2="-9.8" stroke="#fbe7f3" strokeWidth="0.55" opacity="0.75" />
              <line x1={cx - 3} y1="-14.2" x2={cx + 3} y2="-14.2" stroke="#fbe7f3" strokeWidth="0.55" opacity="0.75" />
            </g>
          ))}
          {/* Dark brown-black open haori lapels */}
          <path d="M-14.6,-20.8 L-8.2,-20.8 L-7.2,-5.8 Q-12.5,-7.2 -14.6,-18.8 Z" fill="#271c19" stroke="#09090b" strokeWidth="1.0" />
          <path d="M14.6,-20.8 L8.2,-20.8 L7.2,-5.8 Q12.5,-7.2 14.6,-18.8 Z" fill="#271c19" stroke="#09090b" strokeWidth="1.0" />
          <polygon points="-7.8,-20.5 0,-14.2 -4.0,-20.5" fill="#f8fafc" />
          <polygon points="7.8,-20.5 0,-14.2 4.0,-20.5" fill="#f8fafc" />
          {/* Checkered red-white ichimatsu obi sash */}
          <rect x="-9" y="-13.2" width="18" height="4.8" fill="#ffffff" stroke="#7f1d1d" strokeWidth="0.8" />
          {[0, 1, 2, 3, 4, 5].map((i) =>
            [0, 1].map((r) =>
              (i + r) % 2 === 0 ? (
                <rect key={`${i}-${r}`} x={-9 + i * 3} y={-13.2 + r * 2.4} width="3" height="2.4" fill="#dc2626" />
              ) : null
            )
          )}
          <line x1="-9.2" y1="-10.8" x2="9.2" y2="-10.8" stroke="#16a34a" strokeWidth="1.4" />
          <circle cx="0" cy="-10.8" r="1.3" fill="#facc15" stroke="#14532d" strokeWidth="0.6" />
          {/* Signature green bamboo muzzle with red tie */}
          <line x1="-7.2" y1="-22.2" x2="13.2" y2="-22.2" stroke="#e11d48" strokeWidth="1.15" />
          <rect x="1.6" y="-24.1" width="10.6" height="3.8" rx="1.2" fill="#22c55e" stroke="#14532d" strokeWidth="1.0" />
          <line x1="5.0" y1="-24.0" x2="5.0" y2="-20.4" stroke="#15803d" strokeWidth="0.8" />
          <line x1="8.8" y1="-24.0" x2="8.8" y2="-20.4" stroke="#15803d" strokeWidth="0.8" />
          <ellipse cx="12.2" cy="-22.2" rx="0.9" ry="1.8" fill="#14532d" />
        </g>
      );

    case 'ani_pikachu_kigurumi':
      return (
        <g>
          {/* Bright yellow onesie + cream belly + twin brown stripes + crimson cheeks */}
          <path d={TUNIC_D} fill="#facc15" stroke="#713f12" strokeWidth="1.9" strokeLinejoin="round" />
          <ellipse cx="0" cy="-12.6" rx="8.2" ry="5.2" fill="#fef08a" />
          <rect x="-13.8" y="-16.2" width="6.2" height="2.5" rx="1.2" fill="#92400e" />
          <rect x="-13.2" y="-11.4" width="5.8" height="2.4" rx="1.2" fill="#92400e" />
          <path d="M-12.8,-33.6 Q0,-37.2 12.8,-33.6" fill="none" stroke="#ca8a04" strokeWidth="2.0" strokeLinecap="round" />
          <polygon points="0,-19.2 -2.0,-15.4 0.2,-15.4 -0.8,-11.8 2.2,-16.0 0,-16.0" fill="#f59e0b" stroke="#713f12" strokeWidth="0.65" />
          <circle cx="-4.2" cy="-21.8" r="2.8" fill="#ef4444" stroke="#991b1b" strokeWidth="0.7" />
          <circle cx="13.2" cy="-21.8" r="2.4" fill="#ef4444" stroke="#991b1b" strokeWidth="0.7" />
          <circle cx="-5.0" cy="-22.6" r="0.75" fill="#fecaca" opacity="0.85" />
        </g>
      );

    case 'ani_conan_detective':
      return (
        <g>
          {/* Brown bangs */}
          <path
            d="M-13.6,-33.0 Q-12.5,-38.2 0,-38.2 Q12.5,-38.2 13.6,-33.0 Q8.5,-35.2 4.5,-33.0 Q0.2,-36.0 -4.2,-33.0 Q-8.8,-35.5 -13.6,-33.0 Z"
            fill="#5b3a29"
            stroke="#1c1917"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Round reflective glasses frames */}
          <circle cx="3.4" cy="-27.6" r="4.5" fill="none" stroke="#111827" strokeWidth="1.25" />
          <circle cx="11.4" cy="-27.6" r="4.3" fill="none" stroke="#111827" strokeWidth="1.25" />
          <line x1="7.7" y1="-27.8" x2="7.2" y2="-27.8" stroke="#111827" strokeWidth="1.3" />
          <line x1="-1.2" y1="-27.8" x2="-10.5" y2="-28.8" stroke="#111827" strokeWidth="1.0" />
          <circle cx="2.1" cy="-29.0" r="1.4" fill="#ffffff" opacity="0.65" />
          <circle cx="10.2" cy="-29.0" r="1.3" fill="#ffffff" opacity="0.65" />

          {/* Royal blue detective blazer */}
          <path d={TUNIC_D} fill="#1d4ed8" stroke="#172554" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M5,-20 L14.1,-20 L14.1,-18.8 C14.1,-10.8 8.6,-6.2 3,-6 C6.5,-10 6.8,-15 5,-20 Z" fill="#1e3a8a" opacity="0.52" />
          <polygon points="-4.8,-20.5 4.8,-20.5 0,-11.4" fill="#f8fafc" />
          <polygon points="-9.2,-20.5 -4.8,-20.5 -0.8,-10.5 -4.8,-11.8" fill="#2563eb" stroke="#172554" strokeWidth="0.75" />
          <polygon points="9.2,-20.5 4.8,-20.5 0.8,-10.5 4.8,-11.8" fill="#2563eb" stroke="#172554" strokeWidth="0.75" />
          {/* Iconic crimson voice-changer bowtie */}
          <polygon points="0,-18.6 -6.0,-20.8 -5.8,-15.6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.85" strokeLinejoin="round" />
          <polygon points="0,-18.6 6.0,-20.8 5.8,-15.6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.85" strokeLinejoin="round" />
          <rect x="-1.5" y="-19.8" width="3.0" height="3.0" rx="0.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.7" />
          <circle cx="-3.0" cy="-10.0" r="1.1" fill="#facc15" stroke="#92400e" strokeWidth="0.55" />
          <circle cx="3.0" cy="-10.0" r="1.1" fill="#facc15" stroke="#92400e" strokeWidth="0.55" />
          <polygon points="5.8,-14.2 9.6,-14.8 9.2,-12.8 5.8,-12.8" fill="#f8fafc" />
          <path d="M-12.2,-7.8 Q0,-4.6 12.2,-7.8 L11.6,-5.8 Q0,-3.6 -11.6,-5.8 Z" fill="#64748b" />
        </g>
      );

    case 'ani_cooking_master':
      return (
        <g>
          {/* Spiky near-black front bangs */}
          <path
            d="M-13.6,-33.2 Q-12.5,-38.4 0,-38.4 Q12.5,-38.4 13.6,-33.2 Q9.2,-35.5 5.2,-33.2 Q1.5,-36.2 -2.5,-33.0 Q-7.2,-35.6 -13.6,-33.2 Z"
            fill="#36241d"
            stroke="#111827"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Signature red forehead headband */}
          <path
            d="M-14.3,-33.8 Q0,-35.8 14.3,-33.8 L14.1,-31.1 Q0,-33.1 -14.1,-31.1 Z"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path d="M-10.5,-33.2 Q0,-34.6 10.5,-33.2" fill="none" stroke="#fca5a5" strokeWidth="0.75" opacity="0.65" />

          {/* Canon crisp WHITE Chinese chef tunic (白底紅邊特級廚師服) */}
          <path d={TUNIC_D} fill="#f8fafc" stroke="#334155" strokeWidth="1.9" strokeLinejoin="round" />
          {/* Red lower hem / baggy trousers peeking beneath tunic */}
          <path d="M-13.4,-7.8 Q0,-4.6 13.4,-7.8 L12.2,-1.6 Q0,1.0 -12.2,-1.6 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.1" strokeLinejoin="round" />
          {/* Red Mandarin stand collar with subtle yellow trim */}
          <path d="M-11.2,-20.8 Q0,-18.2 11.2,-20.8 L9.8,-17.3 Q0,-14.9 -9.8,-17.3 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.95" />
          <path d="M-9.5,-17.4 Q0,-15.3 9.5,-17.4" fill="none" stroke="#facc15" strokeWidth="0.65" opacity="0.9" />
          {/* Traditional Chinese diagonal RED-trimmed front overlap & gold frog clasps */}
          <path d="M0.8,-17.9 L8.5,-14.7 L8.5,-9.8" fill="none" stroke="#dc2626" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="3.2" y1="-16.7" x2="6.2" y2="-15.5" stroke="#facc15" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="6.4" cy="-15.4" r="0.9" fill="#facc15" stroke="#b45309" strokeWidth="0.45" />
          <line x1="5.6" y1="-13.6" x2="8.4" y2="-13.6" stroke="#facc15" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="8.6" cy="-13.6" r="0.9" fill="#facc15" stroke="#b45309" strokeWidth="0.45" />
          <line x1="5.6" y1="-11.4" x2="8.4" y2="-11.4" stroke="#facc15" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="8.6" cy="-11.4" r="0.9" fill="#facc15" stroke="#b45309" strokeWidth="0.45" />

          {/* Red waist sash with yellow decorative stripe & knotted ribbon tail */}
          <path d="M-13.8,-10.2 Q0,-7.2 13.8,-10.2 L13.2,-7.5 Q0,-4.5 -13.2,-7.5 Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="0.9" />
          <path d="M-12.6,-8.8 Q0,-6.0 12.6,-8.8" fill="none" stroke="#facc15" strokeWidth="0.85" opacity="0.95" />
          <circle cx="5.5" cy="-7.4" r="1.7" fill="#facc15" stroke="#92400e" strokeWidth="0.7" />
          <polygon points="4.8,-6.2 3.2,-3.4 5.4,-4.1" fill="#b91c1c" />
          <polygon points="6.2,-6.2 8.2,-3.7 6.4,-3.9" fill="#dc2626" />

          {/* Light-blue armband ribbon + Green dragon-ringed white medallion + crisp RED 「特」 */}
          <rect x="-13.8" y="-16.3" width="13.6" height="4.6" rx="1.5" fill="#38bdf8" stroke="#0369a1" strokeWidth="0.9" />
          <circle cx="-7.0" cy="-14.0" r="5.45" fill="#16a34a" stroke="#14532d" strokeWidth="1.05" />
          <circle cx="-7.0" cy="-14.0" r="4.25" fill="#fefce8" stroke="#4ade80" strokeWidth="0.7" />
          <circle cx="-7.0" cy="-18.85" r="0.75" fill="#86efac" />
          <circle cx="-2.15" cy="-14.0" r="0.65" fill="#86efac" />
          <circle cx="-7.0" cy="-9.15" r="0.65" fill="#86efac" />
          <circle cx="-11.85" cy="-14.0" r="0.65" fill="#86efac" />
          <g stroke="#dc2626" strokeWidth="0.98" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {/* Left radical 牜 */}
            <line x1="-9.6" y1="-16.1" x2="-10.0" y2="-14.6" />
            <line x1="-9.7" y1="-15.1" x2="-7.9" y2="-15.1" />
            <line x1="-8.7" y1="-16.6" x2="-8.7" y2="-11.4" />
            <line x1="-9.9" y1="-13.1" x2="-7.7" y2="-13.9" />
            {/* Right radical 寺 */}
            <line x1="-6.8" y1="-15.7" x2="-4.3" y2="-15.7" />
            <line x1="-5.55" y1="-16.6" x2="-5.55" y2="-14.5" />
            <line x1="-7.1" y1="-14.5" x2="-4.0" y2="-14.5" />
            <line x1="-7.0" y1="-13.2" x2="-4.1" y2="-13.2" />
            <polyline points="-4.9,-14.4 -4.9,-11.5 -5.8,-11.8" />
          </g>
          <circle cx="-6.35" cy="-12.25" r="0.45" fill="#dc2626" />
        </g>
      );

    default:
      return null;
  }
};

/**
 * Full mini-crewmate preview wearing a specific anime outfit.
 * Used in Wardrobe cards, Gachapon reveal, and Gachapon showcase catalog.
 */
export const OutfitCardPreview: React.FC<{
  outfitId: string;
  size?: number;
  locked?: boolean;
  className?: string;
}> = ({ outfitId, size = 56, locked = false, className = '' }) => {
  const outfit = getAnimeOutfitById(outfitId);
  if (!outfit) return null;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-26 -46 52 54"
      fill="none"
      className={`overflow-visible ${locked ? 'opacity-65 saturate-[0.65]' : ''} ${className}`}
      aria-hidden="true"
    >
      {/* Back layer (hair, capes, dual swords, staff, shoulder pylons, scrolls) */}
      {renderOutfitBackSvg(outfitId)}

      {/* Ground shadow */}
      <ellipse cx="0" cy="2" rx="13" ry="3.4" fill="#0f172a" opacity="0.2" />

      {/* Backpack */}
      <rect
        x="-19.5"
        y="-27"
        width="6.5"
        height="14"
        rx="3.2"
        fill="#cbd5e1"
        stroke="#1c1917"
        strokeWidth="1.9"
      />

      {/* Legs */}
      <rect x="-10" y="-10" width="7.2" height="10" rx="3.4" fill="#94a3b8" stroke="#1c1917" strokeWidth="1.8" />
      <rect x="2.8" y="-10" width="7.2" height="10" rx="3.4" fill="#94a3b8" stroke="#1c1917" strokeWidth="1.8" />

      {/* Capsule torso */}
      <rect
        x="-14.5"
        y="-37.5"
        width="29"
        height="32"
        rx="13.5"
        fill="#e2e8f0"
        stroke="#1c1917"
        strokeWidth="2.0"
      />

      {/* Front anime outfit overlay (uniform, capelet, collar, bangs, straw hat, headband, earrings) */}
      {renderOutfitFrontSvg(outfitId)}

      {/* Crewmate visor (drawn cleanly over brow line for crisp face visibility) */}
      <rect
        x="-1.2"
        y="-32.8"
        width="17.2"
        height="10.4"
        rx="5.2"
        fill="#93c5fd"
        stroke="#1c1917"
        strokeWidth="1.9"
      />
      <rect x="2.2" y="-30.8" width="10.2" height="3.2" rx="1.6" fill="#e0f2fe" opacity="0.92" />
    </svg>
  );
};

/**
 * Wardrobe mirror overlay layers anchored identically to the CrewmateBody torso box.
 * Both share viewBox="-26 -46 52 54" so hair, hats, headbands, earrings, capes & weapons align pixel-exact.
 */
export const CrewmateOutfitBackLayer: React.FC<{ outfitId?: string | null }> = ({
  outfitId,
}) => {
  if (!outfitId || !getAnimeOutfitById(outfitId)) return null;
  return (
    <svg
      viewBox="-26 -46 52 54"
      fill="none"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute -left-[40%] -top-[27%] z-[-1] h-[169%] w-[180%] overflow-visible"
      aria-hidden="true"
    >
      {renderOutfitBackSvg(outfitId)}
    </svg>
  );
};

export const CrewmateOutfitFrontLayer: React.FC<{ outfitId?: string | null }> = ({
  outfitId,
}) => {
  if (!outfitId || !getAnimeOutfitById(outfitId)) return null;
  return (
    <svg
      viewBox="-26 -46 52 54"
      fill="none"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute -left-[40%] -top-[27%] z-10 h-[169%] w-[180%] overflow-visible"
      aria-hidden="true"
    >
      {renderOutfitFrontSvg(outfitId)}
    </svg>
  );
};
