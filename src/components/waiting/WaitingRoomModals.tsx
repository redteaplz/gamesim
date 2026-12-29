import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, LogOut } from 'lucide-react';
import type { PlayerState } from '../../platform/types';
import { CrewmateBody } from '../CrewmateAvatar';

interface LeaveConfirmModalProps {
  open: boolean;
  isLeaving: boolean;
  roomCode: string;
  realPlayersCount: number;
  otherRealPlayersCount: number;
  isHost: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const LeaveConfirmModal: React.FC<LeaveConfirmModalProps> = ({
  open,
  isLeaving,
  roomCode,
  realPlayersCount,
  otherRealPlayersCount,
  isHost,
  onCancel,
  onConfirm,
}) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[110] flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
        onClick={() => {
          if (!isLeaving) onCancel();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 6 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-6 text-center shadow-2xl"
        >
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/80">
            <LogOut className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-black text-stone-900">
            確定要離開大廳嗎？
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-stone-500">
            {realPlayersCount <= 1
              ? `你是房內最後一位玩家，離開後房間（${roomCode}）將會關閉。`
              : isHost && otherRealPlayersCount > 0
                ? '你是房主，離開後房主權限將自動轉移給其他玩家。'
                : `離開後仍可透過房號 ${roomCode} 或邀請網址重新加入。`}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isLeaving}
              onClick={onCancel}
              className="rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-extrabold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
            >
              取消
            </button>
            <button
              type="button"
              disabled={isLeaving}
              onClick={onConfirm}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-rose-500 px-4 py-3 text-sm font-black text-white shadow-md shadow-rose-200 transition hover:bg-rose-600 active:scale-[0.98] disabled:opacity-60"
            >
              {isLeaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  離開中...
                </>
              ) : (
                '確定離開'
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

interface KickConfirmModalProps {
  kickTarget: PlayerState | null;
  isKicking: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const KickConfirmModal: React.FC<KickConfirmModalProps> = ({
  kickTarget,
  isKicking,
  onCancel,
  onConfirm,
}) => (
  <AnimatePresence>
    {kickTarget && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[115] flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
        onClick={() => {
          if (!isKicking) onCancel();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 6 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-6 text-center shadow-2xl"
        >
          <div className="mx-auto mb-3 flex h-24 w-24 items-end justify-center rounded-3xl bg-gradient-to-b from-rose-50 via-amber-50/70 to-stone-100 pb-2 ring-1 ring-rose-200/70">
            <div
              className={
                kickTarget.online === false ? 'opacity-50 grayscale-[45%]' : ''
              }
            >
              <CrewmateBody
                color={kickTarget.color}
                hat={kickTarget.hat}
                seed={kickTarget.id}
                facing="right"
                sitting={
                  typeof kickTarget.pos?.c === 'number' &&
                  kickTarget.pos.c >= 0 &&
                  kickTarget.online !== false
                }
                size="stage"
              />
            </div>
          </div>

          <h3 className="text-lg font-black text-stone-900">
            確定要剔除「{kickTarget.name}」嗎？
          </h3>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                kickTarget.online === false
                  ? 'bg-stone-200 text-stone-600'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  kickTarget.online === false
                    ? 'bg-stone-500'
                    : 'bg-emerald-500'
                }`}
              />
              {kickTarget.online === false ? '離線中' : '在線'}
            </span>
            {kickTarget.ready && kickTarget.online !== false && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                已準備
              </span>
            )}
            {kickTarget.isBot && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                🤖 模擬玩家
              </span>
            )}
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-stone-500">
            確認後將立即把對方請離房間，並釋放座位與外觀顏色。
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isKicking}
              onClick={onCancel}
              className="cursor-pointer rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-extrabold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
            >
              取消
            </button>
            <button
              type="button"
              disabled={isKicking}
              onClick={onConfirm}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-rose-500 to-red-600 px-4 py-3 text-sm font-black text-white shadow-md shadow-rose-200 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
            >
              {isKicking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  剔除中...
                </>
              ) : (
                <>💥 確認剔除</>
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
