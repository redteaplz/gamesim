import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { sfx } from '../platform/utils';
import {
  pickRandomBlessing,
  pickRandomCaution,
  pickRandomFortune,
  type FortuneOutcomeDef,
} from './newYearDecorData';

export interface FortuneDrawResult {
  fortune: FortuneOutcomeDef;
  subText: string;
}

interface NewYearFortuneModalProps {
  open: boolean;
  cooldownRemainSec: number;
  onClose: () => void;
  onDrawCommit: (result: FortuneDrawResult) => void;
}

type FortuneStage = 'idle' | 'shaking' | 'pulling' | 'reveal';

/** Japanese Shrine wooden hexagonal omikuji box (おみくじ箱) SVG */
function ShrineOmikujiBoxSvg({
  stickPullProgress,
}: {
  stickPullProgress: boolean;
}) {
  return (
    <svg
      viewBox="0 0 180 220"
      className="mx-auto h-44 w-36 select-none drop-shadow-[0_12px_20px_rgba(120,53,15,0.28)]"
      aria-hidden
    >
      <defs>
        <linearGradient id="omiWoodMain" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9a5b25" />
          <stop offset="32%" stopColor="#c98541" />
          <stop offset="52%" stopColor="#d99a52" />
          <stop offset="78%" stopColor="#a86428" />
          <stop offset="100%" stopColor="#7c4317" />
        </linearGradient>
        <linearGradient id="omiGold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="50%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="omiStick" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#f5deb3" />
          <stop offset="60%" stopColor="#fef3c7" />
          <stop offset="100%" stopColor="#d4b483" />
        </linearGradient>
      </defs>

      {/* Bamboo fortune stick sliding out from top hole */}
      <motion.g
        initial={false}
        animate={
          stickPullProgress
            ? { y: -56, opacity: 1, rotate: -6 }
            : { y: 12, opacity: 0, rotate: 0 }
        }
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '90px 80px' }}
      >
        <rect
          x="84"
          y="46"
          width="12"
          height="78"
          rx="2.5"
          fill="url(#omiStick)"
          stroke="#78350f"
          strokeWidth="1.6"
        />
        {/* Vermilion tip mark on bamboo stick */}
        <path d="M84 48.5a2.5 2.5 0 0 1 2.5-2.5h7a2.5 2.5 0 0 1 2.5 2.5V60H84Z" fill="#dc2626" />
        <text
          x="90"
          y="82"
          textAnchor="middle"
          fontSize="9"
          fontWeight="900"
          fill="#78350f"
          style={{ writingMode: 'vertical-rl' }}
        >
          御神籤
        </text>
      </motion.g>

      {/* Shimenawa-inspired red decorative cord & knot */}
      <path
        d="M52 146 Q90 158 128 146"
        fill="none"
        stroke="#dc2626"
        strokeWidth="4.5"
        strokeLinecap="round"
      />

      {/* Main hexagonal wooden body */}
      <path
        d="M42 74 L60 66 L120 66 L138 74 L138 192 L120 202 L60 202 L42 192 Z"
        fill="url(#omiWoodMain)"
        stroke="#5c2d0c"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Facet shading lines */}
      <line x1="60" y1="66" x2="60" y2="202" stroke="#5c2d0c" strokeOpacity="0.45" strokeWidth="1.6" />
      <line x1="120" y1="66" x2="120" y2="202" stroke="#5c2d0c" strokeOpacity="0.45" strokeWidth="1.6" />

      {/* Top cap rim */}
      <path
        d="M38 72 L58 60 L122 60 L142 72 L122 82 L58 82 Z"
        fill="#a86428"
        stroke="#5c2d0c"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Dark top dispensing hole */}
      <ellipse cx="90" cy="70" rx="10" ry="4.5" fill="#2e1605" stroke="#5c2d0c" strokeWidth="1.4" />

      {/* Gold brass corner bands */}
      <path d="M42 92 L60 87 L120 87 L138 92 L138 100 L120 95 L60 95 L42 100 Z" fill="url(#omiGold)" stroke="#78350f" strokeWidth="1.4" />
      <path d="M42 174 L60 179 L120 179 L138 174 L138 182 L120 187 L60 187 L42 182 Z" fill="url(#omiGold)" stroke="#78350f" strokeWidth="1.4" />

      {/* Front paper plaque with 御神籤 */}
      <rect
        x="72"
        y="104"
        width="36"
        height="68"
        rx="4"
        fill="#fffaf0"
        stroke="#b91c1c"
        strokeWidth="2"
      />
      <rect
        x="75"
        y="107"
        width="30"
        height="62"
        rx="2.5"
        fill="none"
        stroke="#d97706"
        strokeWidth="0.9"
        strokeOpacity="0.65"
      />
      <text
        x="90"
        y="138"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="16"
        fontWeight="900"
        fill="#991b1b"
        style={{ writingMode: 'vertical-rl', letterSpacing: '0.18em' }}
      >
        御神籤
      </text>

      {/* Red tassel hanging down front-right */}
      <path d="M128 146 L133 166" stroke="#dc2626" strokeWidth="3" strokeLinecap="round" />
      <circle cx="133" cy="166" r="4" fill="#fbbf24" stroke="#b45309" strokeWidth="1" />
      <path d="M129 170 L137 170 L139 190 L127 190 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
    </svg>
  );
}

function getFortuneStyle(fortuneId: string) {
  if (fortuneId === 'fortune_daji') {
    return {
      headerBg: 'from-amber-500 via-red-600 to-rose-600',
      stripBorder: 'border-amber-400',
      stampBg: 'bg-red-600 text-amber-50 ring-amber-300',
      calloutBg: 'bg-amber-50 border-amber-300 text-amber-950',
      accentText: 'text-red-700',
      icon: '🧧',
    };
  }
  if (fortuneId === 'fortune_great_bad') {
    return {
      headerBg: 'from-purple-900 via-stone-900 to-rose-950',
      stripBorder: 'border-rose-400',
      stampBg: 'bg-stone-900 text-rose-200 ring-rose-400',
      calloutBg: 'bg-rose-50 border-rose-300 text-rose-950',
      accentText: 'text-rose-800',
      icon: '😈',
    };
  }
  if (fortuneId === 'fortune_bad') {
    return {
      headerBg: 'from-sky-600 via-slate-700 to-indigo-700',
      stripBorder: 'border-sky-300',
      stampBg: 'bg-sky-700 text-white ring-sky-200',
      calloutBg: 'bg-sky-50 border-sky-200 text-sky-950',
      accentText: 'text-sky-800',
      icon: '🎐',
    };
  }
  return {
    headerBg: 'from-violet-500 via-fuchsia-500 to-rose-500',
    stripBorder: 'border-violet-300',
    stampBg: 'bg-violet-600 text-white ring-violet-200',
    calloutBg: 'bg-violet-50 border-violet-200 text-violet-950',
    accentText: 'text-violet-800',
    icon: '🌸',
  };
}

export const NewYearFortuneModal: React.FC<NewYearFortuneModalProps> = ({
  open,
  cooldownRemainSec,
  onClose,
  onDrawCommit,
}) => {
  const [stage, setStage] = useState<FortuneStage>('idle');
  const [result, setResult] = useState<FortuneDrawResult | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    if (!open) {
      clearTimers();
      setStage('idle');
      setResult(null);
    }
    return () => clearTimers();
  }, [open]);

  const handleStartDraw = () => {
    if (stage !== 'idle' || cooldownRemainSec > 0) return;
    clearTimers();

    const fortune = pickRandomFortune();
    const subText =
      fortune.id === 'fortune_lucky'
        ? pickRandomBlessing()
        : fortune.id === 'fortune_bad'
          ? pickRandomCaution()
          : fortune.bubbleHint;

    const drawResult: FortuneDrawResult = { fortune, subText };
    setResult(drawResult);
    setStage('shaking');
    sfx.click();

    // Crisp wooden stick rattling ticks during shrine box shake
    for (const ms of [260, 520, 780, 1060]) {
      timersRef.current.push(
        window.setTimeout(() => sfx.click(), ms)
      );
    }

    // Bamboo stick slides out from box
    timersRef.current.push(
      window.setTimeout(() => {
        setStage('pulling');
        sfx.ready();
      }, 1350)
    );

    // Paper strip unfolds & commits fortune buff/effect
    timersRef.current.push(
      window.setTimeout(() => {
        setStage('reveal');
        if (fortune.id === 'fortune_daji') sfx.giftStar();
        else if (fortune.id === 'fortune_great_bad') sfx.wrong();
        else sfx.powerup();
        onDrawCommit(drawResult);
      }, 2200)
    );
  };

  const canClose = stage === 'idle' || stage === 'reveal';
  const style = result ? getFortuneStyle(result.fortune.id) : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="ny-fortune-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-stone-950/65 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => {
            if (canClose) onClose();
          }}
        >
          <motion.div
            key="ny-fortune-card"
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-amber-300/70 bg-gradient-to-b from-amber-50 via-white to-rose-50/70 shadow-2xl"
          >
            {/* Torii / Shrine Top Banner */}
            <div className="relative flex items-center justify-between bg-gradient-to-r from-red-800 via-red-700 to-amber-700 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <span className="text-xl">⛩️</span>
                <div>
                  <h2 className="text-base font-black tracking-wide">神社祈福御神籤</h2>
                  <p className="text-[11px] font-semibold text-amber-100/90">
                    誠心搖動籤筒，抽出今日運勢
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={!canClose}
                onClick={onClose}
                aria-label="關閉抽籤視窗"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6">
              {stage !== 'reveal' ? (
                <div className="flex flex-col items-center">
                  {/* Shrine Box Animation Stage */}
                  <div className="relative flex h-56 w-full items-center justify-center overflow-hidden rounded-2xl border border-amber-200/80 bg-[radial-gradient(circle_at_50%_35%,rgba(254,243,199,0.95),rgba(254,215,170,0.45)_62%,rgba(255,255,255,0.6))]">
                    {/* Subtle sun rays */}
                    <div
                      className="pointer-events-none absolute inset-0 opacity-30"
                      style={{
                        background:
                          'repeating-conic-gradient(from 0deg, rgba(220,38,38,0.16) 0deg 12deg, transparent 12deg 24deg)',
                      }}
                    />

                    {/* Shake motion rings */}
                    {stage === 'shaking' && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0.2, 0.9, 0.2], scale: [0.92, 1.08, 0.92] }}
                        transition={{ duration: 0.45, repeat: Infinity }}
                        className="pointer-events-none absolute h-40 w-40 rounded-full border-2 border-dashed border-amber-500/70"
                      />
                    )}

                    {/* Pulling sparkles */}
                    {stage === 'pulling' && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: [0, 1, 0.8], scale: [0.6, 1.25, 1.1] }}
                        transition={{ duration: 0.6 }}
                        className="pointer-events-none absolute top-4 flex items-center gap-6 text-amber-500"
                      >
                        <Sparkles className="h-6 w-6" />
                        <Sparkles className="h-5 w-5" />
                      </motion.div>
                    )}

                    <motion.div
                      animate={
                        stage === 'shaking'
                          ? {
                              rotate: [0, -14, 14, -13, 13, -10, 10, 0],
                              y: [0, -10, 4, -12, 3, -6, 0],
                            }
                          : stage === 'pulling'
                            ? { rotate: 0, y: 12 }
                            : { rotate: 0, y: [0, -4, 0] }
                      }
                      transition={
                        stage === 'shaking'
                          ? { duration: 1.35, ease: 'easeInOut' }
                          : stage === 'pulling'
                            ? { duration: 0.35 }
                            : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
                      }
                      className="relative z-10"
                    >
                      <ShrineOmikujiBoxSvg stickPullProgress={stage === 'pulling'} />
                    </motion.div>
                  </div>

                  {/* Action / Status */}
                  <div className="mt-5 w-full text-center">
                    {stage === 'shaking' && (
                      <p className="text-sm font-black text-red-800 animate-pulse">
                        喀啦喀啦… 搖動籤筒祈福中...
                      </p>
                    )}
                    {stage === 'pulling' && (
                      <p className="text-sm font-black text-amber-800">
                        ✨ 籤竹出來囉！正在展開籤詩...
                      </p>
                    )}
                    {stage === 'idle' && (
                      <>
                        <p className="mb-3 text-xs font-bold text-stone-600">
                          大吉（25%）・小吉（25%）・小凶（25%）・大凶（25%）
                        </p>
                        {cooldownRemainSec > 0 ? (
                          <div className="rounded-2xl border border-stone-200 bg-stone-100 px-4 py-3 text-sm font-black text-stone-600 tabular-nums">
                            ⏳ 抽籤冷卻中，請再等 {cooldownRemainSec} 秒
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handleStartDraw}
                            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-700 via-red-600 to-amber-600 px-6 py-3.5 text-sm font-black text-white shadow-lg transition hover:brightness-105 active:scale-[0.98]"
                          >
                            <span>搖動籤筒抽籤</span>
                            <span>🎋</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ) : (
                /* Unfolding Omikuji Paper Strip Reveal */
                result &&
                style && (
                  <motion.div
                    key="fortune-reveal-slip"
                    initial={{ opacity: 0, scaleY: 0.25, y: -12 }}
                    animate={{ opacity: 1, scaleY: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                    style={{ transformOrigin: 'top center' }}
                    className="flex flex-col items-center"
                  >
                    <div
                      className={`w-full overflow-hidden rounded-2xl border-2 bg-[#fffcf5] shadow-md ${style.stripBorder}`}
                    >
                      <div className={`bg-gradient-to-r px-4 py-2 text-center text-[11px] font-black tracking-[0.35em] text-white ${style.headerBg}`}>
                        御神籤結果
                      </div>

                      <div className="flex flex-col items-center px-5 py-5 text-center">
                        {/* Vertical Traditional Stamp */}
                        <div
                          className={`inline-flex items-center gap-2 rounded-2xl px-6 py-2.5 text-3xl font-black tracking-[0.2em] shadow-md ring-2 ${style.stampBg}`}
                        >
                          <span className="text-2xl">{style.icon}</span>
                          <span>{result.fortune.name}</span>
                        </div>

                        {/* Poetic blessing / caution / advice */}
                        <p className={`mt-4 text-sm font-black leading-relaxed ${style.accentText}`}>
                          {result.subText}
                        </p>

                        {/* Buff / Debuff Effect Hint */}
                        {result.fortune.id === 'fortune_daji' && (
                          <div className={`mt-4 w-full rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold leading-relaxed ${style.calloutBg}`}>
                            <div className="font-black">✨ 福神即將跟隨在你身後（60 秒）</div>
                            <div className="mt-1">🎣 提示：<strong>釣到稀有魚類機率增加</strong>！快去花園魚池試試手氣吧！</div>
                          </div>
                        )}
                        {result.fortune.id === 'fortune_great_bad' && (
                          <div className={`mt-4 w-full rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold leading-relaxed ${style.calloutBg}`}>
                            <div className="font-black">😈 小惡魔即將跟隨在你身後（60 秒）</div>
                            <div className="mt-1">
                              🎣 釣魚會<strong>釣不到好東西</strong><br />
                              🌱 但前往菜圃<strong>採收會有意想不到的收穫</strong>！
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onClose}
                      className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-stone-900 px-5 py-3 text-sm font-black text-white shadow-md transition hover:bg-stone-800 active:scale-[0.98]"
                    >
                      收下籤詩
                    </button>
                  </motion.div>
                )
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
