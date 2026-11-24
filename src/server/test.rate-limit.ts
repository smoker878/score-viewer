import { describe, expect, it } from "vitest";

import { createTestApp } from "../../test/create-test-app";
import { createAdmin } from "./auth/admin";
import { createAuth } from "./auth/service";
import { createMemoryLimiter } from "./lib/rate-limit";

const ORIGIN = "http://localhost:3000";

const deny = {
    limit: async () => ({ success: false }),
};

const { app, bindings, db, env } = createTestApp();

describe("Rate limiting", () => {
    it("resets counters after the window and keeps keys separate", () => {
        let time = 0;
        const limiter = createMemoryLimiter(1, () => time);
        expect(limiter.limit({ key: "a" }).success).toBe(true);
        expect(limiter.limit({ key: "a" }).success).toBe(false);
        expect(limiter.limit({ key: "b" }).success).toBe(true);
        time = 60_000;
        expect(limiter.limit({ key: "a" }).success).toBe(true);
    });

    it("isolates business limits by verified user, not a shared office IP", async () => {
        const keys: string[] = [];
        const requestBindings = {
            ...bindings,
            clientIp: "203.0.113.1",
            API_RATE_LIMITER: {
                limit: ({ key }: { key: string }) => {
                    keys.push(key);
                    return { success: true };
                },
            },
        };
        for (const username of ["limit_user_a", "limit_user_b"]) {
            await createAdmin(db, createAuth(db, env), {
                username,
                password: "password123",
            });
            const signup = await app.request(
                `${ORIGIN}/api/auth/sign-in/username`,
                {
                    method: "POST",
                    headers: {
                        Origin: ORIGIN,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        username,
                        password: "password123",
                    }),
                },
                requestBindings,
            );
            expect(signup.status).toBe(200);
            const cookie = signup.headers
                .getSetCookie()
                .map((value) => value.split(";")[0])
                .join("; ");
            const response = await app.request(
                `${ORIGIN}/api/me`,
                {
                    headers: {
                        Cookie: cookie,
                    },
                },
                requestBindings,
            );
            expect(response.status).toBe(200);
        }
        expect(keys).toHaveLength(2);
        expect(keys[0]).not.toBe(keys[1]);
        expect(keys.every((key) => key.startsWith("user:"))).toBe(true);
    });

    it("does not apply credential limits to sign-out", async () => {
        const response = await app.request(
            `${ORIGIN}/api/auth/sign-out`,
            { method: "POST", headers: { Origin: ORIGIN } },
            { ...bindings, AUTH_RATE_LIMITER: deny },
        );
        expect(response.status).not.toBe(429);
    });

    it("returns 429 when the edge limiter rejects a request", async () => {
        const response = await app.request(`${ORIGIN}/api/hello`, undefined, {
            ...bindings,
            EDGE_RATE_LIMITER: deny,
        });

        expect(response.status).toBe(429);
        expect(response.headers.get("Retry-After")).toBe("60");
        expect(await response.json()).toMatchObject({
            success: false,
            error: { message: "Too Many Requests" },
        });
    });

    it("returns 429 for POST auth requests when the auth limiter rejects", async () => {
        const response = await app.request(
            `${ORIGIN}/api/auth/sign-in/username`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Origin: ORIGIN,
                },
                body: JSON.stringify({
                    username: "rate_limit",
                    password: "password123",
                }),
            },
            { ...bindings, AUTH_RATE_LIMITER: deny },
        );

        expect(response.status).toBe(429);
    });

    it("does not apply the auth limiter to GET requests", async () => {
        const response = await app.request(
            `${ORIGIN}/api/auth/get-session`,
            undefined,
            { ...bindings, AUTH_RATE_LIMITER: deny },
        );

        expect(response.status).not.toBe(429);
    });
});
