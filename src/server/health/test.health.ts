import { describe, expect, it } from "vitest";

import { createTestApp } from "../../../test/create-test-app";

const { app, bindings } = createTestApp();

describe("Health API", () => {
    it("wraps successful Hono responses", async () => {
        const response = await app.request(
            "http://localhost:3000/api/hello",
            undefined,
            bindings,
        );

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            success: true,
            data: { message: "hi" },
        });
    });
});
