import { describe, expect, it } from "vitest";

import { createTestApp } from "../../../test/create-test-app";
import { createAdmin, listAdmins, resetAdminPassword } from "./admin";
import { createAuth } from "./service";

const { app, bindings, db, env, sqlite } = createTestApp();
const auth = createAuth(db, env);
const origin = "http://localhost:3000";
const password = "password123";

function request(path: string, body?: unknown, cookie?: string) {
    return app.request(
        `${origin}/api/${path}`,
        {
            method: body === undefined ? "GET" : "POST",
            headers: {
                Origin: origin,
                ...(body === undefined
                    ? {}
                    : { "Content-Type": "application/json" }),
                ...(cookie ? { Cookie: cookie } : {}),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        },
        bindings,
    );
}

function signIn(username: string, secret = password) {
    return request("auth/sign-in/username", { username, password: secret });
}

function getCookie(response: Response) {
    return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0])
        .join("; ");
}

describe("Score Viewer admin authentication", () => {
    it("disables public sign-up and email sign-in", async () => {
        const email = {
            email: "unused@example.test",
            name: "Nobody",
            password,
        };
        expect((await request("auth/sign-up/email", email)).status).toBe(404);
        expect((await request("auth/sign-in/email", email)).status).toBe(404);
        expect(listAdmins(db)).toEqual([]);
    });

    it("provisions unique normalized usernames without a session and signs in by username", async () => {
        expect(
            await createAdmin(db, auth, { username: " OPS_1 ", password }),
        ).toBe("ops_1");
        await expect(
            createAdmin(db, auth, { username: "OPS_1", password }),
        ).rejects.toThrow("帳號已存在");
        expect(listAdmins(db)).toEqual([{ username: "ops_1" }]);
        expect(sqlite.prepare("SELECT id FROM session").all()).toHaveLength(0);
        expect((await signIn("ops_1", "incorrect-password")).status).toBe(401);
        const login = await signIn("OPS_1");
        expect(login.status).toBe(200);
        expect(await login.json()).toMatchObject({
            user: { username: "ops_1", isAdmin: true },
        });
        const cookie = getCookie(login);
        expect(cookie).toContain("better-auth.session_token");
        expect((await request("me")).status).toBe(401);
        expect(await (await request("me", undefined, cookie)).json()).toEqual({
            success: true,
            data: { username: "ops_1", isAdmin: true },
        });
        expect((await request("auth/sign-out", {}, cookie)).status).toBe(200);
        expect((await request("me", undefined, cookie)).status).toBe(401);
    });

    it("resets the password and invalidates existing sessions", async () => {
        await createAdmin(db, auth, { username: "ops_reset", password });
        const cookie = getCookie(await signIn("ops_reset"));
        expect(cookie).toContain("session_token");
        await resetAdminPassword(db, auth, {
            username: "ops_reset",
            password: "new-password-123",
        });
        expect((await request("me", undefined, cookie)).status).toBe(401);
        expect((await signIn("ops_reset")).status).toBe(401);
        expect((await signIn("ops_reset", "new-password-123")).status).toBe(
            200,
        );
    });
});
