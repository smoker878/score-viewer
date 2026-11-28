import { expect, it } from "vitest";

import {
    rankScores,
    scoreBuckets,
    scoreOf,
    summarize,
    totalScore,
    withNormalExpectedCounts,
} from "./view-model";

const rows = [
    {
        id: 1,
        classroom: "201",
        seat: 1,
        name: "測試一",
        scores: [null, 0, 90.1, 90.2, 80, 6],
    },
    {
        id: 2,
        classroom: "202",
        seat: 1,
        name: "測試二",
        scores: [50, 0, 90, 90, 80, 0],
    },
];

it("includes all subjects and counts missing as zero without conflating explicit zeros", () => {
    expect(totalScore(rows[0].scores)).toBe(266.3);
    expect(scoreOf(rows[0], 0)).toBe(0);
    expect(summarize(rows, 0)).toEqual({ missing: 1, valid: 1, average: 25 });
    expect(summarize(rows, 1)).toEqual({ missing: 0, valid: 2, average: 0 });
    expect(summarize(rows, -1)).toMatchObject({
        missing: 1,
        valid: 1,
        average: 288.15,
    });
});

it("bins non-integers and assigns the maximum to the last bin", () => {
    const buckets = scoreBuckets([0, 9.99, 10, 100], 100, 10);
    expect(buckets[0]).toMatchObject({ label: "0~10", value: 2 });
    expect(buckets[1]).toMatchObject({ label: "10~20", value: 1 });
    expect(buckets.at(-1)).toMatchObject({ label: "90~100", value: 1 });
});

it("fits expected counts to the actual endpoints, including a shorter final bin", () => {
    const values = [2, 4];
    const buckets = withNormalExpectedCounts(
        scoreBuckets(values, 4.5, 2),
        values,
    );
    expect(buckets[1].expected).toBeCloseTo(1.36538, 5);
    expect(buckets[2].expected).toBeCloseTo(0.1837, 5);
});

it("uses half-step boundaries for discrete scores and skips constant scores", () => {
    const buckets = [
        { start: -0.5, end: 0.5 },
        { start: 0.5, end: 1.5 },
        { start: 1.5, end: 2.5 },
    ];
    const fit = withNormalExpectedCounts(buckets, [0, 2]);
    expect(fit[0].expected).toBeCloseTo(0.48346, 5);
    expect(fit[1].expected).toBeCloseTo(0.76585, 5);
    expect(fit[2].expected).toBeCloseTo(fit[0].expected ?? 0, 5);
    expect(withNormalExpectedCounts(buckets, [0.1, 0.1, 0.1])).toEqual(buckets);
    expect(withNormalExpectedCounts(buckets, [2])).toEqual(buckets);
});

it("ranks by total across the grade and within each class with competition ties", () => {
    const entries = [
        { ...rows[0], id: 1, classroom: "201", scores: [0, null] },
        { ...rows[0], id: 2, classroom: "202", scores: [95] },
        { ...rows[0], id: 3, classroom: "201", scores: [89.9, 0.1] },
        { ...rows[0], id: 4, classroom: "202", scores: [90] },
        { ...rows[0], id: 5, classroom: "201", scores: [90] },
    ];
    const ranks = rankScores(entries);
    expect(ranks.get(1)).toEqual({ gradeRank: 5, classRank: 3 });
    expect(ranks.get(2)).toEqual({ gradeRank: 1, classRank: 1 });
    expect(ranks.get(3)).toEqual({ gradeRank: 2, classRank: 1 });
    expect(ranks.get(4)).toEqual({ gradeRank: 2, classRank: 2 });
    expect(ranks.get(5)).toEqual({ gradeRank: 2, classRank: 1 });
    expect(entries.map(({ id }) => id)).toEqual([1, 2, 3, 4, 5]);
});
