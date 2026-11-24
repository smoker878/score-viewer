import { parseEnv } from "../src/env.ts";

parseEnv(process.env);
process.env.HOST ||= "127.0.0.1";
process.env.PORT ||= "3000";

await import("./migrate-db.mjs");
await import("../.output/server/index.mjs");
