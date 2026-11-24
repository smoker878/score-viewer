import type { Context } from "hono";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";

import type { Env } from "#/env";

import { createAuth } from "./auth/service";
import type { AppEnv } from "./auth/types";
import type { AppDB } from "./lib/db";
import { registerErrorHandler } from "./lib/exception/plugin";
import { clientIp, isSensitiveAuthRequest, rateLimit } from "./lib/rate-limit";
import { getRequestTime } from "./lib/request-time";
import { fail } from "./lib/response";
import { registerRoutes } from "./routes";

export function createApp(db: AppDB, env: Env) {
    const auth = createAuth(db, env);
    const app = new Hono<AppEnv>().basePath("/api");

    app.use(getRequestTime);
    app.use(secureHeaders());
    app.use(
        bodyLimit({
            maxSize: 1024 * 1024,
            onError: (c) =>
                fail(c as Context<AppEnv>, "Payload Too Large", 413),
        }),
    );
    app.use(rateLimit("EDGE_RATE_LIMITER", { key: clientIp }));
    app.use(
        "/auth/*",
        rateLimit("AUTH_RATE_LIMITER", {
            key: clientIp,
            skip: (c) => !isSensitiveAuthRequest(c),
        }),
    );

    registerErrorHandler(app);

    const withRoutes = registerRoutes(app, auth, db);

    return withRoutes.notFound((c) => fail(c, "Not Found", 404));
}

export type AppType = ReturnType<typeof createApp>;
