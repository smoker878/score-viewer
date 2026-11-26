import { zValidator } from "@hono/zod-validator";
import { asc, desc, eq } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import { Hono } from "hono";
import { z } from "zod";

import { CsvError } from "#/shared/score-csv";
import type { ScoreSubject } from "#/shared/score-subjects";
import { isSubjectMax, subjectLabelLimit } from "#/shared/score-subjects";

import { createAuthMiddleware } from "../auth/middleware";
import type { AppEnv, Auth } from "../auth/types";
import type { AppDB } from "../lib/db";
import { fail, ok } from "../lib/response";
import { zodValidationHook } from "../lib/validation";
import { parseScores } from "./csv";
import { scoreReport, scoreRow } from "./model";

const reportParamSchema = z.object({ id: z.coerce.number().int().positive() });
const titleSchema = z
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
    );
const uploadSchema = z.object({
    title: titleSchema,
    csv: z.string().min(1),
    subjects: z
        .array(
            z.object({
                label: z.string().min(1).max(subjectLabelLimit),
                max: z
                    .number()
                    .refine(isSubjectMax, "滿分須為正數，最多兩位小數"),
            }),
        )
        .min(1, "至少需要一個科目")
        .refine(
            (subjects) =>
                Number.isSafeInteger(
                    subjects.reduce(
                        (sum, { max }) => sum + Math.round(max * 100),
                        0,
                    ),
                ),
            "科目滿分加總超出可支援範圍",
        ),
});
const replacementSchema = uploadSchema.partial({ title: true });
const updateSchema = z.union([
    replacementSchema,
    z.strictObject({ title: titleSchema }),
]);
const reportFields = { id: scoreReport.id, title: scoreReport.title };

function reportNotFound(c: Context<AppEnv>) {
    return fail(c, "找不到這份成績單", 404);
}

function duplicateTitle(c: Context<AppEnv>) {
    return fail(c, "這個標題已存在，請更換標題", 409, {
        code: "DUPLICATE_TITLE",
    });
}

function previewCsv(
    c: Context<AppEnv>,
    title: string,
    csv: string,
    subjects: ScoreSubject[],
) {
    try {
        const rows = parseScores(csv, subjects);
        return ok(c, {
            title,
            classrooms: new Set(rows.map((row) => row.classroom)).size,
            students: rows.length,
            missing: rows.reduce(
                (count, row) =>
                    count + row.scores.filter((score) => score === null).length,
                0,
            ),
        });
    } catch (error) {
        if (error instanceof CsvError)
            return fail(c, error.message, 400, { code: "INVALID_CSV" });
        throw error;
    }
}

function insertRows(
    tx: Pick<AppDB, "insert">,
    reportId: number,
    rows: ReturnType<typeof parseScores>,
) {
    for (let index = 0; index < rows.length; index += 100) {
        tx.insert(scoreRow)
            .values(
                rows.slice(index, index + 100).map((row) => ({
                    ...row,
                    reportId,
                })),
            )
            .run();
    }
}

export function createScoreRoutes(db: AppDB, auth: Auth) {
    const requireAuth = createAuthMiddleware(auth);
    const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) =>
        c.get("user").isAdmin ? next() : fail(c, "只有管理員可管理成績單", 403);
    const validateReportId = zValidator(
        "param",
        reportParamSchema,
        zodValidationHook,
    );
    const reportByTitle = (title: string) =>
        db
            .select({ id: scoreReport.id })
            .from(scoreReport)
            .where(eq(scoreReport.title, title))
            .get();
    return new Hono<AppEnv>()
        .get("/reports", (c) =>
            ok(
                c,
                db
                    .select(reportFields)
                    .from(scoreReport)
                    .orderBy(desc(scoreReport.id))
                    .all(),
            ),
        )
        .get("/reports/:id", validateReportId, (c) => {
            const { id } = c.req.valid("param");
            const report = db
                .select({ ...reportFields, subjects: scoreReport.subjects })
                .from(scoreReport)
                .where(eq(scoreReport.id, id))
                .get();
            if (!report) return reportNotFound(c);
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
        })
        .post(
            "/reports/preview",
            requireAuth,
            requireAdmin,
            zValidator("json", uploadSchema, zodValidationHook),
            (c) => {
                const { csv, subjects, title } = c.req.valid("json");
                if (reportByTitle(title)) return duplicateTitle(c);
                return previewCsv(c, title, csv, subjects);
            },
        )
        .post(
            "/reports",
            requireAuth,
            requireAdmin,
            zValidator("json", uploadSchema, zodValidationHook),
            (c) => {
                const { id: createdBy } = c.get("user");
                const { title, csv, subjects } = c.req.valid("json");
                try {
                    const rows = parseScores(csv, subjects);
                    const report = db.transaction((tx) => {
                        const saved = tx
                            .insert(scoreReport)
                            .values({
                                title,
                                subjects,
                                createdBy,
                                createdAt: new Date(),
                            })
                            .onConflictDoNothing({ target: scoreReport.title })
                            .returning(reportFields)
                            .get();
                        if (!saved) return undefined;
                        insertRows(tx, saved.id, rows);
                        return saved;
                    });
                    if (!report) return duplicateTitle(c);
                    return ok(c, report, 201);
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
            "/reports/:id/preview",
            requireAuth,
            requireAdmin,
            validateReportId,
            zValidator("json", replacementSchema, zodValidationHook),
            (c) => {
                const { id } = c.req.valid("param");
                const { title, csv, subjects } = c.req.valid("json");
                const current = db
                    .select(reportFields)
                    .from(scoreReport)
                    .where(eq(scoreReport.id, id))
                    .get();
                if (!current) return reportNotFound(c);
                if (
                    title !== undefined &&
                    title !== current.title &&
                    reportByTitle(title)
                )
                    return duplicateTitle(c);
                return previewCsv(c, title ?? current.title, csv, subjects);
            },
        )
        .patch(
            "/reports/:id",
            requireAuth,
            requireAdmin,
            validateReportId,
            zValidator("json", updateSchema, zodValidationHook),
            (c) => {
                const { id } = c.req.valid("param");
                const input = c.req.valid("json");
                const { title } = input;
                try {
                    const replacement =
                        "csv" in input
                            ? {
                                  subjects: input.subjects,
                                  rows: parseScores(input.csv, input.subjects),
                              }
                            : undefined;
                    const result = db.transaction(
                        (tx) => {
                            const current = tx
                                .select(reportFields)
                                .from(scoreReport)
                                .where(eq(scoreReport.id, id))
                                .get();
                            if (!current) return { status: "missing" } as const;
                            if (
                                title !== undefined &&
                                title !== current.title
                            ) {
                                const existing = tx
                                    .select(reportFields)
                                    .from(scoreReport)
                                    .where(eq(scoreReport.title, title))
                                    .get();
                                if (existing)
                                    return { status: "duplicate" } as const;
                            }
                            if (replacement || title !== undefined) {
                                tx.update(scoreReport)
                                    .set({
                                        title,
                                        subjects: replacement?.subjects,
                                    })
                                    .where(eq(scoreReport.id, id))
                                    .run();
                            }
                            if (replacement) {
                                tx.delete(scoreRow)
                                    .where(eq(scoreRow.reportId, id))
                                    .run();
                                insertRows(tx, id, replacement.rows);
                            }
                            return {
                                status: "saved",
                                report: { id, title: title ?? current.title },
                            } as const;
                        },
                        { behavior: "immediate" },
                    );
                    if (result.status === "missing") return reportNotFound(c);
                    if (result.status === "duplicate") return duplicateTitle(c);
                    return ok(c, result.report);
                } catch (error) {
                    if (error instanceof CsvError)
                        return fail(c, error.message, 400, {
                            code: "INVALID_CSV",
                        });
                    throw error;
                }
            },
        )
        .delete(
            "/reports/:id",
            requireAuth,
            requireAdmin,
            validateReportId,
            (c) => {
                const { id } = c.req.valid("param");
                const report = db.transaction((tx) => {
                    tx.delete(scoreRow).where(eq(scoreRow.reportId, id)).run();
                    return tx
                        .delete(scoreReport)
                        .where(eq(scoreReport.id, id))
                        .returning(reportFields)
                        .get();
                });
                if (!report) return reportNotFound(c);
                return ok(c, report);
            },
        );
}
