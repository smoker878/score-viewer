import { describe, expect, it } from "vitest";

import { reportDisplayName, reportDisplayTitle } from "#/shared/report-titles";

import { createTestApp } from "../../../test/create-test-app";
import { createAdmin } from "../auth/admin";
import { createAuth } from "../auth/service";
import { parseScores } from "./csv";

const { app, bindings, db, env, sqlite } = createTestApp();
const origin = "http://localhost:3000";
const header = "班級,座號,姓名,國文,英文,數學,自然,社會,作文";
const score = '201,1,"測試,學生",0,90.5,80,,60,6';
const csv = `\uFEFF${header}\r\n${score}\r\n202,1,測試二,50,60,60,70,80,0\r\n`;
const subjects = [
    { label: "國文", max: 100 },
    { label: "英文", max: 100 },
    { label: "數學", max: 100 },
    { label: "自然", max: 100 },
    { label: "社會", max: 100 },
    { label: "作文", max: 6 },
];

function get(path: string) {
    return app.request(`${origin}/api/${path}`, undefined, bindings);
}
function post(path: string, body: unknown, cookie = "") {
    return write("POST", path, body, cookie);
}
function write(
    method: "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
    cookie = "",
) {
    return app.request(
        `${origin}/api/${path}`,
        {
            method,
            headers: {
                Cookie: cookie,
                Origin: origin,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
        },
        bindings,
    );
}
async function adminCookie(username: string) {
    const password = "password123";
    await createAdmin(db, createAuth(db, env), { username, password });
    const login = await post("auth/sign-in/username", { username, password });
    expect(login.status).toBe(200);
    return login.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0])
        .join("; ");
}

describe("Grade report CSV", () => {
    it("parses BOM, CRLF and quoted fields, preserving the difference between 0 and missing", () => {
        const rows = parseScores(csv, subjects);
        expect(rows[0]).toEqual({
            classroom: "201",
            seat: 1,
            name: "測試,學生",
            scores: [0, 90.5, 80, null, 60, 6],
        });
    });
    it("rejects invalid ranges, malformed quoting and duplicate seats with a row and field", () => {
        expect(() =>
            parseScores(`${header}\n201,1,測試,101,90,80,70,60,6`, subjects),
        ).toThrow("第 2 列，國文");
        expect(() =>
            parseScores(`${header}\n${score}\n${score}`, subjects),
        ).toThrow("第 3 列，班級／座號");
        expect(() => parseScores(`${header}\n201,1,"無結尾`, subjects)).toThrow(
            "第 2 列：引號未關閉",
        );
    });
});

describe("Grade report API", () => {
    it("allows guest reads but requires admin for preview and writes", async () => {
        const input = { title: "學期/測試/二年級", csv, subjects };
        expect((await get("reports")).status).toBe(200);
        expect((await post("reports", input)).status).toBe(401);
        expect((await post("reports/preview", input)).status).toBe(401);
        expect((await post("reports/1/preview", input)).status).toBe(401);
        expect((await write("PATCH", "reports/1", input)).status).toBe(401);
        expect((await write("DELETE", "reports/1")).status).toBe(401);
        const cookie = await adminCookie("demoted");
        sqlite
            .prepare("UPDATE user SET is_admin = 0 WHERE username = ?")
            .run("demoted");
        expect((await post("reports", input, cookie)).status).toBe(403);
        expect((await post("reports/preview", input, cookie)).status).toBe(403);
        expect((await post("reports/1/preview", input, cookie)).status).toBe(
            403,
        );
        expect((await write("PATCH", "reports/1", input, cookie)).status).toBe(
            403,
        );
        expect(
            (await write("DELETE", "reports/1", undefined, cookie)).status,
        ).toBe(403);
        const emptyCatalog = { revision: 0, entries: [] };
        expect(
            (await write("PUT", "subject-translations", emptyCatalog)).status,
        ).toBe(401);
        expect(
            (await write("PUT", "subject-translations", emptyCatalog, cookie))
                .status,
        ).toBe(403);
    });

    it("previews without writing, rejects invalid input atomically and enforces unique full titles", async () => {
        const cookie = await adminCookie("uploader");
        const input = { title: " 學期 / 第一次 / 二年級 ", csv, subjects };
        const preview = await post("reports/preview", input, cookie);
        expect(await preview.json()).toMatchObject({
            data: {
                title: "學期/第一次/二年級",
                classrooms: 2,
                students: 2,
                missing: 1,
            },
        });
        expect(
            (
                await post(
                    "reports",
                    {
                        title: input.title,
                        csv: `${csv}201,3,錯誤,101,90,80,70,60,6`,
                        subjects,
                    },
                    cookie,
                )
            ).status,
        ).toBe(400);
        expect(await (await get("reports")).json()).toMatchObject({ data: [] });
        const upload = await post("reports", input, cookie);
        expect(upload.status).toBe(201);
        const {
            data: { id },
        } = await upload.json();
        const duplicate = await post(
            "reports",
            { ...input, title: "學期/第一次/二年級" },
            cookie,
        );
        expect(duplicate.status).toBe(409);
        expect(await duplicate.json()).toMatchObject({
            error: { code: "DUPLICATE_TITLE" },
        });
        const report = await get(`reports/${id}`);
        expect(report.headers.get("Cache-Control")).toBe("no-store");
        const { data } = await report.json();
        expect(data.titleTranslations).toEqual({});
        expect(data.subjects).toEqual(subjects);
        expect(data.rows).toHaveLength(2);
        expect(data.rows[0].scores).toEqual([0, 90.5, 80, null, 60, 6]);
        expect((await get("reports/1234")).status).toBe(404);
    });

    it("previews, saves, updates and clears optional titles without changing the Chinese path", async () => {
        const cookie = await adminCookie("title_translator");
        const input = {
            title: "學年/期中考",
            titleTranslations: { en: "  Midterm  " },
            csv,
            subjects,
        };
        const preview = await post("reports/preview", input, cookie);
        expect(await preview.json()).toMatchObject({
            data: { title: input.title, titleTranslations: { en: "Midterm" } },
        });
        const response = await post("reports", input, cookie);
        expect(response.status).toBe(201);
        const { data: report } = await response.json();
        expect(reportDisplayName(report, "en")).toBe("Midterm");
        expect(reportDisplayTitle(report, "en")).toBe("學年/Midterm");
        expect(reportDisplayTitle(report, "zh-Hant")).toBe(input.title);
        expect(await (await get("reports")).json()).toMatchObject({
            data: expect.arrayContaining([report]),
        });

        const path = `reports/${report.id}`;
        const translated = await write(
            "PATCH",
            path,
            { titleTranslations: { en: "Spring Midterm" } },
            cookie,
        );
        expect(translated.status).toBe(200);
        expect(await translated.json()).toMatchObject({
            data: {
                title: input.title,
                titleTranslations: { en: "Spring Midterm" },
            },
        });
        const title = "學年/第一次段考";
        expect((await write("PATCH", path, { title }, cookie)).status).toBe(
            200,
        );
        const replacement = await post(
            `${path}/preview`,
            { csv, subjects },
            cookie,
        );
        expect(await replacement.json()).toMatchObject({
            data: { title, titleTranslations: { en: "Spring Midterm" } },
        });
        const cleared = await write(
            "PATCH",
            path,
            { titleTranslations: { en: " " } },
            cookie,
        );
        expect(cleared.status).toBe(200);
        const { data } = await (await get(path)).json();
        expect(data.titleTranslations).toEqual({});
        expect(reportDisplayTitle(data, "en")).toBe(title);
        expect(data.rows).toHaveLength(2);
    });

    it("renames, previews and replaces a report without changing its ID, then deletes only that report", async () => {
        const cookie = await adminCookie("manager");
        const original = { title: "管理/初版", csv, subjects };
        const created = await post("reports", original, cookie);
        expect(created.status).toBe(201);
        const {
            data: { id },
        } = await created.json();
        const path = `reports/${id}`;
        const before = (await (await get(path)).json()).data;
        const other = await post(
            "reports",
            { title: "管理/保留", csv, subjects },
            cookie,
        );
        expect(other.status).toBe(201);
        const { data: kept } = await other.json();

        const renamed = await write(
            "PATCH",
            path,
            { title: " 管理 / 新版 " },
            cookie,
        );
        expect(renamed.status).toBe(200);
        const title = "管理/新版";
        expect(await (await get(path)).json()).toMatchObject({
            data: { ...before, title },
        });
        const invalid = await write(
            "PATCH",
            path,
            { title: "管理/錯誤", csv: "invalid", subjects },
            cookie,
        );
        expect(invalid.status).toBe(400);
        expect(await invalid.json()).toMatchObject({
            error: { code: "INVALID_CSV" },
        });
        const replacement = {
            csv: '資訊,姓名,班級,座號,"設計,實作"\n15.25,虛構學生,201,1,',
            subjects: [
                { label: "資訊", max: 20.5 },
                { label: "設計,實作", max: 6 },
            ],
        };
        const wrongOrder = await post(
            `${path}/preview`,
            { ...replacement, subjects: [...replacement.subjects].reverse() },
            cookie,
        );
        expect(wrongOrder.status).toBe(400);
        const lowerMax = await write(
            "PATCH",
            path,
            {
                ...replacement,
                subjects: [{ label: "資訊", max: 15 }, replacement.subjects[1]],
            },
            cookie,
        );
        expect(lowerMax.status).toBe(400);
        expect(
            (await write("PATCH", path, { title, csv: "", subjects }, cookie))
                .status,
        ).toBe(400);
        const duplicate = await write(
            "PATCH",
            path,
            { title: kept.title, ...replacement },
            cookie,
        );
        expect(duplicate.status).toBe(409);
        expect(await duplicate.json()).toMatchObject({
            error: { code: "DUPLICATE_TITLE" },
        });
        expect(
            (
                await post(
                    `${path}/preview`,
                    { title: kept.title, ...replacement },
                    cookie,
                )
            ).status,
        ).toBe(409);

        const preview = await post(`${path}/preview`, replacement, cookie);
        expect(preview.status).toBe(200);
        expect(await preview.json()).toMatchObject({
            data: { title, students: 1, classrooms: 1, missing: 1 },
        });
        expect(await (await get(path)).json()).toMatchObject({
            data: { ...before, title },
        });
        sqlite.exec(
            "CREATE TEMP TRIGGER fail_score_insert BEFORE INSERT ON score_row BEGIN SELECT RAISE(ABORT, 'test rollback'); END",
        );
        try {
            const failed = await write(
                "PATCH",
                path,
                { title: "管理/不應儲存", ...replacement },
                cookie,
            );
            expect(failed.status).toBe(500);
            expect(await (await get(path)).json()).toMatchObject({
                data: { ...before, title },
            });
        } finally {
            sqlite.exec("DROP TRIGGER fail_score_insert");
        }
        const latestTitle = "管理/另一位管理員改名";
        expect(
            (await write("PATCH", path, { title: latestTitle }, cookie)).status,
        ).toBe(200);
        const updated = await write("PATCH", path, replacement, cookie);
        expect(updated.status).toBe(200);
        const { data: after } = await (await get(path)).json();
        expect(after).toMatchObject({
            id,
            title: latestTitle,
            subjects: replacement.subjects,
            rows: [{ name: "虛構學生", scores: [15.25, null] }],
        });
        expect(after.rows).toHaveLength(1);

        sqlite.exec(
            "CREATE TEMP TRIGGER fail_report_delete BEFORE DELETE ON score_report BEGIN SELECT RAISE(ABORT, 'test rollback'); END",
        );
        try {
            expect(
                (await write("DELETE", path, undefined, cookie)).status,
            ).toBe(500);
            expect(await (await get(path)).json()).toMatchObject({
                data: after,
            });
        } finally {
            sqlite.exec("DROP TRIGGER fail_report_delete");
        }
        const deleted = await write("DELETE", path, undefined, cookie);
        expect(deleted.status).toBe(200);
        expect((await get(path)).status).toBe(404);
        expect((await get(`reports/${kept.id}`)).status).toBe(200);
        expect((await (await get("reports")).json()).data).not.toContainEqual({
            id,
            title: latestTitle,
        });
        expect(
            sqlite
                .prepare("SELECT id FROM score_row WHERE report_id = ?")
                .all(id),
        ).toHaveLength(0);
        expect((await write("DELETE", path, undefined, cookie)).status).toBe(
            404,
        );
        expect((await write("PATCH", path, { title }, cookie)).status).toBe(
            404,
        );
        expect(
            (await post(`${path}/preview`, { title, ...replacement }, cookie))
                .status,
        ).toBe(404);
    });

    it("updates existing subject maximums without replacing rows", async () => {
        const cookie = await adminCookie("max_editor");
        const title = "滿分設定/初版";
        const created = await post("reports", { title, csv, subjects }, cookie);
        expect(created.status).toBe(201);
        const {
            data: { id },
        } = await created.json();
        const path = `reports/${id}`;
        const before = (await (await get(path)).json()).data;
        const rejected = await write(
            "PATCH",
            path,
            {
                title: "滿分設定/不應儲存",
                maxUpdates: [{ label: "英文", max: 90 }],
            },
            cookie,
        );
        expect(rejected.status).toBe(400);
        expect(await rejected.json()).toMatchObject({
            error: {
                code: "INVALID_SUBJECTS",
                message: expect.stringContaining("英文"),
            },
        });
        expect(
            (
                await write(
                    "PATCH",
                    path,
                    { maxUpdates: [{ label: "未知科目", max: 100 }] },
                    cookie,
                )
            ).status,
        ).toBe(400);
        expect((await (await get(path)).json()).data).toEqual(before);

        const englishUpdate = { maxUpdates: [{ label: "英文", max: 90.5 }] };
        const mathUpdate = { maxUpdates: [{ label: "數學", max: 110 }] };
        expect((await write("PATCH", path, englishUpdate, cookie)).status).toBe(
            200,
        );
        expect((await write("PATCH", path, mathUpdate, cookie)).status).toBe(
            200,
        );
        expect((await (await get(path)).json()).data).toEqual({
            ...before,
            subjects: [
                subjects[0],
                englishUpdate.maxUpdates[0],
                mathUpdate.maxUpdates[0],
                ...subjects.slice(3),
            ],
        });
    });
});

describe("Subject translation API", () => {
    it("validates, saves and clears the shared catalog without overwriting a newer revision", async () => {
        const path = "subject-translations";
        const initial = await get(path);
        expect(initial.status).toBe(200);
        expect(initial.headers.get("Cache-Control")).toBe("no-store");
        expect((await initial.json()).data).toEqual({
            revision: 0,
            entries: [],
        });

        const cookie = await adminCookie("translation_editor");
        const entry = { label: "數學", translations: { en: "Mathematics" } };
        for (const entries of [
            [entry, { ...entry, label: " 數學 " }],
            [{ ...entry, translations: { fr: "Mathématiques" } }],
        ]) {
            expect(
                (await write("PUT", path, { revision: 0, entries }, cookie))
                    .status,
            ).toBe(400);
        }

        const input = { revision: 0, entries: [entry] };
        expect((await write("PUT", path, input, cookie)).status).toBe(200);
        const stale = await write(
            "PUT",
            path,
            { ...input, entries: [] },
            cookie,
        );
        expect(stale.status).toBe(409);
        const current = await get(path);
        expect((await current.json()).data).toEqual({
            revision: 1,
            entries: [entry],
        });
        expect(
            (await write("PUT", path, { revision: 1, entries: [] }, cookie))
                .status,
        ).toBe(200);
        const cleared = await get(path);
        expect((await cleared.json()).data).toEqual({
            revision: 2,
            entries: [],
        });
    });
});
