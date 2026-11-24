import type { MiddlewareHandler } from "hono";

import type { AppEnv } from "../auth/types";

export const getRequestTime: MiddlewareHandler<AppEnv> = async (c, next) => {
    const start = Date.now();
    const requestId = crypto.randomUUID();
    c.set("requestId", requestId);
    c.header("X-Request-ID", requestId);
    c.header("Cache-Control", "no-store");

    await next();

    const ms = Date.now() - start;
    c.header("X-Response-time", `${ms} ms`);
    console.log(
        JSON.stringify({
            event: "api_request",
            requestId,
            method: c.req.method,
            route: c.req.routePath,
            status: c.res.status,
            durationMs: ms,
        }),
    );
};
