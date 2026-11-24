import serverEntry from "@tanstack/react-start/server-entry";

import { withSecurityHeaders } from "./server/lib/security";

export default {
    async fetch(request: Request) {
        const requestId = crypto.randomUUID();
        const start = Date.now();
        try {
            const response = withSecurityHeaders(
                await serverEntry.fetch(request),
                request,
            );
            if (!response.headers.has("X-Request-ID"))
                response.headers.set("X-Request-ID", requestId);
            return response;
        } catch {
            console.error(
                JSON.stringify({
                    event: "request_error",
                    requestId,
                    durationMs: Date.now() - start,
                }),
            );
            const response = withSecurityHeaders(
                new Response("Internal Server Error", { status: 500 }),
                request,
            );
            response.headers.set("X-Request-ID", requestId);
            response.headers.set("Cache-Control", "no-store");
            return response;
        }
    },
};
