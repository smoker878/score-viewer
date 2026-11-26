import type { ScoreSubject } from "#/shared/score-subjects";
import { reportColumnLabel } from "#/shared/score-subjects";

import type { ScoreEntry } from "../api";

const rankColumns = [
    { key: "gradeRank", label: "總排名" },
    { key: "classRank", label: "班排" },
] as const;

export function pdfRankColumns(subjects: ScoreSubject[]) {
    return rankColumns.map(({ key, label }) => ({
        key,
        label: reportColumnLabel(subjects, label),
    }));
}

export type PdfRank = (typeof rankColumns)[number]["key"];
type PdfScope = { kind: "grade" } | { kind: "class"; classroom: string };
export type PdfSort = "seat" | "total";

export type PdfRequest = {
    title: string;
    rows: ScoreEntry[];
    subjects: ScoreSubject[];
    scope: PdfScope;
    metricIndexes: number[];
    ranks: PdfRank[];
    sort: PdfSort;
};

export type PdfResult = { bytes: ArrayBuffer } | { failed: true };

export function pdfScopeLabel(scope: PdfScope) {
    return scope.kind === "grade" ? "全年級" : `班級 ${scope.classroom}`;
}
