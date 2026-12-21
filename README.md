# 派對遊戲

以 **GitHub Pages（前端靜態託管）+ Firebase Spark 免費計畫（Auth + Realtime Database）** 打造的可擴充派對 / 桌遊即時連線平台。

首發主打遊戲：**⚡ 快問快答**
- 內建多分類題庫：**🧠 常識（10 題）**、**⚡ 動漫（10 題）**、**🎵 音樂（10 題）**、**🎲 綜合隨機（30 題）**，並支援 **✏️ 自訂題庫**
- 預設 **10 題**、每題 **30 秒**作答（房主可在等待大廳自由切換題庫、調整題數與秒數）
- **速度計分**：答錯 / 逾時 0 分；答對獲得 `500` 基本分 + 最多 `500` 速度加分（越快作答分數越高，最高 `1,000` 分/題）
- 整合式大廳：建立房間只需輸入遊戲 ID 與選擇遊戲模式；題庫選擇與頭像切換皆整合於等待大廳中
- **一鍵分享邀請網址**：支援複製 `?room=房號` 邀請連結與系統原生分享，朋友點擊網址自動帶入房號即可加入
- **互動式圖示等待大廳**：類似 Among Us 的 2.5D 休息室畫面，中央設有大桌子與環繞座椅，新玩家加入會從天而降並於房內隨機走動或自動入座（也可點擊地板或空椅子操控自己角色）
- 即時顯示已作答人數、各選項作答分布、補充解析、連對紀錄、Top 3 頒獎台與完整排名
- 內建 **題庫編輯器**：支援直接修改題目、增刪題目、匯入 / 匯出 JSON，並儲存於本地自訂題庫
- **免設定也能玩**：未設定 Firebase 時會自動啟用「本機模擬模式」，可透過多個分頁即時對戰，或一鍵「加入模擬玩家」測試完整流程！

---

## 本機開發

```bash
npm install
npm run dev
```

建置與型別檢查：

```bash
npm run build
```

---

## 串接 Firebase 免費 Spark 計畫（跨裝置即時連線）

1. 到 [Firebase Console](https://console.firebase.google.com/) 建立免費 Spark 計畫專案。
2. 啟用 **Authentication → Sign-in method → 匿名登入（Anonymous）**。
3. 啟用 **Realtime Database**（建議選擇靠近的區域，例如 `asia-southeast1`），並貼上專案內的 [`database.rules.json`](./database.rules.json) 規則。
4. 在 **專案設定 → 你的應用程式（Web）** 複製 Firebase Config。
5. 選擇任一種方式填入設定：
   - **方式 A（本機測試 / 單一瀏覽器）**：打開網頁右上角「本機模擬模式」按鈕，直接貼上 JSON 設定儲存。
   - **方式 B（GitHub Pages 正式上線）**：到 GitHub Repo 的 **Settings → Secrets and variables → Actions** 新增以下 Secrets：
     - `VITE_FIREBASE_API_KEY`
     - `VITE_FIREBASE_AUTH_DOMAIN`
     - `VITE_FIREBASE_DATABASE_URL`
     - `VITE_FIREBASE_PROJECT_ID`
     - `VITE_FIREBASE_STORAGE_BUCKET`
     - `VITE_FIREBASE_MESSAGING_SENDER_ID`
     - `VITE_FIREBASE_APP_ID`
   - **方式 C（本機環境變數）**：複製 `.env.example` 為 `.env.local` 並填入數值。

---

## 部署到 GitHub Pages

1. 將程式碼推送至 `main` 或 `master` 分支。
2. 到 GitHub Repo 的 **Settings → Pages → Build and deployment**，將 Source 設為 **GitHub Actions**。
3. 每次 push 後，`.github/workflows/deploy.yml` 會自動建置並部署至 GitHub Pages。

---

## 專案結構（方便擴充其他遊戲）

```text
src/
├── platform/
│   ├── adapters/
│   │   ├── localAdapter.ts      # 本機 BroadcastChannel + localStorage 即時同步
│   │   └── firebaseAdapter.ts   # Firebase Auth + Realtime Database 即時同步
│   ├── firebaseConfig.ts        # 讀取 env / localStorage Firebase 設定
│   ├── gameRegistry.ts          # 遊戲註冊表（新增桌遊 / 猜歌大賽只需註冊在這裡）
│   ├── roomService.ts           # 統一 Adapter 入口
│   ├── types.ts                 # 平台共用型別
│   └── utils.ts                 # 房號產生、音效回饋、格式化
├── games/
│   └── quick-quiz/              # 快問快答模組
│       ├── questionBanks.ts     # 常識 / 動漫 / 音樂（各 10 題）、綜合隨機與自訂題庫
│       ├── scoring.ts           # 速度加分與結算邏輯
│       ├── QuestionEditorModal.tsx
│       ├── QuickQuizView.tsx
│       └── types.ts
└── components/
    ├── LobbyView.tsx            # 整合式大廳（遊戲 ID、模式、人數上限與開房 / 加入）
    ├── LobbyRoomStage.tsx       # 2.5D 互動圓桌休息室（飲水機、街機、掉落與答題動畫）
    └── WaitingRoomView.tsx      # 等待大廳（頭像/顏色、題庫與規則設定）
```
