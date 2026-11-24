import { z } from "zod";

const errorBody = z.object({
    error: z.object({
        message: z.string(),
        code: z.string().optional(),
        requestId: z.string().optional(),
        issues: z
            .array(z.object({ path: z.string(), message: z.string() }))
            .optional(),
    }),
});

export class ApiClientError extends Error {
    readonly retryAt: number;
    constructor(
        message: string,
        readonly status: number,
        readonly details: {
            code?: string;
            requestId?: string;
            issues?: { path: string; message: string }[];
        } = {},
        retryAfterSeconds = 0,
    ) {
        super(message);
        this.name = "ApiClientError";
        this.retryAt = Date.now() + retryAfterSeconds * 1000;
    }
}

export async function toApiError(
    response: Pick<Response, "status" | "json" | "headers">,
) {
    const parsed = errorBody.safeParse(await response.json().catch(() => null));
    const details = parsed.success ? parsed.data.error : {};
    const retryAfter = response.headers.get("Retry-After");
    const seconds =
        retryAfter && /^\d+$/.test(retryAfter)
            ? Number(retryAfter)
            : Math.max(0, (Date.parse(retryAfter ?? "") - Date.now()) / 1000);
    const wait = Number.isFinite(seconds) ? Math.min(seconds, 86400) : 60;
    const message =
        response.status === 401
            ? "登入已失效，請重新登入"
            : response.status === 429
              ? "請求過於頻繁，請稍候再試"
              : parsed.success
                ? parsed.data.error.message
                : "請求失敗，請稍後重試";
    return new ApiClientError(
        message,
        response.status,
        details,
        response.status === 429 ? wait : 0,
    );
}

export function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : "操作失敗，請稍後重試";
}

export function shouldRetryQuery(failureCount: number, error: Error) {
    if (
        error instanceof ApiClientError &&
        error.status >= 400 &&
        error.status < 500
    )
        return false;
    return failureCount < 2;
}
