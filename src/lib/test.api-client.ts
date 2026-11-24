import { hc } from "hono/client";
import { describe, expect, it } from "vitest";

import type { AppType } from "#/server";

import { createTestApp } from "../../test/create-test-app";

const { app, bindings } = createTestApp();

const client = hc<AppType>("http://localhost:3000/api", {
    fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        Promise.resolve(app.request(input, init, bindings)),
});

describe("Hono RPC client", () => {
    it("calls a typed route", async () => {
        const response = await client.hello.$get();

        expect(response.status).toBe(200);

        const body = await response.json();
        expect(body.success).toBe(true);
        expect(body.data.message).toBe("hi");
    });

    it("types the protected route", async () => {
        const response = await client.me.$get();

        expect(response.status).toBe(401);
    });
});
