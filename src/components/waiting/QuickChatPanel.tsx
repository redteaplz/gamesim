import React from 'react';
import { MessageCircle } from 'lucide-react';
import { sfx } from '../../platform/utils';

const QUICK_CHAT_CATEGORIES: Array<{
  id: string;
  label: string;
  messages: string[];
}> = [
  {
    id: 'greet',
    label: '打招呼',
    messages: ['👋 大家好～', '🎉 終於來啦！', '😄 嗨嗨！', '✨ 我準備好了'],
  },
  {
    id: 'start',
    label: '開局',
    messages: ['🪑 快坐下準備！', '🚀 房主快開！', '⏳ 等我一下下', '⚙️ 改一下設定'],
  },
  {
    id: 'fun',
    label: '趣味',
    messages: ['🔥 今天手感超好', '🧠 準備電爆大家', '☕ 先來杯咖啡', '💃 一起來跳舞！'],
  },
  {
    id: 'react',
    label: '反應',
    messages: ['🎵 歌好好聽！', '😂 剛剛好好笑', '👏 厲害喔～', '😱 完蛋啦！'],
  },
  {
    id: 'taunt',
    label: '嘲諷',
    messages: [
      '😏 就這？',
      '🐢 太慢囉～',
      '🥱 我閉眼都會',
      '🤭 你確定嗎？',
      '👑 冠軍我先拿走了',
      '🍼 還差得遠呢',
    ],
  },
  {
    id: 'newyear',
    label: '跨年祝福',
    messages: [
      '🎆 放煙火',
      '🥂 乾杯',
      '🏮 放天燈',
      '🌸 撒花',
      '🎊 拉炮',
      '🎆 2027 新年快樂！',
      '🥂 乾杯！辛苦一年啦',
      '💰 新年暴富發大財',
      '💖 祝大家桃花爆棚',
      '🍲 圍爐吃鍋最幸福',
      '✨ 歐氣滿滿抽大吉！',
    ],
  },
];

interface QuickChatPanelProps {
  chatCategoryId: string;
  chatCooldown: boolean;
  lastSentChat: string | null;
  hostStarting: boolean;
  onCategoryChange: (id: string) => void;
  onSend: (message: string) => void;
}

export const QuickChatPanel: React.FC<QuickChatPanelProps> = ({
  chatCategoryId,
  chatCooldown,
  lastSentChat,
  hostStarting,
  onCategoryChange,
  onSend,
}) => {
  const activeCat =
    QUICK_CHAT_CATEGORIES.find((c) => c.id === chatCategoryId) ||
    QUICK_CHAT_CATEGORIES[0];

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white/95 p-2.5 shadow-sm sm:p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 pr-1 text-xs font-black text-stone-700">
            <MessageCircle className="h-3.5 w-3.5 text-rose-500" />
            快速對話
          </span>
          {QUICK_CHAT_CATEGORIES.map((cat) => {
            const active = chatCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  onCategoryChange(cat.id);
                }}
                className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                  active
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
        <span className="text-[10px] font-semibold text-stone-400">
          {chatCooldown ? '已送出到頭上 ✓' : '點擊選項即可發言'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 sm:gap-2">
        {activeCat.messages.map((msg) => {
          const isJustSent = chatCooldown && lastSentChat === msg;
          return (
            <button
              key={msg}
              type="button"
              disabled={chatCooldown || hostStarting}
              onClick={() => onSend(msg)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-extrabold transition active:scale-95 disabled:cursor-not-allowed sm:px-3.5 ${
                isJustSent
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-700 shadow-xs ring-2 ring-emerald-200/70'
                  : 'border-stone-200 bg-stone-50/80 text-stone-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60'
              }`}
            >
              <span>{msg}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
