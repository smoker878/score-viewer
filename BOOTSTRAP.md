# Score Viewer｜初始化與維運

## 啟動

本機步驟見 [README.md](./README.md)。直接跑 Node.js 的正式模式使用 `pnpm build` 和 `pnpm start`；啟動時會對設定的 SQLite 套用 migrations。

Docker Compose：

```bash
cp .env.example .env
# 填入 BETTER_AUTH_SECRET（openssl rand -base64 32）
docker compose up -d --build
docker compose exec app node scripts/admin.mjs create
```

Compose 預設只綁 `127.0.0.1:3000`。提供校內存取前，先以學校防火牆、反向代理或 VPN 限制整個站台與 API 的來源，並設定 HTTPS；`BETTER_AUTH_URL` 要等於瀏覽器實際使用的 origin。不要配置對外網的轉發。

## 管理員 CLI

| 本機 | Docker 容器內 | 說明 |
| --- | --- | --- |
| `pnpm admin create` | `node scripts/admin.mjs create` | 建立管理員，帳號使用 3–30 個英數字或底線，不分大小寫。 |
| `pnpm admin list` | `node scripts/admin.mjs list` | 列出管理員帳號，不輸出密碼、雜湊或 Email。 |
| `pnpm admin reset-password` | `node scripts/admin.mjs reset-password` | 修改指定管理員密碼並撤銷其舊 session。 |

Docker 指令加在 `docker compose exec app` 後。寫入前會要求確認 SQLite 路徑；密碼由互動終端隱藏輸入兩次（8–128 字元），不要放到命令列或日誌。舊模板建立的一般帳號不會自動取得管理權。

## 資料與更新

- Node.js 直接運行由 `DB_PATH` 選 SQLite；Docker 使用 `/app/data/app.sqlite`，由 `app-data` volume 持久保存。
- 更新前備份 SQLite，限制備份讀取權限。不要使用 `docker compose down -v` 清空成績。
- 核對 migration 與資料庫目標後才啟動新版本；不要改寫已套用的 migration。舊模板的 `note` 資料表仍保留，網站不再提供 `notes` 功能。
- 導入每份成績單的科目滿分設定後，若舊 DB 已有成績單，請備份後改用新的 DB，再建立管理員並重新匯入。此版本不回填舊成績單。
- 不提交、外傳或公開具名 CSV、SQLite 和備份。上傳測試使用虛構資料。
