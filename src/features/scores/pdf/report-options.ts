import type { TFunction } from "i18next";

import type { AppLanguage } from "#/lib/i18n-core";
import type { ScoreSubject } from "#/shared/score-subjects";
import { reportColumnLabel, scoreMetrics } from "#/shared/score-subjects";

import type { ScoreEntry } from "../api";

const rankKeys = ["gradeRank", "classRank"] as const;

export function pdfMetrics(subjects: ScoreSubject[], t: TFunction) {
    return scoreMetrics(subjects, t("totalScore"), t("systemColumnSuffix"));
}

export function pdfRankColumns(subjects: ScoreSubject[], t: TFunction) {
    return rankKeys.map((key) => ({
        key,
        label: reportColumnLabel(subjects, t(key), t("systemColumnSuffix")),
    }));
}

export type PdfRank = (typeof rankKeys)[number];
type PdfScope = { kind: "grade" } | { kind: "class"; classroom: string };
export type PdfSort = "seat" | "total";

export type PdfRequest = {
    language: AppLanguage;
    title: string;
    rows: ScoreEntry[];
    subjects: ScoreSubject[];
    scope: PdfScope;
    metricIndexes: number[];
    ranks: PdfRank[];
    sort: PdfSort;
};

export type PdfResult = { bytes: ArrayBuffer } | { failed: true };

export function pdfScopeLabel(scope: PdfScope, t: TFunction) {
    return scope.kind === "grade"
        ? t("wholeGrade")
        : t("className", { name: scope.classroom });
}
