import type { Hono } from "hono";

import { createAuthRoutes } from "./auth/route";
import type { AppEnv, Auth } from "./auth/types";
import { createHealthRoutes } from "./health/route";
import type { AppDB } from "./lib/db";
import { createScoreRoutes } from "./scores/route";
import { createSubjectTranslationRoutes } from "./subject-translations/route";

export function registerRoutes(app: Hono<AppEnv>, auth: Auth, db: AppDB) {
    return app
        .route("/", createAuthRoutes(auth))
        .route("/", createHealthRoutes())
        .route("/", createScoreRoutes(db, auth))
        .route("/", createSubjectTranslationRoutes(db, auth));
}
