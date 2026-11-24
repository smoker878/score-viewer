import { getDatabasePath, parseEnv } from "#/env";

import { createApp } from "./app";
import { createDb } from "./lib/db";
import { openDatabase } from "./lib/db/sqlite";
import { createRateLimiters } from "./lib/rate-limit";

const limiters = createRateLimiters();
let app: ReturnType<typeof createApp> | undefined;

type NodeRequest = Request & {
    runtime?: { node?: { req?: IncomingMessage } };
};

export function handleApiRequest(request: NodeRequest) {
    if (!app) {
        const env = parseEnv(process.env);
        const database = openDatabase(getDatabasePath(process.env));
        app = createApp(createDb(database), env);
    }
    // Use Nitro's socket peer only. Forwarding headers can be supplied by clients.
    const clientIp = request.runtime?.node?.req?.socket.remoteAddress;
    return app.fetch(request, { ...limiters, clientIp });
}

import type { IncomingMessage } from "node:http";
