import { useState } from 'react';
import { Palette } from 'lucide-react';
import {
  loadUiScheme,
  saveUiScheme,
  UI_SCHEME_OPTIONS,
  type UiScheme,
} from '../platform/uiScheme';

/** Compact 3-way UI color scheme switcher (經典 / 淺色 / 深色). Only affects UI chrome. */
export function UiSchemeToggle({ className = '' }: { className?: string }) {
  const [scheme, setScheme] = useState<UiScheme>(() => loadUiScheme());

  return (
    <div
      role="radiogroup"
      aria-label="介面配色"
      className={`inline-flex items-center gap-0.5 rounded-full bg-white/90 p-0.5 text-[10px] font-black shadow-sm ring-1 ring-stone-200/80 backdrop-blur sm:text-xs ${className}`}
    >
      <Palette className="mx-1 h-3 w-3 text-stone-400 sm:h-3.5 sm:w-3.5" aria-hidden />
      {UI_SCHEME_OPTIONS.map((opt) => {
        const active = opt.id === scheme;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              setScheme(opt.id);
              saveUiScheme(opt.id);
            }}
            className={`cursor-pointer rounded-full px-2 py-0.5 transition sm:px-2.5 sm:py-1 ${
              active
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
