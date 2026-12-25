# 🦉 單字探險室（Vocabulary Practice）

專為小學生設計的英文單字複習 Web App，支援 **iPad（搭配 Apple Pencil 隨手寫）**、手機與電腦瀏覽器。採純靜態網頁＋模組化 JSON 題庫架構，可直接託管於 GitHub Pages，免後端、免登入、免額外 API 費用。

🌐 **線上使用（GitHub Pages）**：`https://yenting1117.github.io/vocabulary-practice/`

---

## ✨ 主要功能

- **四階段學習與複習考流程**
  1. **📖 單字學習卡**：美式英語語音朗讀（支援正常／慢速清晰切換）、隱藏中文／隱藏英文釋義自我考驗、卡片／總表檢視切換。
  2. **🔊 聽寫測驗**：每題前方附大顆喇叭按鈕，點擊唸出單字讓小朋友直接聽寫，另附慢速再唸、中文提示與字數提示。
  3. **✍️ 英譯寫單字**：聽或看英文釋義拼出單字，支援字數提示、打亂題目、整頁作答後一次批改與「只重練錯題」。
  4. **🧩 句子填空**：在生活化例句中填入正確單字／片語，支援首尾字母提示與中文提示。
- **書櫃式單元架構**
  - 頂部精簡導覽列 ＋ 側邊滑出式「書櫃抽屜」，支援多本教材／學期歸檔、可折疊章節（Module）。
  - 裝置本機自動記憶「上次練到哪一課」，並可一鍵「📌 設為本週進度」，學期中無需更動程式碼。
- **iPad + Apple Pencil 最佳化**
  - 寬敞加高作答框、自動關閉系統自動更正／自動大寫、相容 iPadOS 隨手寫彎引號、附一鍵清除按鈕與作答進度條。
- **雙小朋友帳號獨立進度（Victoria ＆ Amelia）**
  - 每次開啟網頁都會跳出「今天是誰要練習？」大按鈕選擇畫面，各自獨立保存學習星星、連勝、本週進度釘選、金幣與電子寵物，並支援依小朋友區分專屬教材與備份／還原存檔碼。
- **🔤 自然發音特訓室（Phonics Lab，完整 8 階系統複習）**
  - Victoria 與 Amelia 皆可由頁首「🔤 發音特訓」進入，涵蓋短母音 CVC、魔法 e 變身對比、母音團隊、子音群 Blends、合體子音與無聲字母（`sh/ch/th/wh/ph/kn/wr`）、霸道 R（`ar/or/er/ir/ur/are/air`）、雙母音（`oi/oy/ou/ow/oo/au/aw`）與「陌生字解碼實戰（含 `knife / share / live` 等合體與例外字）」。
  - 採免手寫快閃點選設計（亮色拆音規則卡 → 🎧 聽音抓積木 → ⚡ 看字抓規則 → 🎲 全範圍 10 題大亂鬥），附連擊 Combo 與每日金幣獎勵。
- **電子寵物與金幣獎勵機制**
  - 首次進入可自選 6 隻互動式小寵物之一（**🐹 黃金小倉鼠、🐱 小橘貓、🐶 小柴犬、🐰 小白兔、🐷 粉紅小豬、🐼 萌萌貓熊**）並自訂名字。
  - 完成預習、聽寫、英譯、句子填空與訂正錯題即可賺取金幣（同一單元同一關卡每日限領一次，鼓勵複習舊單元而非重複刷同題）。
  - 寵物小屋支援**餵零食（小餅乾 / 草莓鬆餅 / 豪華聖代）、免費抓抓下巴、免費打掃餅乾屑與香香泡泡澡**，累積親密度升級，永遠不餓死、不懲罰。
- **集星鼓勵機制**
  - 每單元 4 顆星（預習 ⭐、聽寫 ⭐／滿分 🌟、英譯 ⭐／滿分 🌟、句子填空 ⭐／滿分 🌟），搭配過關彩帶動畫、可靜音音效、稱號升級與連續練習天數 `🔥`。

---

## 📱 iPad 加入主畫面（像獨立 App 一樣使用）

1. 用 iPad **Safari** 打開 GitHub Pages 網址。
2. 點右上角 **分享按鈕** → 選擇 **「加入主畫面」**。
3. 桌面會出現專屬的小貓頭鷹圖示與名稱「**單字探險室**」，點開即可全螢幕使用。

---

## 💻 本機預覽與驗證

由於網頁透過 `fetch()` 讀取 `data/` 內的 JSON 檔案，直接雙擊 `index.html` 會受限於瀏覽器本機安全性限制。請使用以下任一方式預覽：

- **方法 1（最簡單）**：直接雙擊專案資料夾內的 [`preview.bat`](./preview.bat)，會自動啟動本機伺服器並開啟瀏覽器。
- **方法 2（終端機）**：
  ```powershell
  node scripts/preview.mjs
  ```
  > 啟動後會同時顯示電腦網址（`http://localhost:3000`）與區網網址（`http://192.168.x.x:3000`），iPad 連同一個 Wi-Fi 即可在 `git push` 前直接實測。

---

## 📸 開學匯入新教材流程（搭配內建 AI Skill）

本專案已內建 Workspace Skill：[`.agents/skills/import-vocab/SKILL.md`](./.agents/skills/import-vocab/SKILL.md)，每半年開學拿到新單字課本時，不需記憶檔案格式：

1. 用手機拍好新課本的單字頁照片（可一次拍多頁）傳到電腦。
2. 用支援 Agent Skills 的 AI 工具（如 Antigravity）開啟本專案資料夾，將照片拖入對話並輸入：
   > 「開學了，請用 `import-vocab` skill 幫我把這些照片建進新教材《To The Top 1》（2026 下學期），設為預設教材，舊的先歸檔。」
3. 確認 AI 列出的單字校對表無誤後，AI 會自動產生單元 JSON、更新 `data/catalog.json` 並執行格式驗證。
4. 確認資料檢查通過並推送上 GitHub：
   ```powershell
   node scripts/validate-data.mjs
   git add .
   git commit -m "Add new semester vocabulary"
   git push
   ```
5. 等待約 30～60 秒 GitHub Pages 更新完成，小朋友的 iPad 重新整理即可看到新教材。

---

## 📁 專案結構

```text
vocabulary-practice/
├── index.html                        # 網頁主體（雙帳號、學習介面、書櫃抽屜、金幣與集星）
├── js/
│   ├── pet.js                        # 電子寵物模組（6 隻互動式 SVG 寵物、零食／抓抓／打掃／聖誕小商店）
│   └── phonics-trainer.js            # 自然發音特訓室模組（8 階規則卡、聽音抓積木、看字抓規則、大亂鬥）
├── manifest.json                     # PWA / 主畫面名稱與圖示設定
├── preview.bat                       # Windows 雙擊本機預覽啟動檔
├── assets/
│   ├── apple-touch-icon.png          # iPad / iPhone 主畫面圖示 (180x180)
│   ├── icon-192.png                  # App 圖示 (192x192)
│   └── icon-512.png                  # 高解析 App 圖示 (512x512)
├── data/
│   ├── catalog.json                  # 書櫃總目錄（教材、章節、單元索引）
│   └── to-the-top-beginners/         # 各教材資料夾（每單元一個獨立 JSON）
│       ├── 1a.json
│       └── ...
├── scripts/
│   ├── preview.mjs                   # 零相依本機預覽伺服器（支援同 Wi-Fi 連線）
│   └── validate-data.mjs             # 題庫 JSON 格式與填空挖空完整性驗證腳本
└── .agents/
    └── skills/
        └── import-vocab/SKILL.md     # 課本拍照轉單字庫自動化 Skill 規範
```
