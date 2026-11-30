# Firebase 建立步驟（約 10 分鐘）

這套分組系統用 Firebase 做「即時同步」：學生在平板上送出、隊長暗選卡牌，投影畫面馬上更新。
一個班級的用量完全在免費的 **Spark 方案**內，不需要綁信用卡。

> 以下的「截圖位置」是指你在畫面上應該看到的地方，照著點就可以。

## 1. 建立 Firebase 專案

1. 打開 <https://console.firebase.google.com/>，用你的 Google 帳號登入。
2. 按「**建立專案**」（或「新增專案」）。
3. 專案名稱輸入例如 `class-grouping`，按繼續。
4. 「Google Analytics」可以**關閉**（用不到），按「建立專案」。
5. 記下畫面上的**專案 ID**（名稱下方的小字，例如 `class-grouping-1a2b3`）。

## 2. 啟用登入方式

1. 左側選單 →「**建構**」→「**Authentication**」→ 按「開始使用」。
2. 「Sign-in method（登入方式）」分頁：
   - 點「**Google**」→ 開啟 → 選擇你的支援電子郵件 → 儲存。（老師登入用）
   - 點「**匿名**」→ 開啟 → 儲存。（學生不用帳號，就是靠這個）
3. 同一頁上方切到「**設定**」→「**授權網域**」→「新增網域」，加入：
   - `t00509-stack.github.io`（GitHub Pages 的網址；若你的帳號不同，換成 `你的帳號.github.io`）

## 3. 建立 Realtime Database

1. 左側選單 →「建構」→「**Realtime Database**」→「建立資料庫」。
2. 位置選「**新加坡 (asia-southeast1)**」，離台灣最近、最快。
3. 安全規則先選「**以鎖定模式啟動**」，按「啟用」。（下一步會換成我們寫好的規則）
4. 建好後畫面上方會有一個網址，例如
   `https://class-grouping-1a2b3-default-rtdb.asia-southeast1.firebasedatabase.app/`，記下來。

## 4. 部署安全規則

安全規則決定「誰可以看什麼」：學生看不到別人的志願和票數，投影畫面讀不到私密資料。

在 VS Code 打開這個專案的終端機：

```bash
npm install
npx firebase login                 # 會開瀏覽器讓你登入 Google
npx firebase use --add             # 選剛剛建立的專案，別名輸入 default
npx firebase deploy --only database
```

看到 `Deploy complete!` 就完成了。

> 也可以手動：Realtime Database →「規則」分頁，把 `database.rules.json` 的內容整個貼上，按「發布」。

## 5. 把設定貼進程式

1. Firebase 主控台左上角齒輪 →「**專案設定**」→「一般」分頁，往下捲到「您的應用程式」。
2. 按 `</>`（網頁）圖示 → 應用程式暱稱輸入 `web` →「註冊應用程式」（不用勾 Hosting）。
3. 畫面會出現一段 `const firebaseConfig = { ... }`。
4. 打開 `src/firebase/config.ts`，把裡面的值換成你的：

```ts
export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIza……',
  authDomain: 'class-grouping-1a2b3.firebaseapp.com',
  databaseURL: 'https://class-grouping-1a2b3-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'class-grouping-1a2b3',
  appId: '1:……:web:……',
};
```

> 這些值會出現在網頁原始碼中，**不是密碼**，可以放心提交到 GitHub。真正的保護靠第 4 步的安全規則。

5. 也把 `.firebaserc` 裡的 `your-firebase-project-id` 換成你的專案 ID。

## 6. 開啟 GitHub Pages

1. GitHub 儲存庫 →「Settings」→「Pages」。
2. 「Build and deployment」的 Source 選「**GitHub Actions**」。
3. 把程式推到 `main` 分支，Actions 會自動測試、建置並部署。
4. 完成後網址是 `https://t00509-stack.github.io/class-grouping/`。

## 7. 試試看

- 老師遙控頁：`https://t00509-stack.github.io/class-grouping/remote.html`
- 首頁（學生輸入房號）：`https://t00509-stack.github.io/class-grouping/`

上課前請照著 [rehearsal-checklist.md](rehearsal-checklist.md) 演練一次。

## 常見問題

| 狀況 | 解法 |
|---|---|
| 老師登入跳出 `auth/unauthorized-domain` | 第 2 步的「授權網域」沒加到 GitHub Pages 網址 |
| 學生頁一直轉圈或顯示「沒有權限」 | 匿名登入沒開，或第 4 步規則沒部署 |
| 畫面顯示「尚未設定 Firebase」 | `src/firebase/config.ts` 還是範例值 |
| 想在自己電腦上演練、不連真正的 Firebase | 見 README 的「本機模擬器演練」 |
