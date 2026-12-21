import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Lock,
  Plus,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import {
  DEFAULT_BANK_ID,
  getAllQuestionBanks,
} from '../games/quick-quiz/questionBanks';
import { GAME_REGISTRY } from '../platform/gameRegistry';
import { sfx } from '../platform/utils';

interface LobbyViewProps {
  name: string;
  onNameChange: (name: string) => void;
  onCreateRoom: (gameId: string, bankId: string) => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  loading: boolean;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  name,
  onNameChange,
  onCreateRoom,
  onJoinRoom,
  loading,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('create');
  const [joinCode, setJoinCode] = useState('');
  const [selectedGameId, setSelectedGameId] = useState('quick-quiz');
  const [selectedBankId, setSelectedBankId] = useState(DEFAULT_BANK_ID);

  const banks = useMemo(() => getAllQuestionBanks(), []);
  const selectedGame =
    GAME_REGISTRY.find((g) => g.id === selectedGameId) || GAME_REGISTRY[0];

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    sfx.click();
    void onJoinRoom(joinCode.trim().toUpperCase());
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sfx.click();
    void onCreateRoom(selectedGameId, selectedBankId);
  };

  return (
    <div className="mx-auto w-full max-w-2xl pb-10">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="overflow-hidden rounded-3xl border border-rose-200/70 bg-white/95 shadow-xl shadow-rose-100/60 backdrop-blur"
      >
        {/* Compact Header */}
        <div className="border-b border-stone-100 bg-gradient-to-r from-rose-50/80 via-white to-amber-50/70 px-6 py-5 sm:px-8 sm:py-6">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-0.5 text-[11px] font-extrabold text-rose-700">
            <Sparkles className="h-3 w-3" /> 即時連線派對與桌遊平台
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-stone-900 sm:text-3xl">
            PartyHub 遊戲大廳
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-stone-500 sm:text-sm">
            輸入遊戲 ID、選擇模式即可開房或輸入房號加入；進入等待室後可再挑選專屬頭像與細部規則。
          </p>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          {/* Player Game ID */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-stone-700">
              <User className="h-3.5 w-3.5 text-rose-500" />
              建立遊戲 ID
            </label>
            <input
              type="text"
              maxLength={14}
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="輸入你的遊戲 ID / 暱稱（例：小明）"
              className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm font-bold text-stone-900 outline-none transition focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
            />
          </div>

          {/* Mode Tabs: Create vs Join */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-stone-100 p-1.5">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setActiveTab('create');
              }}
              className={`rounded-xl py-2.5 text-sm font-extrabold transition ${
                activeTab === 'create'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              建立房間
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setActiveTab('join');
              }}
              className={`rounded-xl py-2.5 text-sm font-extrabold transition ${
                activeTab === 'join'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              輸入房號加入
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'create' ? (
            <form onSubmit={handleCreateSubmit} className="space-y-5">
              {/* Integrated Game Mode Selector */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-stone-700">
                    選擇遊戲模式
                  </span>
                  <span className="text-[11px] font-medium text-stone-400">
                    未來持續擴充中
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {GAME_REGISTRY.map((game) => {
                    const isAvailable = game.status === 'available';
                    const isSelected = selectedGameId === game.id;
                    return (
                      <button
                        key={game.id}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => {
                          if (isAvailable) {
                            sfx.click();
                            setSelectedGameId(game.id);
                          }
                        }}
                        className={`flex flex-col rounded-2xl border p-3.5 text-left transition ${
                          isAvailable
                            ? isSelected
                              ? 'border-rose-400 bg-rose-50/50 shadow-sm ring-2 ring-rose-200'
                              : 'border-stone-200 bg-white hover:border-rose-300'
                            : 'cursor-not-allowed border-dashed border-stone-200 bg-stone-50/70 opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl">{game.icon}</span>
                          {isAvailable ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                              可遊玩
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                              <Lock className="h-2.5 w-2.5" /> 規劃中
                            </span>
                          )}
                        </div>
                        <div className="mt-2 text-sm font-black text-stone-900">
                          {game.title}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold text-stone-500">
                          <span className="inline-flex items-center gap-0.5">
                            <Users className="h-2.5 w-2.5" /> {game.minPlayers}–
                            {game.maxPlayers}人
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="h-2.5 w-2.5" /> {game.durationLabel}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question Bank Selector (for Quick Quiz) */}
              {selectedGameId === 'quick-quiz' && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-700">
                      <BookOpen className="h-3.5 w-3.5 text-rose-500" />
                      選擇題庫分類
                    </span>
                    <span className="text-[11px] font-medium text-stone-400">
                      進入等待室後仍可切換或自訂題目
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {banks.map((bank) => {
                      const isSelected = selectedBankId === bank.id;
                      const count = bank.questions.length;
                      return (
                        <button
                          key={bank.id}
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setSelectedBankId(bank.id);
                          }}
                          className={`flex flex-col items-center rounded-2xl border px-2.5 py-2.5 text-center transition ${
                            isSelected
                              ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                              : 'border-stone-200 bg-stone-50/70 text-stone-700 hover:border-rose-300 hover:bg-rose-50/40'
                          }`}
                        >
                          <span className="text-lg">{bank.icon}</span>
                          <span className="mt-1 text-xs font-extrabold">
                            {bank.name}
                          </span>
                          <span
                            className={`mt-0.5 text-[10px] font-semibold ${
                              isSelected ? 'text-stone-300' : 'text-stone-400'
                            }`}
                          >
                            {bank.isCustom
                              ? count > 0
                                ? `${count} 題`
                                : '自由編輯'
                              : `${count} 題`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-6 py-4 text-base font-black text-white shadow-lg shadow-rose-200 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
              >
                <Plus className="h-5 w-5" />
                建立「{selectedGame.title}」房間
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-extrabold text-stone-700">
                  房間代碼
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="輸入 4 碼房號（例：AB12）"
                  className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3.5 text-center font-mono text-xl font-black tracking-[0.25em] text-stone-900 uppercase outline-none transition placeholder:font-sans placeholder:text-sm placeholder:font-medium placeholder:tracking-normal focus:border-stone-900 focus:bg-white"
                />
                <p className="mt-2 text-center text-xs text-stone-400">
                  加入房間後將自動進入房主所選擇的遊戲模式與等待大廳
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || joinCode.trim().length < 2}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 px-6 py-4 text-base font-black text-white shadow-lg transition hover:bg-stone-800 active:scale-[0.98] disabled:opacity-40"
              >
                加入房間 <ArrowRight className="h-5 w-5" />
              </button>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};
