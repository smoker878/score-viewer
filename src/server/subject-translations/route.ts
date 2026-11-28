import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";

import { appLanguages, defaultLanguage } from "#/shared/languages";
import { subjectLabelLimit } from "#/shared/score-subjects";

import { createAuthMiddleware } from "../auth/middleware";
import type { AppEnv, Auth } from "../auth/types";
import type { AppDB } from "../lib/db";
import { fail, ok } from "../lib/response";
import { zodValidationHook } from "../lib/validation";
import { subjectTranslationCatalog } from "./model";

const nameSchema = z.string().trim().min(1).max(subjectLabelLimit);
const translationLanguages = appLanguages.filter(
    (language) => language !== defaultLanguage,
);
const catalogSchema = z.strictObject({
    revision: z.number().int().nonnegative(),
    entries: z
        .array(
            z.strictObject({
                label: nameSchema,
                translations: z.partialRecord(
                    z.enum(translationLanguages),
                    nameSchema,
                ),
            }),
        )
        .refine(
            (entries) =>
                new Set(entries.map(({ label }) => label)).size ===
                entries.length,
            "科目原名不可重複",
        ),
});

function readCatalog(db: Pick<AppDB, "select">) {
    return (
        db
            .select({
                revision: subjectTranslationCatalog.revision,
                entries: subjectTranslationCatalog.entries,
            })
            .from(subjectTranslationCatalog)
            .where(eq(subjectTranslationCatalog.id, 1))
            .get() ?? { revision: 0, entries: [] }
    );
}

export function createSubjectTranslationRoutes(db: AppDB, auth: Auth) {
    return new Hono<AppEnv>()
        .get("/subject-translations", (c) => ok(c, readCatalog(db)))
        .put(
            "/subject-translations",
            createAuthMiddleware(auth),
            async (c, next) =>
                c.get("user").isAdmin
                    ? next()
                    : fail(c, "只有管理員可管理科目語言對照", 403),
            zValidator("json", catalogSchema, zodValidationHook),
            (c) => {
                const { revision, entries } = c.req.valid("json");
                const saved = db.transaction(
                    (tx) => {
                        if (readCatalog(tx).revision !== revision)
                            return undefined;
                        const updated = { revision: revision + 1, entries };
                        tx.insert(subjectTranslationCatalog)
                            .values({ id: 1, ...updated })
                            .onConflictDoUpdate({
                                target: subjectTranslationCatalog.id,
                                set: updated,
                            })
                            .run();
                        return updated;
                    },
                    { behavior: "immediate" },
                );
                return saved
                    ? ok(c, saved)
                    : fail(c, "科目語言對照已更新，請重新載入", 409, {
                          code: "SUBJECT_TRANSLATION_CONFLICT",
                      });
            },
        );
}
