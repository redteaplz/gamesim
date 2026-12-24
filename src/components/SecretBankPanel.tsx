import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  Lock,
  Play,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { QuizQuestion } from '../games/quick-quiz/types';
import type { SecretBankData } from '../platform/adminService';
import { generateId } from '../platform/utils';

interface SecretBankPanelProps {
  bank: SecretBankData;
  loading: boolean;
  saving: boolean;
  openingRoom: boolean;
  defaultHostName: string;
  error: string;
  onSave: (name: string, questions: QuizQuestion[]) => Promise<void>;
  onOpenRoom: (options: {
    hostName: string;
    maxPlayers: number;
    includeSecret: boolean;
    questions: QuizQuestion[];
  }) => Promise<void>;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

function createEmptyQuestion(): QuizQuestion {
  return {
    id: generateId('sec'),
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
  };
}

export const SecretBankPanel: React.FC<SecretBankPanelProps> = ({
  bank,
  loading,
  saving,
  openingRoom,
  defaultHostName,
  error,
  onSave,
  onOpenRoom,
}) => {
  const [bankName, setBankName] = useState(bank.name || '秘密題庫');
  const [questions, setQuestions] = useState<QuizQuestion[]>(bank.questions || []);
  const [dirty, setDirty] = useState(false);
  const [localMsg, setLocalMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [hostName, setHostName] = useState(defaultHostName || '房主');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [includeSecret, setIncludeSecret] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const flashMsg = (kind: 'ok' | 'err', text: string) => {
    setLocalMsg({ kind, text });
    window.setTimeout(() => {
      setLocalMsg((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  };

  const updateQuestion = (
    idx: number,
    updater: (q: QuizQuestion) => QuizQuestion
  ) => {
    setDirty(true);
    setQuestions((prev) => prev.map((q, i) => (i === idx ? updater(q) : q)));
  };

  const handleAdd = () => {
    setDirty(true);
    setQuestions((prev) => [...prev, createEmptyQuestion()]);
  };

  const handleRemove = (idx: number) => {
    setDirty(true);
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const validateQuestions = (list: QuizQuestion[]): string | null => {
    for (let i = 0; i < list.length; i++) {
      const q = list[i];
      if (!q.prompt.trim()) return `第 ${i + 1} 題的題目不可為空白`;
      for (let j = 0; j < 4; j++) {
        if (!q.options[j]?.trim()) {
          return `第 ${i + 1} 題的選項 ${OPTION_LABELS[j]} 不可為空白`;
        }
      }
    }
    return null;
  };

  const handleSaveClick = async () => {
    const err = validateQuestions(questions);
    if (err) {
      flashMsg('err', err);
      return;
    }
    try {
      await onSave(bankName, questions);
      setDirty(false);
      flashMsg('ok', `已儲存秘密題庫（共 ${questions.length} 題）`);
    } catch (e) {
      flashMsg('err', e instanceof Error ? e.message : '儲存失敗');
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(questions, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `secret-bank-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!Array.isArray(parsed)) {
        flashMsg('err', 'JSON 格式必須為題目陣列 [...]');
        return;
      }
      const imported: QuizQuestion[] = [];
      for (let i = 0; i < parsed.length; i++) {
        const item = parsed[i] as Record<string, unknown>;
        const opts = item?.options;
        const cIdx = Number(item?.correctIndex);
        if (
          !item ||
          typeof item.prompt !== 'string' ||
          !Array.isArray(opts) ||
          opts.length !== 4 ||
          !Number.isInteger(cIdx) ||
          cIdx < 0 ||
          cIdx > 3
        ) {
          flashMsg(
            'err',
            `第 ${i + 1} 題格式錯誤（需含 prompt、4 個 options 與 0~3 的 correctIndex）`
          );
          return;
        }
        imported.push({
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim()
              : generateId('sec'),
          prompt: item.prompt.trim(),
          options: [
            String(opts[0]).trim(),
            String(opts[1]).trim(),
            String(opts[2]).trim(),
            String(opts[3]).trim(),
          ],
          correctIndex: cIdx as 0 | 1 | 2 | 3,
          explanation:
            typeof item.explanation === 'string' ? item.explanation.trim() : '',
        });
      }
      setQuestions(imported);
      setDirty(true);
      flashMsg('ok', `已匯入 ${imported.length} 題，請記得點擊「儲存題庫」`);
    } catch {
      flashMsg('err', '讀取 JSON 失敗，請確認檔案格式');
    }
  };

  const handleOpenRoomClick = async () => {
    if (dirty) {
      const err = validateQuestions(questions);
      if (err) {
        flashMsg('err', err);
        return;
      }
      try {
        await onSave(bankName, questions);
        setDirty(false);
      } catch (e) {
        flashMsg('err', e instanceof Error ? e.message : '儲存失敗');
        return;
      }
    }
    if (includeSecret && questions.length === 0) {
      flashMsg('err', '秘密題庫目前是空的，請先新增題目或取消勾選秘密題庫');
      return;
    }
    await onOpenRoom({
      hostName: hostName.trim() || defaultHostName || '房主',
      maxPlayers,
      includeSecret,
      questions,
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-stone-200 bg-white py-14 text-stone-500 shadow-sm">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-xs font-bold">讀取秘密題庫中...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Open Secret Room Card */}
      <div className="rounded-3xl border border-stone-800 bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900 p-5 text-white shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-black text-amber-300 ring-1 ring-amber-400/30">
              <Lock className="h-3 w-3" />
              僅管理員可開啟・斷線即全員關閉
            </div>
            <h2 className="mt-2 text-lg font-black">開啟秘密題庫房間（快問快答）</h2>
            <p className="mt-1 text-xs text-stone-300">
              題目將由你逐題去答案派發，其他玩家無法讀取題庫或提前看到解答；若你離開或斷線，所有玩家將立即一併離線。
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2 text-right">
            <div className="text-[10px] font-bold text-stone-300">目前題數</div>
            <div className="text-xl font-black text-amber-300 tabular-nums">
              {questions.length} 題
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-stone-300">
              房主暱稱
            </label>
            <input
              type="text"
              maxLength={20}
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white outline-none focus:border-amber-300"
              placeholder="輸入暱稱"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-stone-300">
              <span>人數上限</span>
              <span className="font-black text-amber-300 tabular-nums">
                {maxPlayers} 人
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={16}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
              className="mt-2 w-full accent-amber-400"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={openingRoom || saving}
              onClick={() => void handleOpenRoomClick()}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-400 px-4 py-2.5 text-sm font-black text-stone-950 shadow-md transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
            >
              {openingRoom ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  建立中...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  建立秘密房間
                </>
              )}
            </button>
          </div>
        </div>

        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-stone-200">
          <input
            type="checkbox"
            checked={includeSecret}
            onChange={(e) => setIncludeSecret(e.target.checked)}
            className="h-4 w-4 rounded accent-amber-400"
          />
          <span>開房時預設勾選秘密題庫（進大廳後仍可在遊戲機搭配其他題庫多選）</span>
        </label>
      </div>

      {/* Feedback */}
      {(error || localMsg) && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
            error || localMsg?.kind === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {localMsg?.text || error}
        </div>
      )}

      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-extrabold text-stone-600">題庫名稱</label>
          <input
            type="text"
            maxLength={24}
            value={bankName}
            onChange={(e) => {
              setBankName(e.target.value);
              setDirty(true);
            }}
            className="w-40 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-800 outline-none focus:border-stone-400 focus:bg-white"
          />
          {dirty && (
            <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
              尚未儲存
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-700 transition hover:bg-stone-50"
          >
            <Upload className="h-3.5 w-3.5" />
            匯入 JSON
          </button>
          <button
            type="button"
            disabled={questions.length === 0}
            onClick={handleExport}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-700 transition hover:bg-stone-50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            匯出 JSON
          </button>
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-stone-100 px-3 py-1.5 text-xs font-extrabold text-stone-800 transition hover:bg-stone-200"
          >
            <Plus className="h-3.5 w-3.5" />
            新增題目
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveClick()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-1.5 text-xs font-black text-white shadow-sm transition hover:bg-stone-800 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            儲存題庫
          </button>
        </div>
      </div>

      {/* Question Cards */}
      {questions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white py-12 text-center">
          <p className="text-sm font-bold text-stone-400">
            秘密題庫目前沒有題目，點擊「新增題目」或「匯入 JSON」開始建立。
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, qIdx) => (
            <div
              key={q.id}
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-black text-white">
                    #{qIdx + 1}
                  </span>
                  <span className="font-mono text-[10px] text-stone-400">
                    {q.id}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(qIdx)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  刪除
                </button>
              </div>

              <input
                type="text"
                value={q.prompt}
                onChange={(e) =>
                  updateQuestion(qIdx, (cur) => ({
                    ...cur,
                    prompt: e.target.value,
                  }))
                }
                placeholder="輸入題目內容..."
                className="mb-3 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-900 outline-none focus:border-stone-400 focus:bg-white"
              />

              <div className="grid gap-2 sm:grid-cols-2">
                {OPTION_LABELS.map((label, optIdx) => {
                  const isCorrect = q.correctIndex === optIdx;
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-2 rounded-xl border p-1.5 ${
                        isCorrect
                          ? 'border-emerald-400 bg-emerald-50/70'
                          : 'border-stone-200 bg-stone-50/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateQuestion(qIdx, (cur) => ({
                            ...cur,
                            correctIndex: optIdx as 0 | 1 | 2 | 3,
                          }))
                        }
                        title="設為正解"
                        className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[11px] font-black transition ${
                          isCorrect
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white text-stone-500 ring-1 ring-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {isCorrect ? <Check className="h-3.5 w-3.5" /> : label}
                      </button>
                      <input
                        type="text"
                        value={q.options[optIdx] || ''}
                        onChange={(e) =>
                          updateQuestion(qIdx, (cur) => {
                            const nextOpts: [string, string, string, string] = [
                              ...cur.options,
                            ] as [string, string, string, string];
                            nextOpts[optIdx] = e.target.value;
                            return { ...cur, options: nextOpts };
                          })
                        }
                        placeholder={`選項 ${label}`}
                        className="w-full bg-transparent text-xs font-semibold text-stone-800 outline-none"
                      />
                    </div>
                  );
                })}
              </div>

              <input
                type="text"
                value={q.explanation || ''}
                onChange={(e) =>
                  updateQuestion(qIdx, (cur) => ({
                    ...cur,
                    explanation: e.target.value,
                  }))
                }
                placeholder="解答補充說明（選填，揭曉後顯示）"
                className="mt-2.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-[11px] font-semibold text-stone-700 outline-none focus:border-stone-400 focus:bg-white"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
