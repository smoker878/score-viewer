# 後端｜Score Viewer

## API 與持久化

| 端點 | 權限與作用 |
| --- | --- |
| `GET /api/reports` | 校內免登入；列出成績單 ID 和標題。 |
| `GET /api/reports/:id` | 校內免登入；取單份成績單與明細。 |
| `POST /api/reports/preview` | 管理員；驗證 CSV 和標題，回傳摘要，不寫入。 |
| `POST /api/reports` | 管理員；重新驗證，以 SQLite transaction 寫入全份。 |
| `POST /api/reports/:id/preview` | 管理員；預覽取代用 CSV，不寫入，允許沿用原標題。 |
| `PATCH /api/reports/:id` | 管理員；可修改標題與各科滿分，或以新版 CSV 取代所有明細。 |
| `DELETE /api/reports/:id` | 管理員；永久刪除成績單與其所有明細。 |

標題按 `/` 切分並修剪各段空白；拒絕空段。資料庫以唯一索引保護完整標題，重複回 `409 DUPLICATE_TITLE`。同份成績單內班級和座號唯一；CSV 錯誤回列號、欄名及原因，不回顯整筆資料。限制 HTTP body 為 1 MB、每份 5,000 筆。

CSV 必須包含班級、座號、姓名；其餘欄位為科目，名稱不可空白或重複，最多 60 字。預覽及上傳需提供 `subjects`（依 CSV 科目順序排列的 `{ label, max }` 陣列）。每份成績單的科目設定以 JSON 存在 `score_report.subjects`，明細 `scores` 按相同順序存放，查詢單份成績單會回傳兩者。滿分須大於 0，最多兩位小數；作文成績仍只接受整數。

空白分數存 `null`，與實際 `0` 區分；前端表格與統計以 `0` 計入。只存解析後資料，不保留原始 CSV。新增 `subjects` 欄位的 migration 須套用在沒有舊成績單的 DB；本次不回填既有成績單。現有 `note` 表只為保留舊資料，不掛 API；不要改寫舊 migration 或自行刪表。

修改與取代保留成績單 ID；未提供 CSV 時，`maxUpdates` 只包含有變更的 `{ label, max }`，依科目名稱在交易內合併，維持既有科目順序。新滿分不得低於已有的成績。取代時重新驗證 CSV，以單一交易更新科目設定、替換明細並套用標題變更。刪除明細與成績單也在同一交易完成。

## 認證與授權

- Better Auth 持有 credential hash 與 cookie session；用 username 登入，HTTP 不提供註冊、Email 登入、帳號管理或密碼變更。
- 只有伺服器 `admin` CLI 能建立及重設管理員。SQLite 的 `isAdmin` 預設 false；上傳入口由 Hono 驗證 session 和管理員資格，不能只靠前端。
- Better Auth 必填的 Email 使用不可投遞的內部占位值，不要求輸入或寄信。CLI 用 Better Auth 的密碼雜湊，重設時在同一交易撤銷舊 session。

## 工程與安全

- 在 `src/server/<feature>/` 放路由、驗證和模型；路由維持 chained Hono，輸入用 `zValidator`，錯誤走共用 wrapper；Better Auth 保留原生回應。
- API 使用 `no-store`。沿用 Hono 限流、安全標頭與 request ID，只記錄路由樣板和狀態，不記錄具名資料或認證資訊。
- 只在校內網路或 VPN 部署整站，不讓 CDN／外網快取具名資料。測試使用記憶體或臨時 SQLite 和虛構學生。
