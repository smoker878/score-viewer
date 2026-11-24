import { getDatabasePath } from "../src/env.ts";
import { migrateDatabase, openDatabase } from "../src/server/lib/db/sqlite.ts";

const database = openDatabase(getDatabasePath(process.env), true);
try {
    migrateDatabase(database);
    console.log("SQLite migrations are up to date.");
} finally {
    database.close();
}
