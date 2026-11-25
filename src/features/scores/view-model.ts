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
    const buckets = Array.from({ length: Math.ceil(max / step) }, (_, i) => {
        const start = i * step;
        const end = Math.min(start + step, max);
        return { label: `${start}–${end}${end < max ? "未滿" : ""}`, value: 0 };
    });
    for (const value of values) {
        const bucket =
            buckets[Math.min(buckets.length - 1, Math.floor(value / step))];
        if (bucket) bucket.value++;
    }
    return buckets;
}

export const formatScore = new Intl.NumberFormat("zh-TW", {
    maximumFractionDigits: 2,
}).format;
