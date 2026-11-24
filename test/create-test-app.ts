import { afterAll } from "vitest";

import { parseEnv } from "#/env";
import { createApp } from "#/server";
import type { Bindings } from "#/server/lib/config";
import { createDb } from "#/server/lib/db";
import { migrateDatabase, openDatabase } from "#/server/lib/db/sqlite";
import { createRateLimiters } from "#/server/lib/rate-limit";

export function createTestApp(overrides?: {
    bindings?: Partial<Bindings>;
    env?: NodeJS.ProcessEnv;
}) {
    const sqlite = openDatabase(":memory:", true);
    afterAll(() => sqlite.close());
    migrateDatabase(sqlite);

    const db = createDb(sqlite);
    const env = parseEnv({
        BETTER_AUTH_SECRET: "test-secret-0123456789abcdef0123456789",
        BETTER_AUTH_URL: "http://localhost:3000",
        ...overrides?.env,
    });
    const bindings = { ...createRateLimiters(), ...overrides?.bindings };
    return { app: createApp(db, env), bindings, db, env, sqlite };
}
