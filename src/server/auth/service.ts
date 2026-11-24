import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";

import type { Env } from "#/env";

import type { AppDB } from "../lib/db";
import * as schema from "./model.ts";

export function createAuth(db: AppDB, env: Env) {
    const trustedOrigins = [env.BETTER_AUTH_URL];
    const hostname = new URL(env.BETTER_AUTH_URL).hostname;

    if (hostname === "localhost" || hostname === "127.0.0.1") {
        trustedOrigins.push("http://localhost:*", "http://127.0.0.1:*");
    }

    return betterAuth({
        appName: "Score Viewer",
        secret: env.BETTER_AUTH_SECRET,
        baseURL: env.BETTER_AUTH_URL,
        basePath: "/api/auth",
        database: drizzleAdapter(db, {
            provider: "sqlite",
            schema,
        }),
        emailAndPassword: {
            enabled: true,
            disableSignUp: true,
        },
        plugins: [username()],
        disabledPaths: ["/sign-in/email"],
        user: {
            additionalFields: {
                isAdmin: {
                    type: "boolean",
                    required: false,
                    defaultValue: false,
                    input: false,
                },
            },
        },
        advanced: { ipAddress: { disableIpTracking: true } },
        // Hono applies the single-instance rate limits.
        rateLimit: { enabled: false },
        trustedOrigins,
    });
}

export type Auth = ReturnType<typeof createAuth>;
