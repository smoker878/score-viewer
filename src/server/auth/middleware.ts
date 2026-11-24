import type { MiddlewareHandler } from "hono";
import { HTTPException } from "hono/http-exception";

import { rateLimit } from "../lib/rate-limit";
import type { AppEnv, Auth } from "./types";

export function createAuthMiddleware(auth: Auth): MiddlewareHandler<AppEnv> {
    return async (c, next) => {
        const session = await auth.api.getSession({
            headers: c.req.raw.headers,
        });

        if (!session) {
            throw new HTTPException(401, { message: "Unauthorized" });
        }

        c.set("user", session.user);
        c.set("session", session.session);

        c.header("Cache-Control", "private, no-store");
        return rateLimit("API_RATE_LIMITER", {
            key: () => `user:${session.user.id}`,
        })(c, next);
    };
}
