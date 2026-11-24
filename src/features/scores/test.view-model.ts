import { expect, it } from "vitest";

import { scoreBuckets, scoreOf, summarize, totalScore } from "./view-model";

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
