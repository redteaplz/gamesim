import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Sparkles, X } from 'lucide-react';
import { getSuitColor, sfx } from '../platform/utils';

export interface WishLanternItem {
  id: string;
  uid: string;
  name: string;
  text: string;
  color?: string;
  at: number;
}

interface WishWallModalProps {
  open: boolean;
  wishes: WishLanternItem[];
  submitting: boolean;
  onSubmit: (text: string) => Promise<void>;
  onClose: () => void;
}

const PRESET_WISHES = [
  '2027 財富自由 💰',
  '身體健康平平安安 ✨',
  '桃花朵朵開早日脫單 💖',
  '抽卡歐氣爆棚！',
  '今年一定準時下班！',
  '出國玩到爽 ✈️',
];

export const WishWallModal: React.FC<WishWallModalProps> = ({
  open,
  wishes,
  submitting,
  onSubmit,
  onClose,
}) => {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const handleSend = async (raw?: string) => {
    const trimmed = (raw ?? text).trim().slice(0, 40);
    if (!trimmed) {
      setError('寫下一句 2027 新年願望吧！');
      return;
    }
    setError('');
    try {
      await onSubmit(trimmed);
      setText('');
      sfx.giftStar();
    } catch {
      setError('送出失敗，請稍後再試');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-stone-950/70 p-3 backdrop-blur-xs sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#1e1530] via-[#2c1934] to-[#1a1126] text-amber-50 shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-amber-300/20 px-5 py-3.5">
              <div>
                <h2 className="flex items-center gap-2 text-base font-black text-amber-200 sm:text-lg">
                  <span>🏮</span> 2027 天燈許願牆
                </h2>
                <p className="text-[11px] font-semibold text-amber-100/70">
                  寫下今年最想實現的願望，和大家一起放天燈（{wishes.length} 盞）
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉許願牆"
                className="cursor-pointer rounded-2xl border border-white/15 bg-white/10 p-2 text-amber-100 transition hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Wishing Feed */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
              {wishes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-amber-300/30 bg-white/5 px-4 py-8 text-center text-xs font-bold text-amber-100/70">
                  <Sparkles className="mx-auto mb-2 h-6 w-6 text-amber-300" />
                  還沒有天燈升空，快來放第一盞 2027 願望天燈！
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {wishes.map((w, idx) => {
                    const suit = getSuitColor(w.color, w.uid);
                    return (
                      <motion.div
                        key={w.id}
                        initial={{ opacity: 0, y: 12, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ delay: Math.min(idx * 0.03, 0.25) }}
                        className="relative overflow-hidden rounded-2xl border border-amber-300/40 bg-gradient-to-br from-amber-500/20 via-rose-500/15 to-amber-300/10 p-3 shadow-sm"
                      >
                        <div className="mb-1 flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/40"
                            style={{ backgroundColor: suit.body }}
                          />
                          <span className="truncate text-[11px] font-black text-amber-200">
                            {w.name}
                          </span>
                          <span className="ml-auto text-xs">🏮</span>
                        </div>
                        <p className="break-words text-xs font-bold leading-relaxed text-amber-50">
                          {w.text}
                        </p>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Composer */}
            <div className="shrink-0 space-y-2 border-t border-amber-300/20 bg-black/25 p-4">
              <div className="flex flex-wrap gap-1.5">
                {PRESET_WISHES.map((pw) => (
                  <button
                    key={pw}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSend(pw)}
                    className="cursor-pointer rounded-full border border-amber-300/35 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-100 transition hover:bg-amber-400/25 active:scale-95 disabled:opacity-50"
                  >
                    {pw}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !submitting) {
                      void handleSend();
                    }
                  }}
                  placeholder="輸入你的 2027 願望（最多 40 字）..."
                  className="min-w-0 flex-1 rounded-2xl border border-amber-300/35 bg-white/10 px-3.5 py-2 text-xs font-bold text-white placeholder-amber-100/45 outline-none focus:border-amber-300"
                />
                <button
                  type="button"
                  disabled={submitting || !text.trim()}
                  onClick={() => void handleSend()}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 px-4 py-2 text-xs font-black text-stone-950 shadow-md transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  放天燈
                </button>
              </div>
              {error && (
                <p className="text-[11px] font-bold text-rose-300">{error}</p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
