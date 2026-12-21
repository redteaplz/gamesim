import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  Lock,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { GAME_REGISTRY } from '../platform/gameRegistry';
import { AVATAR_OPTIONS, sfx } from '../platform/utils';

interface LobbyViewProps {
  name: string;
  avatar: string;
  onNameChange: (name: string) => void;
  onAvatarChange: (avatar: string) => void;
  onCreateRoom: (gameId: string) => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  loading: boolean;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  name,
  avatar,
  onNameChange,
  onAvatarChange,
  onCreateRoom,
  onJoinRoom,
  loading,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [selectedGameId, setSelectedGameId] = useState('quick-quiz');

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    sfx.click();
    void onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-10">
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border border-rose-200/70 bg-white/90 p-6 shadow-xl shadow-rose-100/60 backdrop-blur sm:p-8"
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-extrabold text-rose-700">
              <Sparkles className="h-3.5 w-3.5" /> 複合式派對與桌遊模擬平台
            </div>
            <h1 className="text-2xl font-black tracking-tight text-stone-900 sm:text-4xl">
              PartyHub 派對遊戲大廳
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-stone-600">
              開一個房間、分享 4 碼房號，免下載 App 打開網頁就能和親友即時對戰。
              首發主打「<strong>婚禮快問快答</strong>」— 預設 10 題、每題 30 秒，越快答對分數越高！
            </p>
          </div>
          <div className="hidden shrink-0 animate-float-slow select-none text-7xl md:block">
            💍
          </div>
        </div>
      </motion.div>

      {/* Player Identity + Room Actions */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Profile Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="rounded-3xl border border-stone-200/80 bg-white/95 p-5 shadow-md md:col-span-5"
        >
          <h2 className="mb-3 text-sm font-extrabold text-stone-900">
            1. 設定你的暱稱與頭像
          </h2>
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-100 to-amber-100 text-3xl shadow-inner">
              {avatar}
            </div>
            <input
              type="text"
              maxLength={14}
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="輸入你的暱稱（例：小明）"
              className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm font-bold text-stone-900 outline-none transition focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
            />
          </div>

          <div className="mt-3.5 grid grid-cols-8 gap-1.5">
            {AVATAR_OPTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  sfx.click();
                  onAvatarChange(emoji);
                }}
                className={`flex h-9 items-center justify-center rounded-xl text-lg transition ${
                  avatar === emoji
                    ? 'scale-105 bg-rose-100 ring-2 ring-rose-500'
                    : 'bg-stone-50 hover:bg-stone-100'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Create / Join Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex flex-col justify-between gap-4 rounded-3xl border border-stone-200/80 bg-white/95 p-5 shadow-md md:col-span-7"
        >
          <div>
            <h2 className="mb-3 text-sm font-extrabold text-stone-900">
              2. 建立房間或輸入房號加入
            </h2>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                sfx.click();
                void onCreateRoom(selectedGameId);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-6 py-4 text-base font-black text-white shadow-lg shadow-rose-200 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
            >
              <Plus className="h-5 w-5" />
              建立「婚禮快問快答」房間
            </button>
          </div>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-stone-200" />
            <span className="mx-3 shrink-0 text-xs font-bold text-stone-400">
              或加入朋友的房間
            </span>
            <div className="flex-grow border-t border-stone-200" />
          </div>

          <form onSubmit={handleJoinSubmit} className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="輸入 4 碼房號（例：AB12）"
              className="min-w-0 flex-1 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 font-mono text-base font-black tracking-widest text-stone-900 uppercase outline-none transition placeholder:font-sans placeholder:text-sm placeholder:font-medium placeholder:tracking-normal focus:border-stone-900 focus:bg-white"
            />
            <button
              type="submit"
              disabled={loading || joinCode.trim().length < 2}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-stone-900 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-stone-800 active:scale-95 disabled:opacity-40"
            >
              加入 <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </motion.div>
      </div>

      {/* Game Modules Grid */}
      <div className="space-y-3">
        <h2 className="px-1 text-sm font-extrabold text-stone-700">
          遊戲模組清單（未來可持續擴充）
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {GAME_REGISTRY.map((game) => {
            const isAvailable = game.status === 'available';
            const isSelected = selectedGameId === game.id;
            return (
              <motion.button
                key={game.id}
                type="button"
                whileHover={isAvailable ? { y: -3 } : undefined}
                disabled={!isAvailable}
                onClick={() => {
                  if (isAvailable) {
                    sfx.click();
                    setSelectedGameId(game.id);
                  }
                }}
                className={`relative flex flex-col rounded-3xl border p-5 text-left transition ${
                  isAvailable
                    ? isSelected
                      ? 'border-rose-400 bg-white shadow-lg shadow-rose-100 ring-2 ring-rose-200'
                      : 'border-stone-200 bg-white/95 shadow-sm hover:border-rose-300'
                    : 'cursor-not-allowed border-dashed border-stone-200 bg-white/60 opacity-75'
                }`}
              >
                <div className="mb-3 flex items-start justify-between">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-2xl shadow-sm ${game.accent}`}
                  >
                    <span className="drop-shadow">{game.icon}</span>
                  </div>
                  {isAvailable ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-700">
                      可遊玩
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-stone-200 px-2.5 py-0.5 text-[10px] font-bold text-stone-600">
                      <Lock className="h-2.5 w-2.5" /> 規劃中
                    </span>
                  )}
                </div>
                <div className="text-base font-black text-stone-900">
                  {game.title}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-rose-600">
                  {game.subtitle}
                </div>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-stone-500">
                  {game.description}
                </p>
                <div className="mt-4 flex items-center gap-3 border-t border-stone-100 pt-3 text-[11px] font-semibold text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" /> {game.minPlayers}–{game.maxPlayers} 人
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {game.durationLabel}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
