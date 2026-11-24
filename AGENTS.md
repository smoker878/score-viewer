# AGENTS.md｜Score Viewer

校內成績查閱與 CSV 匯入。修改前讀對應領域的 [FRONTEND.md](./FRONTEND.md) 或 [BACKEND.md](./BACKEND.md)；初始化與帳號維運見 [BOOTSTRAP.md](./BOOTSTRAP.md)。

## 架構與資料邊界

- TanStack Start／Router／Query／Form、React、Tailwind、shadcn、TanStack Table／Charts；後端用 Hono、Better Auth、SQLite、Drizzle、zod。
- 前端依 feature 放在 `src/features/`；自家 API 統一走 `apiClient` → `/api/*` → Hono feature route。前端不 import 後端實作，只能 import 後端型別；後端不 import React 或前端 feature，共用規則放 `src/shared/`。
- 校內可免登入讀成績，只有管理員可以寫入。校內網路是具名資料的存取邊界，登入不是查閱 API 的邊界。未確認前不變更部署、認證或資料庫操作範圍。
- 靜態公開 shell 用 SSG；實際成績與 session 由瀏覽器載入，不在 SSG 或首屏 HTML 產出學生資料。
- 私有 query 以 `["private", userId, ...]` 開頭；使用共用 session／私有快取生命週期。不得把 cookie、密碼、CSV 內容或學生資料寫入日誌、測試 fixture、公開目錄或版控。

## 工作方式

- TypeScript strict、`import type`、`#/` alias、Biome 4 空格與雙引號。不手改 generated route tree 或已套用 migration。
- 一般 API 使用 `ok`／`fail`，回應帶 request ID；Better Auth 保留原生回應。前端先檢查 `response.ok`。
- 介面先規劃有效、空、載入、失敗、送出中、401／429，再實作。可用時使用 `ux-interaction-flow` 與 `ui-design-craft`。
- 新增依賴先確認；不覆蓋未提交修改，不自行提交或部署。文件與回覆用繁體中文。

## 驗證

執行 `pnpm typecheck`、`pnpm check`、`pnpm test:run`；改路由、樣式或建置設定加 `pnpm build`，完整交付用 `pnpm verify`。Compose 變更另外執行 `docker compose config --quiet`，有環境且獲准時實測容器。前端檢查 375／768／1280 寬度，沒跑的項目明確說明。
