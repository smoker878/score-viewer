export type ScoreSubject = { label: string; max: number };

export const totalLabel = "總成績";
export const subjectLabelLimit = 60;
export const decimalScorePattern = /^\d+(?:\.\d{1,2})?$/;

export function reportColumnLabel(
    subjects: readonly ScoreSubject[],
    label: string,
    suffix = "（系統）",
) {
    while (subjects.some((subject) => subject.label === label)) {
        label += suffix;
    }
    return label;
}

export function isSubjectMax(max: number) {
    const cents = Math.round(max * 100);
    return max > 0 && Number.isSafeInteger(cents) && max === cents / 100;
}

export function scoreMetrics(
    subjects: readonly ScoreSubject[],
    total = totalLabel,
    suffix?: string,
) {
    const totalCents = subjects.reduce(
        (sum, { max }) => sum + Math.round(max * 100),
        0,
    );
    return [
        ...subjects.map((subject, index) => ({ ...subject, index })),
        {
            label: reportColumnLabel(subjects, total, suffix),
            max: totalCents / 100,
            index: -1,
        },
    ];
}
