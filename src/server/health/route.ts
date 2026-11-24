import { Hono } from "hono";

import type { AppEnv } from "../auth/types";
import { ok } from "../lib/response";

export function createHealthRoutes() {
    return new Hono<AppEnv>().get("/hello", (c) => ok(c, { message: "hi" }));
}
