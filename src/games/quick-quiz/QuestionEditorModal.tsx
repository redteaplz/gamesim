import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Download,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { QuizQuestion } from './types';
import {
  BUILTIN_QUESTION_BANKS,
  cloneQuestions,
  loadQuestionBank,
} from './questionBanks';
import { generateId } from '../../platform/utils';

interface QuestionEditorModalProps {
  open: boolean;
  bankName?: string;
  questions: QuizQuestion[];
  onClose: () => void;
  onSave: (questions: QuizQuestion[]) => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  open,
  bankName,
  questions,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<QuizQuestion[]>(questions);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open) {
      setDraft(cloneQuestions(questions));
      setError('');
    }
  }, [open, questions]);

  const updateQuestion = (index: number, patch: Partial<QuizQuestion>) => {
    setDraft((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIdx: number, optIdx: number, value: string) => {
    setDraft((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options] as [string, string, string, string];
        nextOpts[optIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const addQuestion = () => {
    setDraft((prev) => [
      ...prev,
      {
        id: generateId('q'),
        prompt: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: '',
      },
    ]);
  };

  const removeQuestion = (index: number) => {
    if (draft.length <= 1) {
      setError('至少需要保留 1 題題目');
      return;
    }
    setDraft((prev) => prev.filter((_, i) => i !== index));
    setError('');
  };

  const loadPresetBank = async (bankId: string) => {
    const bank = await loadQuestionBank(bankId);
    if (!bank) return;
    setDraft(cloneQuestions(bank.questions));
    setError('');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quick-quiz-questions.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new Error('JSON 必須是非空的題目陣列');
        }
        const normalized: QuizQuestion[] = parsed.map((item, idx) => {
          if (
            !item ||
            typeof item.prompt !== 'string' ||
            !Array.isArray(item.options) ||
            item.options.length !== 4
          ) {
            throw new Error(`第 ${idx + 1} 題格式不正確（需包含 prompt 與 4 個 options）`);
          }
          const ci = Number(item.correctIndex);
          return {
            id: typeof item.id === 'string' ? item.id : generateId('q'),
            prompt: item.prompt,
            options: item.options.map(String) as [string, string, string, string],
            correctIndex: (ci >= 0 && ci <= 3 ? ci : 0) as 0 | 1 | 2 | 3,
            explanation: typeof item.explanation === 'string' ? item.explanation : '',
          };
        });
        setDraft(normalized);
        setError('');
      } catch (err) {
        setError(err instanceof Error ? err.message : '匯入失敗');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSave = () => {
    const invalidIdx = draft.findIndex(
      (q) => !q.prompt.trim() || q.options.some((o) => !o.trim())
    );
    if (invalidIdx !== -1) {
      setError(`第 ${invalidIdx + 1} 題尚有空白題目或選項，請填寫完整`);
      return;
    }
    onSave(draft);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-stone-900/50 p-3 backdrop-blur-sm sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  編輯題庫{bankName ? `｜${bankName}` : ''}（共 {draft.length} 題）
                </h2>
                <p className="text-xs text-stone-500">
                  儲存後會同步至「自訂題庫」並保留在瀏覽器中，支援匯入 / 匯出 JSON
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 bg-stone-50/70 px-5 py-2.5 sm:px-6">
              <button
                onClick={addQuestion}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-600"
              >
                <Plus className="h-3.5 w-3.5" /> 新增題目
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50">
                <Upload className="h-3.5 w-3.5" /> 匯入 JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImport}
                />
              </label>
              <button
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50"
              >
                <Download className="h-3.5 w-3.5" /> 匯出 JSON
              </button>

              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-stone-400">
                  載入範本：
                </span>
                {BUILTIN_QUESTION_BANKS.map((bank) => (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => loadPresetBank(bank.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <span>{bank.icon}</span>
                    {bank.name}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="mx-5 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 sm:mx-6">
                {error}
              </div>
            )}

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
              {draft.map((q, qIdx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-stone-200/80 bg-stone-50/40 p-4"
                >
                  <div className="mb-2.5 flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-xs font-extrabold text-rose-700">
                      {qIdx + 1}
                    </span>
                    <input
                      type="text"
                      value={q.prompt}
                      onChange={(e) =>
                        updateQuestion(qIdx, { prompt: e.target.value })
                      }
                      placeholder="輸入題目內容..."
                      className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-semibold text-stone-900 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                    />
                    <button
                      onClick={() => removeQuestion(qIdx)}
                      title="刪除題目"
                      className="rounded-xl p-2 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isCorrect = q.correctIndex === optIdx;
                      return (
                        <div key={optIdx} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(qIdx, {
                                correctIndex: optIdx as 0 | 1 | 2 | 3,
                              })
                            }
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
                              isCorrect
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-stone-300 bg-white text-stone-500 hover:border-emerald-400'
                            }`}
                            title="設為正確答案"
                          >
                            {isCorrect ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              OPTION_LABELS[optIdx]
                            )}
                          </button>
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              updateOption(qIdx, optIdx, e.target.value)
                            }
                            placeholder={`選項 ${OPTION_LABELS[optIdx]}`}
                            className={`flex-1 rounded-xl border px-3 py-1.5 text-sm outline-none transition ${
                              isCorrect
                                ? 'border-emerald-300 bg-emerald-50/40 font-semibold text-emerald-950 focus:border-emerald-500'
                                : 'border-stone-200 bg-white text-stone-800 focus:border-rose-400'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={q.explanation || ''}
                    onChange={(e) =>
                      updateQuestion(qIdx, { explanation: e.target.value })
                    }
                    placeholder="選填：揭曉答案時顯示的補充解析"
                    className="mt-2.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 outline-none focus:border-rose-400"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-stone-100 bg-stone-50/60 px-5 py-3.5 sm:px-6">
              <button
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-stone-600 transition hover:bg-stone-200/70"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                className="rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-105"
              >
                儲存並套用
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
