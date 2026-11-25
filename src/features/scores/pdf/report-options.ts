import { subjects, total } from "#/shared/score-subjects";

import type { ScoreEntry } from "../api";

export const pdfMetrics = [...subjects, total].map((metric, position) => ({
    ...metric,
    index: position === subjects.length ? -1 : position,
}));

export const pdfRankColumns = [
    { key: "gradeRank", label: "總排名" },
    { key: "classRank", label: "班排" },
] as const;

export type PdfRank = (typeof pdfRankColumns)[number]["key"];
type PdfScope = { kind: "grade" } | { kind: "class"; classroom: string };
export type PdfSort = "seat" | "total";

export type PdfRequest = {
    title: string;
    rows: ScoreEntry[];
    scope: PdfScope;
    metricIndexes: number[];
    ranks: PdfRank[];
    sort: PdfSort;
};

export type PdfResult = { bytes: ArrayBuffer } | { failed: true };

export function pdfScopeLabel(scope: PdfScope) {
    return scope.kind === "grade" ? "全年級" : `班級 ${scope.classroom}`;
}
