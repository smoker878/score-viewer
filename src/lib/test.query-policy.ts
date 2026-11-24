import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { ApiClientError, shouldRetryQuery, toApiError } from "./api-error";
import { clearPrivateCache, privateQueryKey } from "./private-cache";

describe("Client data policies", () => {
    it("isolates identities and removes only the old user's private cache", async () => {
        const client = new QueryClient();
        client.setQueryData(privateQueryKey("a"), ["private a"]);
        client.setQueryData(privateQueryKey("b"), ["private b"]);
        client.setQueryData(["public"], "public");
        await clearPrivateCache(client, "a");
        expect(client.getQueryData(privateQueryKey("a"))).toBeUndefined();
        expect(client.getQueryData(privateQueryKey("b"))).toEqual([
            "private b",
        ]);
        expect(client.getQueryData(["public"])).toBe("public");
        await clearPrivateCache(client);
        expect(client.getQueryData(privateQueryKey("b"))).toBeUndefined();
        client.clear();
    });
    it("cancels in-flight private requests before removing their cache", async () => {
        const client = new QueryClient();
        let aborted = false;
        const pending = client
            .fetchQuery({
                queryKey: [...privateQueryKey("a"), "pending"],
                queryFn: ({ signal }) =>
                    new Promise<string>((resolve) => {
                        signal.addEventListener("abort", () => {
                            aborted = true;
                            resolve("late result");
                        });
                    }),
            })
            .catch(() => undefined);
        await clearPrivateCache(client, "a");
        await pending;
        expect(aborted).toBe(true);
        expect(
            client.getQueriesData({ queryKey: privateQueryKey("a") }),
        ).toEqual([]);
        client.clear();
    });
    it("does not retry authentication, validation or rate-limit failures", () => {
        for (const status of [400, 401, 403, 404, 429])
            expect(
                shouldRetryQuery(0, new ApiClientError("failure", status)),
            ).toBe(false);
        expect(shouldRetryQuery(0, new ApiClientError("failure", 500))).toBe(
            true,
        );
        expect(shouldRetryQuery(2, new Error("network"))).toBe(false);
    });
    it("preserves error metadata and Retry-After", async () => {
        const start = Date.now();
        const error = await toApiError(
            Response.json(
                {
                    error: {
                        message: "limited",
                        code: "RATE_LIMITED",
                        requestId: "request-1",
                    },
                },
                { status: 429, headers: { "Retry-After": "60" } },
            ),
        );
        expect(error.retryAt).toBeGreaterThanOrEqual(start + 60_000);
        expect(error.details.requestId).toBe("request-1");
        expect(error.message).toContain("稍候");
    });
    it("handles non-JSON failures without trusting their shape", async () => {
        const error = await toApiError(
            new Response("upstream unavailable", { status: 502 }),
        );
        expect(error.status).toBe(502);
        expect(error.message).toContain("重試");
    });
});
