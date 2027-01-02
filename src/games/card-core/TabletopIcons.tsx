import React from 'react';
import {
  BookOpen,
  Coins,
  Eye,
  Flame,
  HelpCircle,
  Search,
  Shield,
  Sparkles,
  Swords,
  UserCheck,
  Volume2,
} from 'lucide-react';
import type { NinjaCardType } from '../night-of-the-ninja/types';

interface IconProps {
  className?: string;
}

const svgProps = (className: string) => ({
  className,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
});

export const LotusCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M12 4c2.4 3.4 2.8 6.8 0 11-2.8-4.2-2.4-7.6 0-11z" />
    <path d="M12 15c-3.8-1-6.5-3.4-7.5-7 3.4.3 5.9 2.2 7.5 7z" />
    <path d="M12 15c3.8-1 6.5-3.4 7.5-7-3.4.3-5.9 2.2-7.5 7z" />
    <path d="M6 18.5c2-1 4-1.5 6-1.5s4 .5 6 1.5" />
  </svg>
);

export const CraneCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M4 15l5.5-2.5L13 6l2.5 5 4.5-1-3.5 3.5L12 18l-2-3.5z" />
    <path d="M9.5 12.5L6 8" />
  </svg>
);

export const ShurikenCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" />
    <circle cx="12" cy="12" r="2.2" />
  </svg>
);

export const MaskCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M5 7.5C7 5.5 17 5.5 19 7.5v5c0 4-3 6.5-7 7.5-4-1-7-3.5-7-7.5z" />
    <path d="M9 11.5h2" />
    <path d="M13 11.5h2" />
    <path d="M9.5 15.5c1.5 1 3.5 1 5 0" />
  </svg>
);

export const SmokeCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M6 14a3.5 3.5 0 01.7-6.9A4.8 4.8 0 0116 6.2 3.6 3.6 0 0118.2 13H6z" />
    <path d="M8 17h8" />
    <path d="M10 20h4" />
  </svg>
);

export const BladeCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M19.5 4.5L9 15" />
    <path d="M14.5 9.5l4-4" />
    <path d="M6.5 12.5l5 5" />
    <path d="M4 20l4.5-4.5" />
  </svg>
);

export const WolfCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M5 4l4 4h6l4-4-1 8-6 8-6-8z" />
    <circle cx="9.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="14.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
    <path d="M10.5 16l1.5 1 1.5-1" />
  </svg>
);

export const JesterCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M4 17h16" />
    <path d="M5 17l1.5-8 4 4L12 5l1.5 8 4-4L19 17" />
    <circle cx="6.5" cy="7.5" r="1" />
    <circle cx="12" cy="3.8" r="1" />
    <circle cx="17.5" cy="7.5" r="1" />
  </svg>
);

export const CoffinCrest: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <path d="M8 3.5h8l2.5 5.5L15 20.5H9L5.5 9z" />
    <path d="M12 7v8M9.5 10h5" />
  </svg>
);

export const WireCuttersIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...svgProps(className)}>
    <circle cx="6.5" cy="7" r="2.5" />
    <circle cx="6.5" cy="17" r="2.5" />
    <path d="M8.5 8.5L20 18" />
    <path d="M8.5 15.5L20 6" />
  </svg>
);

export const renderNinjaCardIcon = (
  type: NinjaCardType,
  className = 'h-5 w-5'
): React.ReactNode => {
  switch (type) {
    case 'spy':
      return <Search className={className} />;
    case 'mystic':
      return <Eye className={className} />;
    case 'shinobi':
      return <Swords className={className} />;
    case 'blind_assassin':
      return <BladeCrest className={className} />;
    case 'gravedigger':
      return <CoffinCrest className={className} />;
    case 'shapeshifter':
      return <MaskCrest className={className} />;
    case 'troublemaker':
      return <Volume2 className={className} />;
    case 'spirit_merchant':
      return <Coins className={className} />;
    case 'thief':
      return <SmokeCrest className={className} />;
    case 'judge':
      return <BookOpen className={className} />;
    case 'mirror_monk':
      return <Sparkles className={className} />;
    case 'martyr':
      return <Flame className={className} />;
    case 'mastermind':
      return <UserCheck className={className} />;
    default:
      return <HelpCircle className={className} />;
  }
};

export const renderHouseIcon = (
  house: 'lotus' | 'crane' | 'ronin' | null | undefined,
  className = 'h-4 w-4'
): React.ReactNode => {
  if (house === 'lotus') return <LotusCrest className={className} />;
  if (house === 'crane') return <CraneCrest className={className} />;
  if (house === 'ronin') return <ShurikenCrest className={className} />;
  return <HelpCircle className={className} />;
};

export const renderWerewolfRoleIcon = (
  roleId: string,
  className = 'h-5 w-5'
): React.ReactNode => {
  switch (roleId) {
    case 'werewolf':
      return <WolfCrest className={className} />;
    case 'seer':
      return <Eye className={className} />;
    case 'robber':
      return <MaskCrest className={className} />;
    case 'troublemaker':
      return <JesterCrest className={className} />;
    case 'drunk':
      return <Flame className={className} />;
    case 'insomniac':
      return <Search className={className} />;
    case 'tanner':
      return <BladeCrest className={className} />;
    case 'hunter':
      return <Swords className={className} />;
    case 'minion':
      return <ShurikenCrest className={className} />;
    case 'mason':
      return <UserCheck className={className} />;
    case 'villager':
    default:
      return <Shield className={className} />;
  }
};
