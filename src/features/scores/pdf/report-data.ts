import { boxRows } from "@tanstack/charts/box";

import { createI18n } from "#/lib/i18n-core";

import { formatScore, rankScores, scoreOf } from "../view-model";
import type { PdfRequest } from "./report-options";
import { pdfMetrics, pdfRankColumns, pdfScopeLabel } from "./report-options";

const classOrder = new Intl.Collator("zh-TW", { numeric: true });
export const pdfI18n = createI18n();

type PdfColumn = {
    id: string;
    label: string;
    widthPt?: number;
    breakLongHeader?: boolean;
};

export function buildPdfReport(request: PdfRequest) {
    const { language, title, scope, sort, subjects } = request;
    const t = pdfI18n.getFixedT(language);
    const rows = request.rows
        .filter(
            (row) =>
                scope.kind === "grade" || row.classroom === scope.classroom,
        )
        .map((row) => ({ ...row, total: scoreOf(row, -1) }))
        .sort(
            (a, b) =>
                (sort === "total" ? b.total - a.total : 0) ||
                classOrder.compare(a.classroom, b.classroom) ||
                (a.classroom < b.classroom
                    ? -1
                    : Number(a.classroom > b.classroom)) ||
                a.seat - b.seat ||
                a.id - b.id,
        );
    const metrics = pdfMetrics(subjects, t).filter(({ index }) =>
        request.metricIndexes.includes(index),
    );
    const rankColumns = pdfRankColumns(subjects, t).filter(({ key }) =>
        request.ranks.includes(key),
    );
    const ranks = rankColumns.length ? rankScores(request.rows) : undefined;
    const columns: PdfColumn[] = [
        { id: "classroom", label: t("classroom"), widthPt: 52 },
        { id: "seat", label: t("seat"), widthPt: 32 },
        { id: "name", label: t("studentName"), widthPt: 72 },
        ...metrics.map(({ label, index }) => ({
            id: `metric-${index}`,
            label,
            breakLongHeader: index >= 0 || label !== t("totalScore"),
        })),
        ...rankColumns.map(({ label, key }) => ({
            id: key,
            label,
            breakLongHeader: label !== t(key),
        })),
    ];

    return {
        language,
        title,
        scope: pdfScopeLabel(scope, t),
        columns,
        rows: rows.map((row) => ({
            id: row.id,
            values: [
                row.classroom,
                String(row.seat),
                row.name,
                ...metrics.map(({ index }) =>
                    formatScore(index < 0 ? row.total : scoreOf(row, index)),
                ),
                ...rankColumns.map(({ key }) =>
                    String(ranks?.get(row.id)?.[key] ?? "—"),
                ),
            ],
        })),
        boxes: metrics.flatMap(({ index, label, max }) => {
            const points = rows.map((row) => ({
                label,
                value: index < 0 ? row.total : scoreOf(row, index),
            }));
            const entries = boxRows(points, {
                category: "label",
                value: "value",
            });
            const box = entries.find((item) => item.kind === "summary");
            if (!box) return [];
            const { whiskerLow, whiskerHigh, q1, median, q3 } = box;
            return [
                {
                    label,
                    max,
                    isTotal: index < 0,
                    whiskerLow,
                    whiskerHigh,
                    q1,
                    median,
                    q3,
                    average:
                        points.reduce((sum, point) => sum + point.value, 0) /
                        points.length,
                    outliers: [
                        ...new Set(
                            entries.flatMap((item) =>
                                item.kind === "outlier" ? [item.value] : [],
                            ),
                        ),
                    ],
                },
            ];
        }),
    };
}

export type PdfReport = ReturnType<typeof buildPdfReport>;
