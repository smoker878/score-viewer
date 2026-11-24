import { zValidator } from "@hono/zod-validator";
import { asc, desc, eq } from "drizzle-orm";
import type { MiddlewareHandler } from "hono";
import { Hono } from "hono";
import { z } from "zod";

import { createAuthMiddleware } from "../auth/middleware";
import type { AppEnv, Auth } from "../auth/types";
import type { AppDB } from "../lib/db";
import { fail, ok } from "../lib/response";
import { zodValidationHook } from "../lib/validation";
import { CsvError, parseScores } from "./csv";
import { scoreReport, scoreRow } from "./model";

const uploadSchema = z.object({
    title: z
        .string()
        .max(250)
        .transform((title) =>
            title
                .split("/")
                .map((part) => part.trim())
                .join("/"),
        )
        .refine(
            (title) => title.split("/").every(Boolean),
            "標題與每一層名稱都不可空白",
        ),
    csv: z.string().min(1),
});

export function createScoreRoutes(db: AppDB, auth: Auth) {
    const requireAuth = createAuthMiddleware(auth);
    const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) =>
        c.get("user").isAdmin ? next() : fail(c, "只有管理員可上傳成績單", 403);
    return new Hono<AppEnv>()
        .get("/reports", (c) =>
            ok(
                c,
                db
                    .select({
                        id: scoreReport.id,
                        title: scoreReport.title,
                    })
                    .from(scoreReport)
                    .orderBy(desc(scoreReport.id))
                    .all(),
            ),
        )
        .get(
            "/reports/:id",
            zValidator(
                "param",
                z.object({
                    id: z.coerce.number().int().positive(),
                }),
                zodValidationHook,
            ),
            (c) => {
                const { id } = c.req.valid("param");
                const report = db
                    .select({
                        id: scoreReport.id,
                        title: scoreReport.title,
                    })
                    .from(scoreReport)
                    .where(eq(scoreReport.id, id))
                    .get();
                if (!report) return fail(c, "找不到這份成績單", 404);
                const rows = db
                    .select({
                        id: scoreRow.id,
                        classroom: scoreRow.classroom,
                        seat: scoreRow.seat,
                        name: scoreRow.name,
                        scores: scoreRow.scores,
                    })
                    .from(scoreRow)
                    .where(eq(scoreRow.reportId, id))
                    .orderBy(asc(scoreRow.classroom), asc(scoreRow.seat))
                    .all();
                return ok(c, { ...report, rows });
            },
        )
        .post(
            "/reports/preview",
            requireAuth,
            requireAdmin,
            zValidator("json", uploadSchema, zodValidationHook),
            (c) => {
                const { csv, title } = c.req.valid("json");
                if (
                    db
                        .select({ id: scoreReport.id })
                        .from(scoreReport)
                        .where(eq(scoreReport.title, title))
                        .get()
                ) {
                    return fail(c, "這個標題已存在，請改名後再上傳", 409, {
                        code: "DUPLICATE_TITLE",
                    });
                }
                try {
                    const rows = parseScores(csv);
                    return ok(c, {
                        title,
                        classrooms: new Set(rows.map((row) => row.classroom))
                            .size,
                        students: rows.length,
                        missing: rows.reduce(
                            (count, row) =>
                                count +
                                row.scores.filter((score) => score === null)
                                    .length,
                            0,
                        ),
                    });
                } catch (error) {
                    if (error instanceof CsvError)
                        return fail(c, error.message, 400, {
                            code: "INVALID_CSV",
                        });
                    throw error;
                }
            },
        )
        .post(
            "/reports",
            requireAuth,
            requireAdmin,
            zValidator("json", uploadSchema, zodValidationHook),
            (c) => {
                const { id: createdBy } = c.get("user");
                const { title, csv } = c.req.valid("json");
                try {
                    const rows = parseScores(csv);
                    const report = db.transaction((tx) => {
                        const saved = tx
                            .insert(scoreReport)
                            .values({ title, createdBy, createdAt: new Date() })
                            .onConflictDoNothing({ target: scoreReport.title })
                            .returning({
                                id: scoreReport.id,
                                title: scoreReport.title,
                            })
                            .get();
                        if (!saved) return undefined;
                        for (let index = 0; index < rows.length; index += 100) {
                            tx.insert(scoreRow)
                                .values(
                                    rows
                                        .slice(index, index + 100)
                                        .map((row) => ({
                                            ...row,
                                            reportId: saved.id,
                                        })),
                                )
                                .run();
                        }
                        return saved;
                    });
                    if (!report)
                        return fail(c, "這個標題已存在，請改名後再上傳", 409, {
                            code: "DUPLICATE_TITLE",
                        });
                    return ok(c, report, 201);
                } catch (error) {
                    if (error instanceof CsvError)
                        return fail(c, error.message, 400, {
                            code: "INVALID_CSV",
                        });
                    throw error;
                }
            },
        );
}
