import { describe, expect, it } from "vitest";

import { createTestApp } from "../../../test/create-test-app";
import { createAdmin } from "../auth/admin";
import { createAuth } from "../auth/service";
import { parseScores } from "./csv";

const { app, bindings, db, env, sqlite } = createTestApp();
const origin = "http://localhost:3000";
const header = "班級,座號,姓名,國文,英文,數學,自然,社會,作文";
const score = '201,1,"測試,學生",0,90.5,80,,60,6';
const csv = `\uFEFF${header}\r\n${score}\r\n202,1,測試二,50,60,60,70,80,0\r\n`;

function get(path: string) {
    return app.request(`${origin}/api/${path}`, undefined, bindings);
}
function post(path: string, body: unknown, cookie = "") {
    return app.request(
        `${origin}/api/${path}`,
        {
            method: "POST",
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
        const rows = parseScores(csv);
        expect(rows[0]).toEqual({
            classroom: "201",
            seat: 1,
            name: "測試,學生",
            scores: [0, 90.5, 80, null, 60, 6],
        });
    });
    it("rejects invalid ranges, malformed quoting and duplicate seats with a row and field", () => {
        expect(() =>
            parseScores(`${header}\n201,1,測試,101,90,80,70,60,6`),
        ).toThrow("第 2 列，國文");
        expect(() => parseScores(`${header}\n${score}\n${score}`)).toThrow(
            "第 3 列，班級／座號",
        );
        expect(() => parseScores(`${header}\n201,1,"無結尾`)).toThrow(
            "第 2 列：引號未關閉",
        );
    });
});

describe("Grade report API", () => {
    it("allows guest reads but requires admin for preview and writes", async () => {
        const input = { title: "學期/測試/二年級", csv };
        expect((await get("reports")).status).toBe(200);
        expect((await post("reports", input)).status).toBe(401);
        expect((await post("reports/preview", input)).status).toBe(401);
        const cookie = await adminCookie("demoted");
        sqlite
            .prepare("UPDATE user SET is_admin = 0 WHERE username = ?")
            .run("demoted");
        expect((await post("reports", input, cookie)).status).toBe(403);
        expect((await post("reports/preview", input, cookie)).status).toBe(403);
    });

    it("previews without writing, rejects invalid input atomically and enforces unique full titles", async () => {
        const cookie = await adminCookie("uploader");
        const input = { title: " 學期 / 第一次 / 二年級 ", csv };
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
        expect(data.rows).toHaveLength(2);
        expect(data.rows[0].scores).toEqual([0, 90.5, 80, null, 60, 6]);
        expect((await get("reports/1234")).status).toBe(404);
    });
});
