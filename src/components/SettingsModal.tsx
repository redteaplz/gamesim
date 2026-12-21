import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Database, Laptop, Trash2, X } from 'lucide-react';
import {
  getEnvFirebaseConfig,
  getStoredFirebaseConfig,
  saveStoredFirebaseConfig,
} from '../platform/firebaseConfig';
import type { FirebaseClientConfig, TransportMode } from '../platform/types';

interface SettingsModalProps {
  open: boolean;
  mode: TransportMode;
  onClose: () => void;
  onConfigChanged: () => void;
}

const EXAMPLE_SNIPPET = `{
  "apiKey": "AIzaSy...",
  "authDomain": "your-project.firebaseapp.com",
  "databaseURL": "https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app",
  "projectId": "your-project",
  "appId": "1:123456:web:abcdef"
}`;

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  mode,
  onClose,
  onConfigChanged,
}) => {
  const [rawJson, setRawJson] = useState('');
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open) {
      const stored = getStoredFirebaseConfig();
      setRawJson(stored ? JSON.stringify(stored, null, 2) : '');
      setError('');
    }
  }, [open]);

  const envConfig = getEnvFirebaseConfig();

  const handleSave = () => {
    if (!rawJson.trim()) {
      setError('請先貼上 Firebase 設定 JSON');
      return;
    }
    try {
      const parsed = JSON.parse(rawJson) as Partial<FirebaseClientConfig>;
      if (
        !parsed.apiKey ||
        !parsed.databaseURL ||
        !parsed.projectId ||
        !parsed.appId
      ) {
        throw new Error('缺少必要欄位：apiKey、databaseURL、projectId、appId');
      }
      saveStoredFirebaseConfig({
        apiKey: parsed.apiKey,
        authDomain: parsed.authDomain || `${parsed.projectId}.firebaseapp.com`,
        databaseURL: parsed.databaseURL,
        projectId: parsed.projectId,
        storageBucket: parsed.storageBucket,
        messagingSenderId: parsed.messagingSenderId,
        appId: parsed.appId,
      });
      onConfigChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'JSON 解析失敗');
    }
  };

  const handleClear = () => {
    saveStoredFirebaseConfig(null);
    setRawJson('');
    setError('');
    onConfigChanged();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  連線模式設定
                </h2>
                <p className="text-xs text-stone-500">
                  未設定 Firebase 時會自動使用本機即時同步模式
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div
                className={`flex items-start gap-3 rounded-2xl border p-4 ${
                  mode === 'firebase'
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : 'border-amber-200 bg-amber-50/70 text-amber-950'
                }`}
              >
                {mode === 'firebase' ? (
                  <Database className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <Laptop className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                )}
                <div className="text-xs leading-relaxed">
                  <div className="text-sm font-extrabold">
                    目前模式：
                    {mode === 'firebase'
                      ? 'Firebase Realtime Database（跨裝置即時連線）'
                      : '本機模擬模式（多開分頁即時同步）'}
                  </div>
                  <p className="mt-1 opacity-85">
                    {mode === 'firebase'
                      ? '已連接雲端資料庫，所有玩家都能用手機輸入房號一起作答！'
                      : '適合單機測試：可開兩個分頁輸入同一個房號對戰，或於等待室「加入模擬玩家」立即體驗。'}
                  </p>
                </div>
              </div>

              {envConfig && (
                <div className="rounded-xl bg-stone-100 px-3.5 py-2 text-xs text-stone-600">
                  偵測到建置期環境變數（<code className="font-mono">VITE_FIREBASE_*</code>），
                  專案 ID：<strong className="text-stone-900">{envConfig.projectId}</strong>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-700">
                  貼上 Firebase Web App 設定（JSON，僅儲存於此瀏覽器 localStorage）
                </label>
                <textarea
                  value={rawJson}
                  onChange={(e) => {
                    setRawJson(e.target.value);
                    setError('');
                  }}
                  placeholder={EXAMPLE_SNIPPET}
                  rows={6}
                  className="w-full rounded-2xl border border-stone-200 bg-stone-50 p-3 font-mono text-xs text-stone-800 outline-none focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
                />
                <p className="mt-1.5 text-[11px] text-stone-500">
                  提示：部署到 GitHub Pages 時，建議改用 GitHub Secrets 設定
                  <code className="mx-1 rounded bg-stone-100 px-1">VITE_FIREBASE_*</code>
                  讓所有玩家打開網址就能直接連線。
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-stone-100 bg-stone-50/70 px-6 py-3.5">
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-800"
              >
                <Trash2 className="h-3.5 w-3.5" /> 清除並切回本機模式
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-stone-600 transition hover:bg-stone-200/70"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-stone-800"
                >
                  儲存並套用
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
