import type { Context, MiddlewareHandler } from "hono";

import type { AppEnv } from "../auth/types";
import { fail } from "./response";

export type RateLimiterName =
    | "EDGE_RATE_LIMITER"
    | "API_RATE_LIMITER"
    | "AUTH_RATE_LIMITER";

export function createMemoryLimiter(maxRequests: number, now = Date.now) {
    const counts = new Map<string, number>();
    let window = -1;

    return {
        limit({ key }: { key: string }) {
            const currentWindow = Math.floor(now() / 60_000);
            if (currentWindow !== window) {
                counts.clear();
                window = currentWindow;
            }
            const count = counts.get(key) ?? 0;
            if (
                count >= maxRequests ||
                (count === 0 && counts.size >= 10_000)
            ) {
                return { success: false };
            }
            counts.set(key, count + 1);
            return { success: true };
        },
    };
}

export function createRateLimiters() {
    return {
        EDGE_RATE_LIMITER: createMemoryLimiter(3000),
        AUTH_RATE_LIMITER: createMemoryLimiter(60),
        API_RATE_LIMITER: createMemoryLimiter(300),
    };
}

type RateLimitOptions = {
    key: (c: Context<AppEnv>) => string;
    skip?: (c: Context<AppEnv>) => boolean;
    retryAfterSeconds?: number;
};

export function rateLimit(
    name: RateLimiterName,
    options: RateLimitOptions,
): MiddlewareHandler<AppEnv> {
    return async (c, next) => {
        if (options.skip?.(c)) {
            await next();
            return;
        }

        const { success } = await c.env[name].limit({ key: options.key(c) });

        if (!success) {
            c.header("Retry-After", String(options.retryAfterSeconds ?? 60));
            return fail(c, "Too Many Requests", 429, { code: "RATE_LIMITED" });
        }

        await next();
    };
}

export function clientIp(c: Context<AppEnv>) {
    return c.env.clientIp ?? "unknown";
}

export function isSensitiveAuthRequest(c: Context<AppEnv>) {
    if (c.req.method !== "POST") return false;
    let path = c.req.path;
    try {
        path = decodeURIComponent(path);
    } catch {
        return true;
    }
    return !/\/auth\/(sign-out|revoke-session|revoke-sessions|revoke-other-sessions)\/?$/.test(
        path,
    );
}
