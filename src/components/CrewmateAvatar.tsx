import React from 'react';
import { motion } from 'framer-motion';
import { getHatOption, getSuitColor } from '../platform/utils';
import { getHatGraphic } from './HatGraphic';
import {
  CrewmateOutfitBackLayer,
  CrewmateOutfitFrontLayer,
} from './OutfitGraphic';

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

  const graphic = getHatGraphic(hat);
  if (graphic) {
    return (
      <div
        style={baseStyle}
        className={`pointer-events-none absolute ${graphic.topClass} left-1/2 z-20 -translate-x-1/2`}
      >
        {graphic.svg}
      </div>
    );
  }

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
};

interface CrewmateBodyProps {
  color?: string;
  hat?: string | null;
  outfit?: string | null;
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
  outfit = null,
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
        className="relative z-10 transition-transform duration-200"
        style={{
          transformOrigin: 'bottom center',
          transform: sitting ? 'scaleX(1.08) scaleY(0.86)' : 'scale(1)',
        }}
      >
        {/* Back outfit layer (hair, capes, dual swords, staff, shoulder pylons, scrolls) */}
        {outfit && <CrewmateOutfitBackLayer outfitId={outfit} />}

        {/* Front outfit layer (uniform, capelet, collar, bangs, straw hat, headband, earrings) */}
        {outfit && <CrewmateOutfitFrontLayer outfitId={outfit} />}

        <div
          className={`relative flex items-center justify-center border-stone-900/85 shadow-sm ${torsoClass}`}
          style={{
            background: `linear-gradient(155deg, ${suit.body} 55%, ${suit.shade} 100%)`,
          }}
        >
          {/* Classic Glossy Sky-Blue Glass Visor (hidden on pure back-facing seats) */}
          {!isFacingAway && (
            <div
              className={`relative z-20 overflow-hidden border-stone-900/75 bg-gradient-to-b from-sky-200 via-cyan-300 to-sky-500 shadow-inner transition-transform duration-200 ${visorClass}`}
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
