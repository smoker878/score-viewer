import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

export function openDatabase(path: string, create = false) {
    if (create && path !== ":memory:") {
        mkdirSync(dirname(path), { recursive: true });
    }
    const database = new Database(path, { fileMustExist: !create });
    try {
        database.pragma("foreign_keys = ON");
        if (create) database.pragma("journal_mode = WAL");
        return database;
    } catch (error) {
        database.close();
        throw error;
    }
}

export function migrateDatabase(
    database: Database.Database,
    migrationsFolder = fileURLToPath(
        new URL("../../../../drizzle/", import.meta.url),
    ),
) {
    migrate(drizzle(database), { migrationsFolder });
}
