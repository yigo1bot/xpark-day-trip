# XPARK一日遊｜互動旅遊手札

專為 **2026/12/10（週四）自駕單日小旅行** 打造的簡潔現代旅遊手札靜態網站，支援手機版 RWD，方便出發前查閱與旅途中邊走邊看。

## 行程路線與特色

- **地理順路時間軸**：`新莊住家 (10:00)` → `青園國小周邊路邊停車 (10:50)` → `桃園 Xpark (11:05)` → `桃園橫山書法藝術館 (14:15)` → `取車平安返家 (16:20)`。
- **一次停車雙景點步行串連**：青園國小位於 Xpark（步行約 7–9 分鐘）與橫山書法藝術館（步行約 4–5 分鐘）正中央，省去重複移車找位困擾。
- **行程附近停車標示（含路邊停車）**：內建 6 處青埔周邊實地停車點（包含 **路邊停車格** 與 **地下／大型停車場**），在地圖上以專屬 `P` 標記呈現，並於景點卡片與「周邊停車」頁籤提供費率、步行距離、地圖定位與一鍵導航。
- **Leaflet + OpenStreetMap 互動地圖**：點擊行程卡片或停車項目即可平滑移動至該位置並顯示資訊卡；提供「全程總覽」、「聚焦青埔區」、「停車標記」與「顯示回程線」快速控制。
- **Google Maps 一鍵導航**：每個景點與停車點皆提供 Google Maps 導航按鈕（自動依自駕／步行切換模式），頁首亦提供全程自駕路線連結。
- **手札備註與打卡自動儲存**：每個站點的備註欄皆可直接編輯，與造訪打卡狀態自動儲存至瀏覽器 `localStorage`。

## 專案結構

```text
xpark-day-trip/
├── index.html          # 網頁主入口
├── css/
│   └── styles.css      # 現代旅遊手札樣式與手機版 RWD
├── js/
│   ├── itinerary.js    # 行程時間軸、座標與周邊停車資料（含路邊停車）
│   └── app.js          # 時間軸渲染、停車清單、Leaflet 地圖連動與儲存邏輯
├── assets/
│   └── favicon.svg     # 網站圖示
├── vercel.json         # Vercel 靜態部署設定
├── .nojekyll           # 停用 GitHub Pages 的 Jekyll 編譯
└── README.md
```

## 快速部署指南

本專案為純靜態網站（無需打包建置），可直接上傳至 **GitHub Pages** 或 **Vercel**：

### 部署至 GitHub Pages
1. 在 GitHub 建立新 Repository，將本資料夾所有檔案推送至 `main` 分支。
2. 前往 **Settings → Pages**。
3. 在 **Build and deployment → Source** 選擇 **Deploy from a branch**，分支選 `main`、資料夾選 `/ (root)` 後儲存。
4. 等待約 1–2 分鐘即可透過 `https://<你的帳號>.github.io/<Repository名稱>/` 瀏覽。

### 部署至 Vercel
1. 登入 [Vercel](https://vercel.com/)，點擊 **Add New… → Project** 匯入 Repository（或於本資料夾執行 `npx vercel`）。
2. Framework Preset 保持 **Other**，點擊 **Deploy** 即可立即上線。

## 本地預覽

可直接開啟 `index.html`，或啟動本機靜態伺服器預覽：

```bash
python -m http.server 8080
# 或
npx serve .
```

再使用瀏覽器開啟 `http://localhost:8080`。
