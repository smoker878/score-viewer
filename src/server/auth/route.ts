import { Hono } from "hono";

import { ok } from "../lib/response";
import { createAuthMiddleware } from "./middleware";
import type { AppEnv, Auth } from "./types";

export function createAuthRoutes(auth: Auth) {
    const requireAuth = createAuthMiddleware(auth);

    return new Hono<AppEnv>()
        .post("/auth/sign-in/username", (c) => auth.handler(c.req.raw))
        .on(["GET", "POST"], "/auth/get-session", (c) =>
            auth.handler(c.req.raw),
        )
        .post("/auth/sign-out", (c) => auth.handler(c.req.raw))
        .get("/me", requireAuth, (c) => {
            c.header("Cache-Control", "no-store");
            const { username, isAdmin } = c.get("user");
            return ok(c, { username, isAdmin });
        });
}
