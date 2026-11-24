import { describe, expect, it } from "vitest";

import { createTestApp } from "../../test/create-test-app";

const { app, bindings } = createTestApp();

describe("App responses", () => {
    it("returns traceable errors and rejects oversized bodies", async () => {
        const response = await app.request(
            "http://localhost:3000/api/reports",
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: "x".repeat(1024 * 1024 + 1),
            },
            bindings,
        );
        expect(response.status).toBe(413);
        const requestId = response.headers.get("X-Request-ID");
        expect(requestId).toBeTruthy();
        expect(await response.json()).toMatchObject({
            error: { code: "HTTP_413", requestId },
        });
    });

    it("wraps not found responses", async () => {
        const response = await app.request(
            "http://localhost:3000/api/missing",
            undefined,
            bindings,
        );

        expect(response.status).toBe(404);
        expect(await response.json()).toMatchObject({
            success: false,
            error: { message: "Not Found" },
        });
    });
});
