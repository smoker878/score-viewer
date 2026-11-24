import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import type { AppEnv } from "../auth/types";

export type ApiSuccess<T> = {
    success: true;
    data: T;
};

export type ApiError = {
    success: false;
    error: {
        message: string;
        code: string;
        requestId: string;
        issues?: { path: string; message: string }[];
    };
};

export function ok<T, S extends ContentfulStatusCode = 200>(
    c: Context<AppEnv>,
    data: T,
    status: S = 200 as S,
) {
    return c.json({ success: true as const, data }, status);
}

export function fail<S extends ContentfulStatusCode = 500>(
    c: Context<AppEnv>,
    message: string,
    status: S = 500 as S,
    details: {
        code?: string;
        issues?: { path: string; message: string }[];
    } = {},
) {
    return c.json(
        {
            success: false as const,
            error: {
                message,
                code: details.code ?? `HTTP_${status}`,
                requestId: c.get("requestId"),
                ...(details.issues ? { issues: details.issues } : {}),
            },
        },
        status,
    );
}
