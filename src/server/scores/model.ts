import { integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

import type { ReportTitleTranslations } from "#/shared/report-titles";
import type { ScoreSubject } from "#/shared/score-subjects";

import { user } from "../auth/model.ts";

export const scoreReport = sqliteTable("score_report", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull().unique(),
    titleTranslations: text("title_translations", { mode: "json" })
        .$type<ReportTitleTranslations>()
        .notNull()
        .default({}),
    subjects: text("subjects", { mode: "json" })
        .$type<ScoreSubject[]>()
        .notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    createdBy: text("created_by")
        .notNull()
        .references(() => user.id),
});

export const scoreRow = sqliteTable(
    "score_row",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        reportId: integer("report_id")
            .notNull()
            .references(() => scoreReport.id),
        classroom: text("classroom").notNull(),
        seat: integer("seat").notNull(),
        name: text("name").notNull(),
        scores: text("scores", { mode: "json" })
            .$type<(number | null)[]>()
            .notNull(),
    },
    (table) => [unique().on(table.reportId, table.classroom, table.seat)],
);
