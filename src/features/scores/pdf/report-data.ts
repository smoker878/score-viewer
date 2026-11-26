import { boxRows } from "@tanstack/charts/box";

import { scoreMetrics } from "#/shared/score-subjects";

import { formatScore, rankScores, scoreOf } from "../view-model";
import type { PdfRequest } from "./report-options";
import { pdfRankColumns, pdfScopeLabel } from "./report-options";

const classOrder = new Intl.Collator("zh-TW", { numeric: true });

type PdfColumn = { id: string; label: string; widthPt?: number };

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
    const metrics = scoreMetrics(request.subjects).filter(({ index }) =>
        request.metricIndexes.includes(index),
    );
    const rankColumns = pdfRankColumns(request.subjects).filter(({ key }) =>
        request.ranks.includes(key),
    );
    const ranks = rankColumns.length ? rankScores(request.rows) : undefined;
    const columns: PdfColumn[] = [
        { id: "classroom", label: "班級", widthPt: 52 },
        { id: "seat", label: "座號", widthPt: 32 },
        { id: "name", label: "姓名", widthPt: 72 },
        ...metrics.map(({ label, index }) => ({
            id: `metric-${index}`,
            label,
        })),
        ...rankColumns.map(({ label, key }) => ({ id: key, label })),
    ];

    return {
        title,
        scope: pdfScopeLabel(scope),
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
