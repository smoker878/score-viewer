import type { RateLimiterName } from "./rate-limit";

type RateLimiter = {
    limit: (input: {
        key: string;
    }) => { success: boolean } | Promise<{ success: boolean }>;
};

export type Bindings = Record<RateLimiterName, RateLimiter> & {
    clientIp?: string;
};
