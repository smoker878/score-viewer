import type Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

import * as schema from "./schema.ts";

export type AppDB = ReturnType<typeof createDb>;

export function createDb(db: Database.Database) {
    return drizzle(db, { schema });
}
