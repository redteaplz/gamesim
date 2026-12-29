import React from 'react';
import { getHatOption } from '../platform/utils';
import { getHatGraphic } from './HatGraphic';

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
