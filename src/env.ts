import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

const client = {
    VITE_APP_TITLE: z.string().min(1).optional(),
};

const server = z.object({
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
});

/**
 * Client and build-time environment variables.
 *
 * `isServer` is explicitly false; runtime secrets are parsed separately
 * from server code and are never read via `import.meta.env`.
 */
export const env = createEnv({
    clientPrefix: "VITE_",
    client,
    runtimeEnv: import.meta.env ?? {},
    isServer: false,
    emptyStringAsUndefined: true,
});

export function parseEnv(source: NodeJS.ProcessEnv) {
    return server.parse(source);
}

export type Env = ReturnType<typeof parseEnv>;

export function getDatabasePath(source: NodeJS.ProcessEnv) {
    return z.string().min(1).default("./data/app.sqlite").parse(source.DB_PATH);
}
