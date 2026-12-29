import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { HelpCircle, X } from 'lucide-react';

interface RuleGuideModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  accentClass?: string;
  children: React.ReactNode;
}

export const RuleGuideButton: React.FC<{
  onClick: () => void;
  title?: string;
}> = ({ onClick, title = '規則速查卡' }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    aria-label={title}
    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-black text-stone-700 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900 active:scale-95"
  >
    <HelpCircle className="h-3.5 w-3.5 shrink-0" />
    <span className="hidden sm:inline">規則</span>
  </button>
);

export const RuleGuideModal: React.FC<RuleGuideModalProps> = ({
  open,
  onClose,
  title,
  accentClass = 'from-stone-900 to-stone-800',
  children,
}) => {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[150] flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
          >
            <div className={`flex items-center justify-between bg-gradient-to-r px-5 py-3.5 text-white ${accentClass}`}>
              <h3 className="flex items-center gap-2 text-sm font-black sm:text-base">
                <HelpCircle className="h-4 w-4" />
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉規則速查卡"
                className="cursor-pointer rounded-full p-1 text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4 text-xs leading-relaxed text-stone-700 sm:text-[13px]">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
