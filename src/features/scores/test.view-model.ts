import { expect, it } from "vitest";

import {
    rankScores,
    scoreBuckets,
    scoreOf,
    summarize,
    totalScore,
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
    expect(buckets[0].value).toBe(2);
    expect(buckets[1].value).toBe(1);
    expect(buckets.at(-1)?.value).toBe(1);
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
