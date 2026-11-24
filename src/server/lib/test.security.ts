import { describe, expect, it } from "vitest";

import { securityHeaders, withSecurityHeaders } from "./security";

describe("Security headers", () => {
    it("covers HTML and preserves cookies and response bodies", async () => {
        const response = withSecurityHeaders(
            new Response("<h1>Hello</h1>", {
                headers: {
                    "Content-Type": "text/html",
                    "Set-Cookie": "session=example; HttpOnly",
                },
            }),
            new Request("https://example.com/login"),
        );
        for (const [key, value] of Object.entries(securityHeaders))
            expect(response.headers.get(key)).toBe(value);
        expect(response.headers.get("Strict-Transport-Security")).toBe(
            "max-age=31536000",
        );
        expect(response.headers.get("Set-Cookie")).toContain("HttpOnly");
        expect(await response.text()).toBe("<h1>Hello</h1>");
    });
    it("does not force HSTS on local HTTP", () => {
        expect(
            withSecurityHeaders(
                new Response(),
                new Request("http://localhost:3000"),
            ).headers.has("Strict-Transport-Security"),
        ).toBe(false);
    });
});
