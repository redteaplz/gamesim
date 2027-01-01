import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  MessageCircle,
  Send,
} from 'lucide-react';
import type { GameChatMessage, RoomAdapter } from '../../platform/types';
import { generateId, getSuitColor, sfx } from '../../platform/utils';

export const IN_GAME_CHAT_COOLDOWN_SEC = 5;

interface UseInGameChatParams {
  roomCode: string;
  bucket: string;
  currentUserId: string;
  currentUserName: string;
  currentUserColor?: string;
  adapter: RoomAdapter;
  readOnly?: boolean;
  isOpen: boolean;
}

export function useInGameChat({
  roomCode,
  bucket,
  currentUserId,
  currentUserName,
  currentUserColor,
  adapter,
  readOnly = false,
  isOpen,
}: UseInGameChatParams) {
  const [messages, setMessages] = useState<GameChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [seenCount, setSeenCount] = useState(0);

  // Subscribe to isolated gameChat/$roomCode/$bucket node (zero traffic for non-participants)
  useEffect(() => {
    setMessages([]);
    setSeenCount(0);
    if (!adapter.subscribeGameChat || !bucket) return;
    return adapter.subscribeGameChat(roomCode, bucket, (list) => {
      setMessages(list);
    });
  }, [adapter, roomCode, bucket]);

  useEffect(() => {
    if (isOpen) {
      setSeenCount(messages.length);
    }
  }, [isOpen, messages.length]);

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
  const unreadCount = isOpen ? 0 : Math.max(0, messages.length - seenCount);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || sending || cooldownLeft > 0) return;
    const text = draft.trim().slice(0, 80);
    if (!text || !adapter.sendGameChatMessage) return;

    setSending(true);
    setErrorMsg(null);
    try {
      await adapter.sendGameChatMessage(roomCode, bucket, generateId('gc'), {
        uid: currentUserId,
        name: (currentUserName || '玩家').slice(0, 20),
        color: currentUserColor,
        text,
      });
      const now = Date.now();
      setNowMs(now);
      setCooldownUntil(now + IN_GAME_CHAT_COOLDOWN_SEC * 1000);
      setDraft('');
      sfx.click();
    } catch {
      setErrorMsg('訊息送出失敗，請確認網路連線後再試');
    } finally {
      setSending(false);
    }
  };

  return {
    messages,
    draft,
    setDraft,
    sending,
    errorMsg,
    cooldownLeft,
    unreadCount,
    handleSend,
  };
}

function formatMsgTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const InGameChatSheetBody: React.FC<{
  chat: ReturnType<typeof useInGameChat>;
  currentUserId: string;
  readOnly?: boolean;
}> = ({ chat, currentUserId, readOnly = false }) => {
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listScrollRef.current) {
      listScrollRef.current.scrollTop = listScrollRef.current.scrollHeight;
    }
  }, [chat.messages.length]);

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={listScrollRef}
        className="max-h-[44dvh] min-h-[160px] space-y-2 overflow-y-auto pr-1"
      >
        {chat.messages.length === 0 ? (
          <div className="py-8 text-center text-[13.5px] font-bold text-stone-400">
            本回合還沒有對話，來交換情報吧
          </div>
        ) : (
          chat.messages.map((m) => {
            const isMine = m.uid === currentUserId;
            const dotColor = getSuitColor(m.color, m.uid).body;
            return (
              <div
                key={m.id}
                className={`rounded-2xl border px-3 py-2 text-[14px] leading-snug ${
                  isMine
                    ? 'border-amber-300/70 bg-amber-50 text-stone-900'
                    : 'border-stone-200 bg-stone-50 text-stone-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-black">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="truncate">{m.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-stone-400 tabular-nums">
                    {formatMsgTime(m.at)}
                  </span>
                </div>
                <div className="mt-1 break-words font-semibold">{m.text}</div>
              </div>
            );
          })
        )}
      </div>

      {chat.errorMsg && (
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] font-bold text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{chat.errorMsg}</span>
        </div>
      )}

      {!readOnly ? (
        <form
          onSubmit={(e) => void chat.handleSend(e)}
          className="flex items-center gap-2 border-t border-stone-200 pt-2.5"
        >
          <input
            type="text"
            value={chat.draft}
            maxLength={80}
            onChange={(e) => chat.setDraft(e.target.value)}
            placeholder="輸入訊息（換回合清空，最多 80 字）"
            className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-[14px] font-bold text-stone-900 placeholder:text-stone-400 outline-none transition focus:border-amber-500 focus:bg-white"
          />
          <button
            type="submit"
            disabled={chat.sending || chat.cooldownLeft > 0 || !chat.draft.trim()}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-[14px] font-black text-amber-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {chat.cooldownLeft > 0 ? (
              <span className="font-mono tabular-nums">{chat.cooldownLeft}s</span>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>送出</span>
              </>
            )}
          </button>
        </form>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-[13px] font-bold text-amber-900">
          觀察者模式僅可即時瀏覽對局聊天室內容
        </div>
      )}
    </div>
  );
};

interface InGameChatPanelProps {
  roomCode: string;
  bucket: string;
  currentUserId: string;
  currentUserName: string;
  currentUserColor?: string;
  adapter: RoomAdapter;
  readOnly?: boolean;
  title?: string;
  tone?: 'emerald' | 'slate' | 'indigo';
  defaultOpen?: boolean;
}

export const InGameChatPanel: React.FC<InGameChatPanelProps> = ({
  roomCode,
  bucket,
  currentUserId,
  currentUserName,
  currentUserColor,
  adapter,
  readOnly = false,
  title = '即時聊天室',
  tone = 'slate',
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const chat = useInGameChat({
    roomCode,
    bucket,
    currentUserId,
    currentUserName,
    currentUserColor,
    adapter,
    readOnly,
    isOpen: open,
  });

  useEffect(() => {
    if (open && listScrollRef.current) {
      listScrollRef.current.scrollTop = listScrollRef.current.scrollHeight;
    }
  }, [open, chat.messages.length]);

  const theme = useMemo(() => {
    switch (tone) {
      case 'emerald':
        return {
          wrap: 'border-emerald-300/40 bg-slate-950/85 text-white',
          header: 'bg-emerald-950/75 hover:bg-emerald-900/70 border-emerald-400/20',
          btn: 'bg-amber-400 text-slate-950 hover:bg-amber-300',
          badge: 'bg-amber-400 text-slate-950',
          mine: 'bg-amber-400/20 border-amber-300/40 text-amber-50',
          other: 'bg-white/10 border-white/10 text-slate-100',
        };
      case 'indigo':
        return {
          wrap: 'border-indigo-400/35 bg-slate-950/85 text-indigo-50',
          header: 'bg-indigo-950/75 hover:bg-indigo-900/70 border-indigo-400/20',
          btn: 'bg-indigo-400 text-slate-950 hover:bg-indigo-300',
          badge: 'bg-rose-500 text-white',
          mine: 'bg-indigo-500/30 border-indigo-300/45 text-white',
          other: 'bg-white/10 border-white/10 text-indigo-50',
        };
      default:
        return {
          wrap: 'border-amber-300/35 bg-slate-950/85 text-white',
          header: 'bg-stone-900/90 hover:bg-stone-800/90 border-white/10',
          btn: 'bg-amber-400 text-slate-950 hover:bg-amber-300',
          badge: 'bg-rose-500 text-white',
          mine: 'bg-amber-400/20 border-amber-300/40 text-amber-50',
          other: 'bg-white/10 border-white/10 text-stone-100',
        };
    }
  }, [tone]);

  return (
    <div className={`overflow-hidden rounded-2xl border shadow-lg backdrop-blur-xs ${theme.wrap}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 border-b px-3 py-2.5 text-left transition ${theme.header} ${
          open ? '' : 'border-b-0'
        }`}
      >
        <div className="flex items-center gap-2 text-[13px] font-black">
          <MessageCircle className="h-4 w-4 text-amber-300" />
          <span>{title}</span>
          <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-xs font-bold text-white/85 tabular-nums">
            {chat.messages.length}
          </span>
          {readOnly && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-1.5 py-0.5 text-xs font-black text-amber-200">
              <Eye className="h-3 w-3" /> 唯讀
            </span>
          )}
          {chat.unreadCount > 0 && (
            <span className={`rounded-full px-1.5 py-0.5 text-xs font-black tabular-nums ${theme.badge}`}>
              +{chat.unreadCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-white/60">
          {!readOnly && <span>冷卻 {IN_GAME_CHAT_COOLDOWN_SEC}s</span>}
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {open && (
        <div className="flex flex-col">
          <div
            ref={listScrollRef}
            className="max-h-48 min-h-[96px] space-y-1.5 overflow-y-auto px-3 py-2 sm:max-h-56"
          >
            {chat.messages.length === 0 ? (
              <div className="py-5 text-center text-[13px] font-bold text-white/45">
                本回合還沒有對話，來交換情報吧
              </div>
            ) : (
              chat.messages.map((m) => {
                const isMine = m.uid === currentUserId;
                const dotColor = getSuitColor(m.color, m.uid).body;
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border px-2.5 py-2 text-[13px] leading-snug ${
                      isMine ? theme.mine : theme.other
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1.5 font-black">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full border border-white/50"
                          style={{ backgroundColor: dotColor }}
                        />
                        <span className="truncate">{m.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-white/45 tabular-nums">
                        {formatMsgTime(m.at)}
                      </span>
                    </div>
                    <div className="mt-0.5 break-words font-semibold">{m.text}</div>
                  </div>
                );
              })
            )}
          </div>

          {chat.errorMsg && (
            <div className="inline-flex items-center gap-1.5 border-t border-rose-400/30 bg-rose-950/75 px-3 py-1.5 text-xs font-bold text-rose-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{chat.errorMsg}</span>
            </div>
          )}

          {!readOnly ? (
            <form
              onSubmit={(e) => void chat.handleSend(e)}
              className="flex items-center gap-1.5 border-t border-white/10 bg-black/30 p-2"
            >
              <input
                type="text"
                value={chat.draft}
                maxLength={80}
                onChange={(e) => chat.setDraft(e.target.value)}
                placeholder="輸入訊息（換回合清空）"
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[13px] font-bold text-white placeholder:text-white/40 outline-none transition focus:border-amber-300/70 focus:bg-white/15"
              />
              <button
                type="submit"
                disabled={chat.sending || chat.cooldownLeft > 0 || !chat.draft.trim()}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3.5 py-2 text-[13px] font-black transition disabled:cursor-not-allowed disabled:opacity-45 ${theme.btn}`}
              >
                {chat.cooldownLeft > 0 ? (
                  <span className="font-mono tabular-nums">{chat.cooldownLeft}s</span>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" /> 送出
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="border-t border-white/10 bg-black/25 px-3 py-2 text-center text-xs font-bold text-amber-200/80">
              觀察者模式僅可即時瀏覽對局聊天室內容
            </div>
          )}
        </div>
      )}
    </div>
  );
};
