import type { Hook } from "@hono/zod-validator";
import type { Context, Env, ValidationTargets } from "hono";

import type { AppEnv } from "../auth/types";
import { fail } from "./response";

export const zodValidationHook = ((result, c) => {
    if (!result.success) {
        // zValidator 無法從此處推導 AppEnv；執行時 c 仍是 AppEnv。
        return fail(
            c as Context<AppEnv>,
            result.error.issues[0]?.message ?? "Invalid request",
            400,
            {
                code: "VALIDATION_ERROR",
                issues: result.error.issues.map((issue) => ({
                    path: issue.path.map(String).join("."),
                    message: issue.message,
                })),
            },
        );
    }
}) satisfies Hook<unknown, Env, string, keyof ValidationTargets>;
