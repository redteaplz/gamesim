import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  Copy,
  Crown,
  Edit3,
  Link2,
  LogOut,
  Play,
  Share2,
  SlidersHorizontal,
  Smile,
  Trash2,
  Users,
} from 'lucide-react';
import {
  buildBankQuestions,
  CUSTOM_BANK_ID,
  DEFAULT_BANK_ID,
  getAllQuestionBanks,
  getBankById,
  loadCustomQuestions,
  MIXED_BANK_ID,
  saveCustomQuestions,
  shuffleQuestions,
} from '../games/quick-quiz/questionBanks';
import { QuestionEditorModal } from '../games/quick-quiz/QuestionEditorModal';
import type {
  QuizGameState,
  QuizQuestion,
  QuizSettings,
} from '../games/quick-quiz/types';
import { getGameMeta } from '../platform/gameRegistry';
import type { RoomAdapter, RoomData } from '../platform/types';
import { AVATAR_OPTIONS, generateId, sfx } from '../platform/utils';
import { LobbyRoomStage } from './LobbyRoomStage';

interface WaitingRoomViewProps {
  room: RoomData;
  currentUserId: string;
  currentAvatar: string;
  onAvatarChange: (avatar: string) => void;
  adapter: RoomAdapter;
  onLeave: () => Promise<void>;
}

const BOT_NAMES = ['阿哲', '小美', '大明', '琳琳', '阿凱', '小宇'];

function buildInviteUrl(code: string): string {
  if (typeof window === 'undefined') return `?room=${code}`;
  const url = new URL(window.location.href);
  url.hash = '';
  url.search = '';
  url.searchParams.set('room', code.toUpperCase());
  return url.toString();
}

export const WaitingRoomView: React.FC<WaitingRoomViewProps> = ({
  room,
  currentUserId,
  currentAvatar,
  onAvatarChange,
  adapter,
  onLeave,
}) => {
  const isHost = room.meta.hostId === currentUserId;
  const gameMeta = getGameMeta(room.meta.gameId);
  const players = Object.values(room.players || {}).sort(
    (a, b) => a.joinedAt - b.joinedAt
  );
  const me = room.players?.[currentUserId];
  const myAvatar = me?.avatar || currentAvatar;
  const settings = room.meta.settings as unknown as QuizSettings;

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [customVersion, setCustomVersion] = useState(0);

  const inviteUrl = useMemo(
    () => buildInviteUrl(room.meta.code),
    [room.meta.code]
  );
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const banks = useMemo(() => {
    void customVersion;
    return getAllQuestionBanks();
  }, [customVersion]);

  const activeBankId = settings.bankId || DEFAULT_BANK_ID;
  const activeBank = getBankById(activeBankId);
  const activeBankLabel = settings.bankName || activeBank.name;

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        return true;
      } catch {
        return false;
      }
    }
  };

  const handleCopyCode = async () => {
    const ok = await copyText(room.meta.code);
    if (ok) {
      setCopiedCode(true);
      sfx.click();
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleCopyInviteUrl = async () => {
    const ok = await copyText(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      sfx.submit();
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: `PartyHub｜${gameMeta.title}`,
        text: `快來加入我的「${gameMeta.title}」房間（房號：${room.meta.code}）！`,
        url: inviteUrl,
      });
    } catch {
      // user canceled share
    }
  };

  const handleSelectAvatar = async (emoji: string) => {
    sfx.click();
    onAvatarChange(emoji);
    await adapter.updatePlayer(room.meta.code, currentUserId, { avatar: emoji });
  };

  const handleUpdateSettings = async (patch: Partial<QuizSettings>) => {
    if (!isHost) return;
    const next: QuizSettings = {
      ...settings,
      ...patch,
    };
    await adapter.updateSettings(
      room.meta.code,
      next as unknown as Record<string, unknown>
    );
  };

  const handleSelectBank = async (bankId: string) => {
    if (!isHost) return;
    sfx.click();
    if (bankId === CUSTOM_BANK_ID) {
      const savedCustom = loadCustomQuestions();
      if (savedCustom.length === 0) {
        setEditorOpen(true);
        return;
      }
      await handleUpdateSettings({
        bankId: CUSTOM_BANK_ID,
        bankName: '自訂題庫',
        questions: savedCustom,
        questionCount: Math.min(10, savedCustom.length),
      });
      return;
    }

    const bank = getBankById(bankId);
    const nextQuestions = buildBankQuestions(bankId);
    await handleUpdateSettings({
      bankId,
      bankName: bank.name,
      questions: nextQuestions,
      questionCount: Math.min(10, nextQuestions.length),
    });
  };

  const handleSaveQuestions = async (questions: QuizQuestion[]) => {
    saveCustomQuestions(questions);
    setCustomVersion((v) => v + 1);
    await handleUpdateSettings({
      bankId: CUSTOM_BANK_ID,
      bankName: '自訂題庫',
      questions,
      questionCount:
        Math.min(settings.questionCount || 10, questions.length) ||
        questions.length,
    });
  };

  const handleAddBot = async () => {
    if (!adapter.addBotPlayer) return;
    sfx.click();
    const existingNames = new Set(players.map((p) => p.name));
    const pickName =
      BOT_NAMES.find((n) => !existingNames.has(n)) ||
      `模擬玩家 ${players.length + 1}`;
    const avatar =
      AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)];
    await adapter.addBotPlayer(room.meta.code, {
      id: generateId('bot'),
      name: pickName,
      avatar,
      isBot: true,
      score: 0,
      online: true,
      ready: true,
      joinedAt: adapter.getServerNow(),
      correctCount: 0,
      streak: 0,
      maxStreak: 0,
      totalResponseMs: 0,
    });
  };

  const handleStartGame = async () => {
    if (!isHost) return;
    const baseQuestions = settings.questions || [];
    if (baseQuestions.length === 0) return;
    sfx.submit();

    const orderedQuestions =
      activeBankId === MIXED_BANK_ID
        ? shuffleQuestions(baseQuestions)
        : baseQuestions;
    const totalRounds = Math.min(
      settings.questionCount || 10,
      orderedQuestions.length
    );

    if (activeBankId === MIXED_BANK_ID) {
      await handleUpdateSettings({ questions: orderedQuestions });
    }

    await Promise.all(
      players.map((p) =>
        adapter.updatePlayer(room.meta.code, p.id, {
          score: 0,
          correctCount: 0,
          streak: 0,
          maxStreak: 0,
          totalResponseMs: 0,
        })
      )
    );
    await adapter.clearActions(room.meta.code);

    const startState: QuizGameState = {
      phase: 'question',
      roundIndex: 0,
      totalRounds,
      timeLimitSec: settings.timeLimitSec || 30,
      roundStartedAt: adapter.getServerNow(),
      currentQuestion: orderedQuestions[0],
      lastRoundResults: null,
      lastCorrectIndex: null,
    };
    await adapter.updateMeta(room.meta.code, { status: 'playing' });
    await adapter.setGameState(
      room.meta.code,
      startState as unknown as Record<string, unknown>
    );
  };

  const maxQuestionCount = settings.questions?.length || 10;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-10">
      {/* Room Header + Share Link Bar */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 rounded-3xl border border-rose-200/70 bg-white/95 p-5 shadow-xl shadow-rose-100/50 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="min-w-0">
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-0.5 text-xs font-extrabold text-rose-700">
            {gameMeta.icon} {gameMeta.title}・等待大廳
          </div>
          <h2 className="text-xl font-black text-stone-900 sm:text-2xl">
            分享網址或房號，邀請朋友進房集合！
          </h2>
          <p className="mt-0.5 truncate text-xs text-stone-500" title={inviteUrl}>
            邀請連結：<span className="font-mono text-stone-600">{inviteUrl}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Primary Share Invite URL Button */}
          <button
            type="button"
            onClick={() => void handleCopyInviteUrl()}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-black shadow-md transition active:scale-95 ${
              copiedLink
                ? 'bg-emerald-600 text-white'
                : 'bg-gradient-to-r from-rose-500 to-amber-500 text-white hover:brightness-105'
            }`}
          >
            {copiedLink ? (
              <>
                <Check className="h-4 w-4" /> 已複製邀請網址！
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" /> 複製邀請網址
              </>
            )}
          </button>

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              title="系統分享"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3.5 py-3 text-xs font-extrabold text-stone-700 transition hover:bg-stone-50"
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">分享</span>
            </button>
          )}

          {/* Compact Room Code Copy Badge */}
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            title="點擊複製房號"
            className="flex items-center gap-2 rounded-2xl border border-stone-900 bg-stone-900 px-3.5 py-2.5 text-white transition hover:bg-stone-800 active:scale-95"
          >
            <div className="text-left leading-tight">
              <div className="text-[9px] font-bold tracking-wider text-stone-400">
                房號
              </div>
              <div className="font-mono text-base font-black tracking-[0.18em]">
                {room.meta.code}
              </div>
            </div>
            {copiedCode ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <Copy className="h-4 w-4 text-stone-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void onLeave()}
            title="離開房間"
            className="rounded-2xl border border-stone-200 bg-white p-3 text-stone-500 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main Visual Room Stage + Avatar Picker + Compact Roster */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <LobbyRoomStage
            roomCode={room.meta.code}
            players={players}
            hostId={room.meta.hostId}
            currentUserId={currentUserId}
            canAddBot={isHost && adapter.mode === 'local'}
            onAddBot={() => void handleAddBot()}
          />

          {/* In-Room Avatar Picker */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 }}
            className="rounded-3xl border border-stone-200/80 bg-white/95 p-4 shadow-md sm:p-5"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-extrabold text-stone-900 sm:text-sm">
                <Smile className="h-4 w-4 text-rose-500" /> 更換你的角色頭像
              </h3>
              <span className="text-xs font-bold text-stone-500">
                {myAvatar} {me?.name || ''}
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {AVATAR_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void handleSelectAvatar(emoji)}
                  className={`flex h-9 items-center justify-center rounded-xl text-lg transition ${
                    myAvatar === emoji
                      ? 'scale-105 bg-rose-100 ring-2 ring-rose-500'
                      : 'bg-stone-50 hover:bg-stone-100'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Compact Player Chips Roster */}
          <div className="rounded-3xl border border-stone-200/80 bg-white/90 px-4 py-3.5 shadow-sm sm:px-5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-stone-600">
              <Users className="h-3.5 w-3.5 text-rose-500" /> 房內名單（{players.length}）
            </div>
            <div className="flex flex-wrap gap-2">
              {players.map((p) => {
                const isRoomHost = p.id === room.meta.hostId;
                const isMe = p.id === currentUserId;
                return (
                  <div
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                      isMe
                        ? 'border-rose-300 bg-rose-50 text-rose-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700'
                    }`}
                  >
                    <span>{p.avatar}</span>
                    {isRoomHost && (
                      <Crown className="h-3 w-3 text-amber-500" />
                    )}
                    <span>{p.name}</span>
                    {isMe && (
                      <span className="rounded bg-rose-500 px-1 text-[9px] font-black text-white">
                        你
                      </span>
                    )}
                    {isHost && p.isBot && (
                      <button
                        type="button"
                        onClick={() =>
                          void adapter.removePlayer(room.meta.code, p.id)
                        }
                        className="ml-0.5 rounded-full p-0.5 text-stone-400 hover:bg-rose-100 hover:text-rose-600"
                        title="移除模擬玩家"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Question Bank & Game Settings */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="flex flex-col justify-between gap-5 rounded-3xl border border-stone-200/80 bg-white/95 p-5 shadow-md lg:col-span-5 xl:col-span-4"
        >
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
              <SlidersHorizontal className="h-4 w-4 text-rose-500" /> 題庫與遊戲設定
            </h3>

            {/* Question Bank Picker */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5 text-rose-500" /> 題庫分類
                </span>
                <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-extrabold text-stone-700">
                  {activeBank.icon} {activeBankLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {banks.map((bank) => {
                  const isSelected = activeBankId === bank.id;
                  return (
                    <button
                      key={bank.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => void handleSelectBank(bank.id)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        isSelected
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-rose-300 hover:bg-rose-50/40 disabled:opacity-55'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span>{bank.icon}</span>
                        <span>{bank.name}</span>
                      </span>
                      <span
                        className={`text-[10px] ${
                          isSelected ? 'text-stone-300' : 'text-stone-400'
                        }`}
                      >
                        {bank.isCustom
                          ? bank.questions.length > 0
                            ? `${bank.questions.length}題`
                            : '編輯'
                          : `${bank.questions.length}題`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                <span>總題數</span>
                <span className="rounded-lg bg-rose-100 px-2 py-0.5 font-black text-rose-700 tabular-nums">
                  {Math.min(settings.questionCount, maxQuestionCount)} 題
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={maxQuestionCount}
                value={Math.min(settings.questionCount, maxQuestionCount)}
                disabled={!isHost}
                onChange={(e) =>
                  void handleUpdateSettings({
                    questionCount: Number(e.target.value),
                  })
                }
                className="w-full accent-rose-500 disabled:opacity-50"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
                <span>每題作答時間</span>
                <span className="rounded-lg bg-amber-100 px-2 py-0.5 font-black text-amber-800 tabular-nums">
                  {settings.timeLimitSec} 秒
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[15, 20, 30, 45].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void handleUpdateSettings({ timeLimitSec: sec })
                    }
                    className={`rounded-xl py-2 text-xs font-extrabold transition ${
                      settings.timeLimitSec === sec
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200 disabled:opacity-50'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-stone-100 bg-stone-50 p-3 text-xs leading-relaxed text-stone-600">
              <strong className="text-stone-900">計分規則：</strong>
              答對獲得 <strong>500</strong> 基本分＋最多 <strong>500</strong>{' '}
              速度加分（越快作答分數越高，最高 <strong>1,000</strong> 分/題）。
            </div>

            {isHost && (
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-extrabold text-stone-800 transition hover:border-rose-300 hover:bg-rose-50/50"
              >
                <Edit3 className="h-3.5 w-3.5 text-rose-500" />
                自訂 / 編輯目前題庫（{settings.questions?.length || 0} 題）
              </button>
            )}
          </div>

          {isHost ? (
            <button
              type="button"
              onClick={() => void handleStartGame()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-6 py-4 text-base font-black text-white shadow-lg shadow-rose-200 transition hover:brightness-105 active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-current" /> 開始遊戲！
            </button>
          ) : (
            <div className="rounded-2xl bg-stone-100 px-4 py-3 text-center text-xs font-bold text-stone-600">
              等待房主開始遊戲...
            </div>
          )}
        </motion.div>
      </div>

      <QuestionEditorModal
        open={editorOpen}
        bankName={activeBankLabel}
        questions={settings.questions || []}
        onClose={() => setEditorOpen(false)}
        onSave={(qs) => void handleSaveQuestions(qs)}
      />
    </div>
  );
};
