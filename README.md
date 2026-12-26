# 森林好朋友・班級分組系統

> 沒有人落單，也沒有人被當眾看出是「最後才被挑的」。

國小高年級用的分組網頁，有兩種模式：

- **意願配對**：學生排出想同組的同學（數量不限），系統找出整體最滿意的分法；沒填志願、沒人選的同學會被放進他自己想去的組，只在老師端標示。
- **隊長選秀**：投票選隊長 → 同學填問卷變成「不寫名字」的神秘卡牌 → 隊長在平板上同時暗選，撞卡就擲筊 → 全部選完才一起揭曉名字。

四種頁面：

| 頁面 | 網址 | 誰用 |
|---|---|---|
| 首頁 | `index.html` | 學生輸入房號 |
| 老師遙控頁 | `remote.html` | 老師的手機／平板（所有私密操作都在這） |
| 展示頁 | `display.html?room=房號` | 投影，**永遠只顯示可以公開的內容** |
| 學生頁 | `student.html?room=房號` | 學生填志願、投票、問卷 |
| 隊長選卡頁 | `captain.html?room=房號` | 隊長暗選卡牌 |

背景、隊徽、匾額、卡牌與吉祥物是用 Blender 預先算好的圖（見〈美術圖片〉），小腳印、光效與印章用程式即時繪製；系統設定「減少動態效果」時會自動關閉動畫。

## 第一次使用

### 單機版（不用任何設定，建議先用這個）

沒有設定 Firebase 時，系統自動是「單機版」：全部在老師這一台電腦上進行，資料只存在這台電腦的瀏覽器裡，不用帳號、不用網路。

1. 執行 `npm run build:offline`，把 `dist-offline/` 整個資料夾複製到教室電腦（或直接用 GitHub Pages 的網址）。
2. 點兩下 `index.html` →「打開老師控制台」→ 貼上名單 → 建立房間。
3. 按「打開投影畫面」，把那個視窗拖到投影機並全螢幕（F11）。
4. 按「打開學生填寫畫面」：學生輪流到這台電腦（或旁邊的平板）點自己的名字填寫，填完按「換下一位同學」。老師也可以在控制台幫學生代填。
5. 隊長選秀時按「打開隊長選卡畫面」：隊長輪流上來暗選，選完按「換下一位隊長」。

### 連線版（學生用自己的平板或手機）

1. 照 [docs/firebase-setup.md](docs/firebase-setup.md) 建立 Firebase 專案（約 10 分鐘，免費方案）。
2. 照 [docs/rehearsal-checklist.md](docs/rehearsal-checklist.md) 課前演練一次。

## 開發

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # 單元測試（核心邏輯、美術、動畫、頁面工具）
npm run test:rules   # 安全規則與房間操作（需要 Java，會自動啟動 Firebase 模擬器）
npm run build        # 產出 dist/
npm run build:offline  # 產出 dist-offline/（單機版，每頁一個 .html，可直接點兩下打開）
```

### 本機模擬器演練（不連真正的 Firebase）

```bash
npx firebase emulators:start --only auth,database --project demo-class-grouping
npm run dev
```

然後在每個網址後面加上 `?emulator=1`，例如 `http://localhost:5173/remote.html?emulator=1`。
模擬器模式下老師按「使用 Google 登入」會直接以測試帳號登入。

開發用的美術預覽：`http://localhost:5173/art-gallery.html`

## 架構

- `src/core/`：純邏輯（分組大小、志願分數、配對演算法、計票、擲筊、選卡狀態機、心理測驗），全部可用固定亂數種子重現。
- `src/firebase/`：資料路徑、房間操作；`database.rules.json` 是安全規則。
- `src/art/`、`src/anim/`：水墨 SVG 產生器與動畫。
- `src/pages/`：四種頁面。**老師遙控頁是唯一的裁判**，由它執行規則再寫回資料庫，所以不需要 Cloud Functions。

資料保存：結束房間時，問卷答案、志願、票數全部刪除，只把分組結果存到老師帳號底下，在老師首頁的「過去的分組結果」可以打開、列印（一張 A4）、複製或刪除；超過 24 小時沒結束的房間，下次老師登入時自動清除，已經分好的會先保存結果。

設計文件：[docs/superpowers/specs/2026-11-29-class-grouping-design.md](docs/superpowers/specs/2026-11-29-class-grouping-design.md)

## 美術圖片

`src/assets/art/` 的圖都是用 Blender 預先算好的（森林、隊徽、匾額、木框、卡牌、筊杯、吉祥物），網頁只負責平移與淡入淡出，所以平板也跑得動。要改圖時：

```bash
python scripts/art/render_scene.py <glb資料夾> <貼圖資料夾> <輸出資料夾> wide 1 40   # 也可以是 tall、frame-maple
python scripts/art/render_ui.py <輸出資料夾>                                        # 隊徽圓框、匾額、木框、卡牌、筊杯
python scripts/art/render_mascots.py <glb資料夾> <輸出資料夾>                         # 六隊的動物
python scripts/art/clouds.py                                                          # 天空的雲
```

森林與吉祥物的模型來自老師購買的 Unity 素材包。授權只允許內嵌在作品裡、不能散布模型檔，所以**這個儲存庫只放算好的圖，請不要把 glb 或原始貼圖加進來**。圖片重算後若瀑布、湖面位置有變，要同步調整 `src/art/forest.ts` 的 `WIDE`／`TALL` 座標。
