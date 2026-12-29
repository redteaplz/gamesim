import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { IngredientIcon } from './IngredientIcon';
import type { HotpotIngredientDef } from './hotpotData';

export interface HotpotLogEntry {
  id: string;
  playerName: string;
  ingredient: HotpotIngredientDef;
  at: number;
}

export const HotpotToastStack: React.FC<{ logs: HotpotLogEntry[] }> = ({ logs }) => {
  const recent = logs.slice(0, 3);
  if (recent.length === 0) return null;
  return (
    <div
      className="pointer-events-none absolute left-1/2 top-[34%] flex -translate-x-1/2 flex-col items-center gap-1"
      style={{ zIndex: 325 }}
    >
      <AnimatePresence>
        {recent.map((entry) => {
          const isMine = entry.ingredient.tier === 'mine';
          const isDream = entry.ingredient.tier === 'dream';
          return (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.92 }}
              transition={{ duration: 0.22 }}
              className={`whitespace-nowrap rounded-full border px-3 py-0.5 text-[10px] font-black shadow-md sm:text-xs ${
                isMine
                  ? 'border-rose-200 bg-rose-700 text-white ring-2 ring-rose-300/80'
                  : isDream
                    ? 'border-amber-200 bg-gradient-to-r from-amber-500 to-rose-500 text-white ring-2 ring-amber-200/80'
                    : 'border-amber-200/80 bg-stone-950/85 text-amber-100'
              }`}
            >
              {isMine ? '💣 ' : isDream ? '🌟 ' : '🍲 '}
              {entry.playerName} 丟進了{' '}
              <IngredientIcon
                id={entry.ingredient.id}
                emoji={entry.ingredient.emoji}
              />{' '}
              {entry.ingredient.name}
              {isMine ? '（鍋底清空！）' : '！'}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
