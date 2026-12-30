import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Send, X } from 'lucide-react';
import type { GameChatMessage, RoomAdapter } from '../platform/types';
import { generateId, getSuitColor, sfx } from '../platform/utils';

const BALL_SIZE = 52;
const VIEWPORT_MARGIN = 12;
const DRAG_THRESHOLD_PX = 6;
const PLAZA_CHAT_LIMIT = 50;
const PLAZA_CHAT_COOLDOWN_SEC = 5;
const PREVIEW_DURATION_MS = 3800;
const POS_STORAGE_KEY = 'gamesim_ny_chat_pos_v1';

interface Point {
  x: number;
  y: number;
}

interface NewYearFloatingChatProps {
  roomCode: string;
  currentUserId: string;
  currentUserName: string;
  currentUserColor?: string;
  adapter: RoomAdapter;
  isGamePlaying?: boolean;
}

function clampPos(pos: Point): Point {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - BALL_SIZE - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - BALL_SIZE - VIEWPORT_MARGIN);
  return {
    x: Math.max(VIEWPORT_MARGIN, Math.min(maxX, Math.round(pos.x))),
    y: Math.max(VIEWPORT_MARGIN, Math.min(maxY, Math.round(pos.y))),
  };
}

function getDefaultPos(): Point {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  return clampPos({
    x: window.innerWidth - BALL_SIZE - 16,
    y: window.innerHeight - BALL_SIZE - 28,
  });
}

function loadSavedPos(): Point {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Point>;
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampPos({ x: parsed.x, y: parsed.y });
      }
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultPos();
}

function formatMsgTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const NewYearFloatingChat: React.FC<NewYearFloatingChatProps> = ({
  roomCode,
  currentUserId,
  currentUserName,
  currentUserColor,
  adapter,
  isGamePlaying = false,
}) => {
  const [pos, setPos] = useState<Point>(() => loadSavedPos());
  const [dragging, setDragging] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<GameChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [previewMsg, setPreviewMsg] = useState<GameChatMessage | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 390, h: 844 }
  );

  const openRef = useRef(open);
  const currentUserIdRef = useRef(currentUserId);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    openRef.current = open;
    if (open) {
      setUnreadCount(0);
      setPreviewMsg(null);
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
    }
  }, [open]);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  // Keep ball within viewport when window resizes or rotates
  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setPos((prev) => clampPos(prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Cleanup preview timer on unmount
  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, []);

  // Subscribe to persistent room-wide plazaChat (incremental limitToLast(50))
  useEffect(() => {
    setMessages([]);
    setUnreadCount(0);
    setPreviewMsg(null);
    if (!adapter.subscribePlazaChat || !roomCode) return;
    return adapter.subscribePlazaChat(
      roomCode,
      (list, added) => {
        setMessages(list);
        if (added && !openRef.current && added.uid !== currentUserIdRef.current) {
          setUnreadCount((c) => Math.min(999, c + 1));
          setPulseKey((k) => k + 1);
          setPreviewMsg(added);
          if (previewTimerRef.current !== null) {
            window.clearTimeout(previewTimerRef.current);
          }
          previewTimerRef.current = window.setTimeout(() => {
            previewTimerRef.current = null;
            setPreviewMsg(null);
          }, PREVIEW_DURATION_MS);
        }
      },
      PLAZA_CHAT_LIMIT
    );
  }, [adapter, roomCode]);

  // Auto-scroll only the internal message container (never pulls outer page)
  useEffect(() => {
    if (open && listScrollRef.current) {
      listScrollRef.current.scrollTop = listScrollRef.current.scrollHeight;
    }
  }, [open, messages.length]);

  // Cooldown countdown tick
  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const id = window.setInterval(() => {
      const cur = Date.now();
      setNowMs(cur);
      if (cur >= cooldownUntil) {
        window.clearInterval(id);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  useEffect(() => {
    if (!errorMsg) return;
    const t = window.setTimeout(() => setErrorMsg(null), 2800);
    return () => window.clearTimeout(t);
  }, [errorMsg]);

  const cooldownLeft = Math.max(0, Math.ceil((cooldownUntil - nowMs) / 1000));

  const persistPos = useCallback((next: Point) => {
    try {
      window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      st.moved = true;
      setDragging(true);
    }
    if (st.moved) {
      setPos(clampPos({ x: st.originX + dx, y: st.originY + dy }));
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (st.moved) {
      setDragging(false);
      const finalPos = clampPos({
        x: st.originX + (e.clientX - st.startX),
        y: st.originY + (e.clientY - st.startY),
      });
      setPos(finalPos);
      persistPos(finalPos);
    } else if (e.type === 'pointerup') {
      sfx.click();
      setOpen((prev) => !prev);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || cooldownLeft > 0) return;
    const text = draft.trim().slice(0, 80);
    if (!text || !adapter.sendPlazaChatMessage) return;

    setSending(true);
    setErrorMsg(null);
    try {
      await adapter.sendPlazaChatMessage(roomCode, generateId('pc'), {
        uid: currentUserId,
        name: (currentUserName || '玩家').slice(0, 20),
        color: currentUserColor,
        text,
      });
      const now = Date.now();
      setNowMs(now);
      setCooldownUntil(now + PLAZA_CHAT_COOLDOWN_SEC * 1000);
      setDraft('');
      sfx.click();
      inputRef.current?.focus();
    } catch {
      setErrorMsg('送出失敗，請確認網路連線或稍後再試');
    } finally {
      setSending(false);
    }
  };

  // Compute smart anchored position for the expanded chat panel
  const panelStyle = useMemo<React.CSSProperties>(() => {
    const panelW = Math.min(340, Math.max(240, viewport.w - VIEWPORT_MARGIN * 2));
    const estH = 340;
    const ballCenterX = pos.x + BALL_SIZE / 2;
    const ballCenterY = pos.y + BALL_SIZE / 2;

    let left = ballCenterX > viewport.w / 2 ? pos.x + BALL_SIZE - panelW : pos.x;
    left = Math.max(VIEWPORT_MARGIN, Math.min(viewport.w - panelW - VIEWPORT_MARGIN, left));

    const openUp = ballCenterY > viewport.h * 0.45;
    if (openUp) {
      const bottom = Math.max(
        VIEWPORT_MARGIN,
        Math.min(viewport.h - 220, viewport.h - pos.y + 10)
      );
      return {
        width: `${panelW}px`,
        left: `${Math.round(left)}px`,
        bottom: `${Math.round(bottom)}px`,
        maxHeight: `${Math.max(220, Math.min(estH + 80, pos.y - VIEWPORT_MARGIN - 10))}px`,
      };
    }

    const top = Math.max(
      VIEWPORT_MARGIN,
      Math.min(viewport.h - 220, pos.y + BALL_SIZE + 10)
    );
    return {
      width: `${panelW}px`,
      left: `${Math.round(left)}px`,
      top: `${Math.round(top)}px`,
      maxHeight: `${Math.max(220, Math.min(estH + 80, viewport.h - top - VIEWPORT_MARGIN))}px`,
    };
  }, [pos.x, pos.y, viewport.w, viewport.h]);

  const showPreviewOnLeft = pos.x + BALL_SIZE / 2 > viewport.w / 2;
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* Expanded Chat Window */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="ny-floating-chat-panel"
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 10 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={panelStyle}
            className="fixed z-[120] flex flex-col overflow-hidden rounded-2xl border border-amber-300/55 bg-stone-950/92 text-amber-50 shadow-[0_18px_45px_rgba(0,0,0,0.55)] backdrop-blur-md"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-300/25 bg-gradient-to-r from-red-950/95 via-amber-950/90 to-stone-950/95 px-3 py-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="text-sm leading-none">🎆</span>
                <span className="truncate text-xs font-black tracking-wide text-amber-200">
                  跨年聊天室
                </span>
                <span className="shrink-0 rounded-full bg-amber-300/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-100/90 tabular-nums">
                  {messages.length}
                </span>
                {isGamePlaying && (
                  <span className="shrink-0 rounded-full border border-rose-300/45 bg-rose-500/25 px-1.5 py-0.5 text-[9.5px] font-black text-rose-100">
                    請勿爆雷
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-amber-100/80 transition hover:bg-white/20 hover:text-white"
                aria-label="收合跨年聊天室"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Sub-bar hint */}
            <div className="shrink-0 border-b border-white/10 bg-black/25 px-3 py-1 text-[10px] font-bold text-amber-100/60">
              {isGamePlaying
                ? '全員即時互通（含大廳與遊戲中），請勿透露答案或身分喔！'
                : '全員即時互通・拖曳懸浮球可自由移動位置'}
            </div>

            {/* Scrollable Message History (internal scroll only) */}
            <div
              ref={listScrollRef}
              className="min-h-[120px] flex-1 space-y-1.5 overflow-y-auto px-3 py-2"
            >
              {messages.length === 0 ? (
                <div className="py-8 text-center text-[11px] font-bold text-amber-100/45">
                  還沒有人說話，來祝大家新年快樂吧！🎉
                </div>
              ) : (
                messages.map((m) => {
                  const isMine = m.uid === currentUserId;
                  const dotColor = getSuitColor(m.color, m.uid).body;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl border px-2.5 py-1.5 text-[11.5px] leading-snug ${
                          isMine
                            ? 'rounded-br-sm border-amber-300/45 bg-amber-400/20 text-amber-50'
                            : 'rounded-bl-sm border-white/12 bg-white/10 text-stone-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex min-w-0 items-center gap-1 text-[10px] font-black text-amber-100/90">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full border border-white/50"
                              style={{ backgroundColor: dotColor }}
                            />
                            <span className="truncate">{m.name}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[9px] text-white/45">
                            {formatMsgTime(m.at)}
                          </span>
                        </div>
                        <div className="mt-0.5 break-words font-semibold">{m.text}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {errorMsg && (
              <div className="shrink-0 border-t border-rose-400/30 bg-rose-950/80 px-3 py-1 text-[10.5px] font-bold text-rose-200">
                ⚠️ {errorMsg}
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={(e) => void handleSend(e)}
              className="flex shrink-0 items-center gap-1.5 border-t border-white/10 bg-black/35 p-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={draft}
                maxLength={80}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="輸入訊息（最多 80 字）..."
                className="min-w-0 flex-1 rounded-xl border border-amber-200/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white placeholder:text-white/40 outline-none transition focus:border-amber-300/80 focus:bg-white/15"
              />
              <button
                type="submit"
                disabled={sending || cooldownLeft > 0 || !draft.trim()}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 px-3 text-xs font-black text-stone-950 shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
                aria-label="送出訊息"
              >
                {cooldownLeft > 0 ? (
                  <span className="font-mono tabular-nums">{cooldownLeft}s</span>
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* New Message Preview Toast next to the floating ball */}
      <AnimatePresence>
        {!open && previewMsg && (
          <motion.button
            key={previewMsg.id}
            type="button"
            onClick={() => {
              sfx.click();
              setOpen(true);
            }}
            initial={{ opacity: 0, x: showPreviewOnLeft ? 10 : -10, scale: 0.92 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: showPreviewOnLeft ? 10 : -10, scale: 0.92 }}
            transition={{ duration: 0.18 }}
            style={
              showPreviewOnLeft
                ? {
                    right: `${Math.max(VIEWPORT_MARGIN, viewport.w - pos.x + 8)}px`,
                    top: `${Math.max(VIEWPORT_MARGIN, pos.y + 4)}px`,
                    maxWidth: `${Math.max(140, Math.min(230, pos.x - VIEWPORT_MARGIN - 8))}px`,
                  }
                : {
                    left: `${Math.max(VIEWPORT_MARGIN, pos.x + BALL_SIZE + 8)}px`,
                    top: `${Math.max(VIEWPORT_MARGIN, pos.y + 4)}px`,
                    maxWidth: `${Math.max(140, Math.min(230, viewport.w - (pos.x + BALL_SIZE) - VIEWPORT_MARGIN - 8))}px`,
                  }
            }
            className="fixed z-[119] flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-300/65 bg-stone-950/92 px-3 py-2 text-left text-[11px] font-bold text-amber-50 shadow-xl backdrop-blur-md transition hover:border-amber-200"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/60"
              style={{ backgroundColor: getSuitColor(previewMsg.color, previewMsg.uid).body }}
            />
            <span className="min-w-0 truncate">
              <span className="font-black text-amber-300">{previewMsg.name}：</span>
              <span>{previewMsg.text}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Draggable Floating Ball */}
      <motion.button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        animate={{ scale: dragging ? 1.08 : 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 20 }}
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          width: `${BALL_SIZE}px`,
          height: `${BALL_SIZE}px`,
        }}
        className={`fixed z-[121] flex touch-none select-none items-center justify-center rounded-full border-2 shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-colors ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        } ${
          open
            ? 'border-amber-200 bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 text-stone-950'
            : unreadCount > 0
              ? 'border-amber-200 bg-gradient-to-br from-rose-700 via-red-800 to-amber-900 text-amber-100 ring-4 ring-amber-300/35'
              : 'border-amber-300/80 bg-gradient-to-br from-red-900 via-stone-900 to-amber-950 text-amber-200 hover:border-amber-200'
        }`}
        aria-label={open ? '收合跨年聊天室' : '開啟跨年聊天室'}
        title="點擊開關跨年聊天室，可拖曳移動"
      >
        <motion.span
          key={pulseKey}
          initial={pulseKey > 0 ? { scale: 1.35, rotate: -14 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 460, damping: 16 }}
          className="pointer-events-none flex items-center justify-center"
        >
          {open ? (
            <X className="h-5 w-5 stroke-[2.5]" />
          ) : (
            <MessageCircle className="h-5 w-5 stroke-[2.2]" />
          )}
        </motion.span>

        {/* Unread count badge */}
        {!open && unreadCount > 0 && (
          <span className="pointer-events-none absolute -right-1 -top-1 flex min-w-[20px] items-center justify-center rounded-full border-2 border-stone-950 bg-rose-500 px-1 py-[1px] text-[10px] font-black leading-none text-white shadow-md tabular-nums">
            {unreadLabel}
          </span>
        )}
      </motion.button>
    </>,
    document.body
  );
};
