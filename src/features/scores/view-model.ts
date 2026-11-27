import type { ScoreEntry } from "./api";

export function totalScore(scores: readonly (number | null)[]) {
    return (
        scores.reduce<number>(
            (sum, value) => sum + Math.round((value ?? 0) * 100),
            0,
        ) / 100
    );
}

export function scoreOf(row: ScoreEntry, index: number) {
    return index < 0 ? totalScore(row.scores) : (row.scores[index] ?? 0);
}

export function rankScores(rows: readonly ScoreEntry[]) {
    const ordered = rows
        .map(({ id, classroom, scores }) => ({
            id,
            classroom,
            total: totalScore(scores),
        }))
        .sort((a, b) => b.total - a.total);
    const classes = new Map<
        string,
        { count: number; total: number; rank: number }
    >();
    const ranks = new Map<number, { gradeRank: number; classRank: number }>();
    let gradeRank = 0;
    ordered.forEach(({ id, classroom, total }, index) => {
        if (ordered[index - 1]?.total !== total) gradeRank = index + 1;
        const previous = classes.get(classroom);
        const count = (previous?.count ?? 0) + 1;
        const classRank = previous?.total === total ? previous.rank : count;
        classes.set(classroom, { count, total, rank: classRank });
        ranks.set(id, { gradeRank, classRank });
    });
    return ranks;
}

export function missingOf(row: ScoreEntry, index: number) {
    return index < 0 ? row.scores.includes(null) : row.scores[index] === null;
}

export function summarize(rows: readonly ScoreEntry[], index: number) {
    const missing = rows.filter((row) => missingOf(row, index)).length;
    return {
        missing,
        valid: rows.length - missing,
        average: rows.length
            ? rows.reduce((sum, row) => sum + scoreOf(row, index), 0) /
              rows.length
            : 0,
    };
}

export function scoreBuckets(values: number[], max: number, step: number) {
    const maxCents = Math.round(max * 100);
    const stepCents = Math.round(step * 100);
    const buckets = Array.from(
        { length: Math.ceil(maxCents / stepCents) },
        (_, i) => {
            const start = i * stepCents;
            const end = Math.min(start + stepCents, maxCents);
            return {
                label: `${start / 100}–${end / 100}${end < maxCents ? "未滿" : ""}`,
                value: 0,
                start: start / 100,
                end: end / 100,
            };
        },
    );
    for (const value of values) {
        const bucket =
            buckets[
                Math.min(
                    buckets.length - 1,
                    Math.floor(Math.round(value * 100) / stepCents),
                )
            ];
        if (bucket) bucket.value++;
    }
    return buckets;
}

function normalCdf(z: number) {
    // Approximate the standard normal tail (Abramowitz and Stegun 26.2.17).
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const tail =
        (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) *
        t *
        (0.31938153 +
            t *
                (-0.356563782 +
                    t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return z < 0 ? tail : 1 - tail;
}

export function withNormalExpectedCounts<
    T extends { start: number; end: number },
>(buckets: T[], values: number[]): (T & { expected?: number })[] {
    if (buckets.length < 2 || values.every((value) => value === values[0])) {
        return buckets;
    }

    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const variance =
        values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
        values.length;
    const deviation = Math.sqrt(variance);
    return buckets.map((bucket) => ({
        ...bucket,
        expected:
            values.length *
            (normalCdf((bucket.end - mean) / deviation) -
                normalCdf((bucket.start - mean) / deviation)),
    }));
}

export const formatScore = new Intl.NumberFormat("zh-TW", {
    maximumFractionDigits: 2,
}).format;
