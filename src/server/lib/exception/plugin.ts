import type { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import type { AppEnv } from "../../auth/types";
import { fail } from "../response";
import { AppError } from ".";

export function registerErrorHandler(app: Hono<AppEnv>) {
    app.onError((err, c) => {
        let message = "Internal Server Error";
        let statusCode = 500;

        if (err instanceof HTTPException) {
            message = err.message;
            statusCode = err.status;
        } else if (err instanceof AppError) {
            message = err.message;
            statusCode = err.status;
        }

        if (statusCode >= 500) {
            console.error(
                JSON.stringify({
                    event: "api_error",
                    requestId: c.get("requestId"),
                    errorName: err.name,
                }),
            );
        }
        return fail(c, message, statusCode as ContentfulStatusCode);
    });
}
