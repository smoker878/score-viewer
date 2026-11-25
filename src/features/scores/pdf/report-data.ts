import { boxRows } from "@tanstack/charts/box";

import { formatScore, rankScores, scoreOf } from "../view-model";
import type { PdfRequest } from "./report-options";
import { pdfMetrics, pdfRankColumns, pdfScopeLabel } from "./report-options";

const classOrder = new Intl.Collator("zh-TW", { numeric: true });

export function buildPdfReport(request: PdfRequest) {
    const { title, scope, sort } = request;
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
    const metrics = pdfMetrics.filter(({ index }) =>
        request.metricIndexes.includes(index),
    );
    const rankColumns = pdfRankColumns.filter(({ key }) =>
        request.ranks.includes(key),
    );
    const ranks = rankColumns.length ? rankScores(request.rows) : undefined;

    return {
        title,
        scope: pdfScopeLabel(scope),
        columns: [
            { label: "班級", weight: 1.4, numeric: false },
            { label: "座號", weight: 1.1, numeric: true },
            { label: "姓名", weight: 2.4, numeric: false },
            ...metrics.map(({ label }) => ({
                label,
                weight: 1,
                numeric: true,
            })),
            ...rankColumns.map(({ label }) => ({
                label,
                weight: 1,
                numeric: true,
            })),
        ],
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
