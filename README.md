# Score Viewer

學校內網用的全年級成績查閱工具。校內使用者免登入即可查看具名成績，只有管理員能上傳 CSV。**不要把站台或 API 對外網公開。**

## 使用方式

1. 管理員打開「上傳成績單」，用帳號密碼登入，輸入標題並選擇 CSV。
2. 檢查班級數、學生數和缺分數，按「確認儲存成績單」。完整標題不可重複，不會覆蓋舊資料。
3. 從側邊欄選成績單。標題如 `115年上學期/第一次段考/二年級`，會依 `/` 分層。
4. 「成績表」可複選班級與顯示科目、搜尋姓名或座號、排序；「圖表」可看箱型圖、各科平均、班級比較和分數分布。

### CSV 格式

使用 UTF-8（可含 BOM）。第一版支援下列表頭；欄位順序可交換，不得缺欄、重複或新增欄位。

```csv
班級,座號,姓名,國文,英文,數學,自然,社會,作文
201,1,測試學生,80,85,90,70,,4
```

百分制科目接受 0–100 分（最多兩位小數），作文接受 0–6 整數級分，同班座號不得重複。每次上限 5,000 筆、HTTP 上傳請求上限 1 MB。原始空白保留缺分標記，但在表格和統計一律按 `0` 計；上例總成績為 `329`。總成績加總全部科目，包含作文，不受欄位顯示開關影響。

## 本機啟動

```bash
nvm use
pnpm install --frozen-lockfile
cp .env.example .env
# 產生 BETTER_AUTH_SECRET 並填入 .env（openssl rand -base64 32）
pnpm db:migrate
pnpm admin create
pnpm dev
```

瀏覽 `http://localhost:3000`。正式部署、備份和 `admin` 指令參考 [BOOTSTRAP.md](./BOOTSTRAP.md)。

驗證：`pnpm verify`（型別、Biome、單元／API 測試、build、正式模式 HTTP 冒煙測試）。工程規範見 [AGENTS.md](./AGENTS.md)、[FRONTEND.md](./FRONTEND.md)、[BACKEND.md](./BACKEND.md)。
