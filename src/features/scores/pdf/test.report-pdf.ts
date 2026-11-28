import { fileURLToPath } from "node:url";

import type { ElementInfo } from "@formepdf/core";
import { renderDocumentWithLayout } from "@formepdf/core";
import { createElement } from "react";
import { expect, it } from "vitest";

import { scoreMetrics } from "#/shared/score-subjects";

import { buildPdfBoxPlot, plotLabelWidth } from "./report-box-plot";
import { buildPdfReport } from "./report-data";
import { ReportDocument } from "./report-document";
import type { PdfRequest } from "./report-options";

const rows = [
    { id: 1, classroom: "10", seat: 1, name: "合成甲", scores: [80] },
    { id: 2, classroom: "2", seat: 10, name: "合成乙", scores: [null, 70] },
    { id: 3, classroom: "2", seat: 2, name: "合成丙", scores: [65, 5] },
];
const request: PdfRequest = {
    language: "zh-Hant",
    title: "合成測試成績單",
    rows,
    subjects: [
        { label: "國文", max: 100 },
        { label: "英文", max: 100 },
        { label: "數學", max: 100 },
        { label: "自然", max: 100 },
        { label: "社會", max: 100 },
        { label: "作文", max: 6 },
    ],
    scope: { kind: "grade" },
    metricIndexes: [0, -1],
    ranks: ["gradeRank", "classRank"],
    sort: "seat",
};

it("sorts by class then seat, or by total with class and seat as tie breakers", () => {
    expect(buildPdfReport(request).rows.map(({ id }) => id)).toEqual([3, 2, 1]);
    expect(
        buildPdfReport({ ...request, sort: "total" }).rows.map(({ id }) => id),
    ).toEqual([1, 3, 2]);
});

it("scopes boxes and rows to a single class but keeps grade-wide ranks and full totals", () => {
    const report = buildPdfReport({
        ...request,
        scope: { kind: "class", classroom: "2" },
    });
    expect(report.columns.map(({ label }) => label)).toEqual([
        "班級",
        "座號",
        "姓名",
        "國文",
        "總成績",
        "總排名",
        "班排",
    ]);
    expect(report.rows[1]?.values).toEqual([
        "2",
        "10",
        "合成乙",
        "0",
        "70",
        "2",
        "1",
    ]);
    expect(report.boxes).toMatchObject([
        { label: "國文", average: 32.5, median: 32.5 },
        { label: "總成績", average: 70, median: 70 },
    ]);
});

it("keeps average markers on their rows and separates colliding labels", () => {
    const box = {
        label: "國文" as const,
        max: 100 as const,
        whiskerLow: 0,
        q1: 20,
        median: 40,
        q3: 60,
        whiskerHigh: 100,
        average: 80,
        outliers: [5],
    };
    const spread = buildPdfBoxPlot(100, [
        box,
        {
            ...box,
            label: "英文",
            whiskerLow: 94,
            q1: 95,
            median: 96,
            q3: 97,
            average: 97.25,
        },
    ]);
    const [first, second] = spread.rows;
    expect(first.labels.map(({ value }) => value)).toEqual([
        "0",
        "20",
        "40",
        "60",
        "100",
    ]);
    expect(first.labels.every(({ x, anchor }) => x === anchor)).toBe(true);
    expect(first.average.value).toBe("80");
    expect(spread.ticks.map(({ label }) => label)).toContain("100");
    for (const mark of ["<line", "<rect", "<circle", "<path"]) {
        expect(spread.content).toContain(mark);
    }
    expect(first.center).toBeLessThan(second.center);
    expect(second.labels.at(-1)?.x).toBe(first.labels.at(-1)?.x);
    expect(second.labels[0].x).toBeLessThan(second.labels[0].anchor);
    expect(
        second.labels
            .slice(1)
            .every(({ x }, i) => x - second.labels[i].x >= plotLabelWidth),
    ).toBe(true);
    expect(spread.content).toContain(
        `x1="${second.labels[0].x}" y1="${second.center - 17}" x2="${second.labels[0].anchor}"`,
    );
    const markCenters = Array.from(
        spread.content.matchAll(/<circle[^>]+cy="([^"]+)"/g),
        ([, cy]) => Number(cy),
    );
    for (const [index, row] of spread.rows.entries()) {
        expect(row.center).toBeCloseTo(markCenters[index]);
        expect(spread.content).toContain(
            `M${row.average.x} ${row.center - 4} l-4 7 h8 z`,
        );
    }
    expect(
        buildPdfBoxPlot(6, [
            {
                ...box,
                label: "作文",
                max: 6,
                q1: 1,
                median: 2,
                q3: 3,
                whiskerHigh: 6,
                average: 4,
            },
        ]).ticks.map(({ label }) => label),
    ).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
});

function textOf(element: ElementInfo): string {
    return element.textContent ?? element.children.map(textOf).join("");
}

function descendants(elements: ElementInfo[]): ElementInfo[] {
    return elements.flatMap((element) => [
        element,
        ...descendants(element.children),
    ]);
}

const fontUrl = fileURLToPath(new URL("../NotoSansTC.ttf", import.meta.url));
const boldFontUrl = fileURLToPath(
    new URL("../NotoSansTC-Bold.ttf", import.meta.url),
);

it("renders English PDF labels and keeps a full A4 table within the page", async () => {
    const report = buildPdfReport({
        ...request,
        language: "en",
        scope: { kind: "class", classroom: "10" },
        metricIndexes: scoreMetrics(request.subjects).map(({ index }) => index),
    });
    expect(report.columns.map(({ label }) => label)).toEqual([
        "Class",
        "Seat no.",
        "Name",
        "國文",
        "英文",
        "數學",
        "自然",
        "社會",
        "作文",
        "Total score",
        "Grade rank",
        "Class rank",
    ]);
    const { layout, pdf } = await renderDocumentWithLayout(
        createElement(ReportDocument, { report, fontUrl, boldFontUrl }),
    );
    expect(new TextDecoder().decode(pdf)).toMatch(/\/Lang\s*\(en\)/);
    const page = layout.pages[0];
    const pageText = page.elements.map(textOf).join("");
    expect(pageText).toContain(request.title);
    expect(pageText).toContain("Class 10 · 1 student");
    expect(pageText).toContain("Box plots");
    expect(pageText).toContain("Subjects scored out of 100");
    expect(pageText).toContain("Missing scores count as zero.");
    expect(pageText).toContain("Score table");
    expect(pageText).toContain("合成甲");

    const table = descendants(page.elements).find(
        ({ nodeType }) => nodeType === "Table",
    );
    if (!table) throw new Error("Expected a table on the first page");
    expect(table.x + table.width).toBeLessThanOrEqual(
        page.contentX + page.contentWidth + 0.1,
    );
    const header = table.children[0];
    expect(header.children.map(textOf)).toEqual(
        report.columns.map(({ label }) => label),
    );
    for (const cell of header.children) {
        for (const line of descendants(cell.children).filter(
            ({ nodeType }) => nodeType === "TextLine",
        )) {
            expect(line.x + line.width).toBeLessThanOrEqual(
                cell.x + cell.width + 0.1,
            );
        }
    }
});

it("uses English plural and grouped headings and disambiguates translated labels", async () => {
    const subjects = [
        { label: "Total score", max: 100 },
        { label: "Grade rank", max: 100 },
        ...Array.from({ length: 7 }, (_, i) => ({
            label: `測試${i + 1}`,
            max: 100,
        })),
    ];
    const report = buildPdfReport({
        ...request,
        language: "en",
        subjects,
        metricIndexes: scoreMetrics(subjects).map(({ index }) => index),
    });
    expect(report.columns.map(({ label }) => label)).toEqual(
        expect.arrayContaining([
            "Total score",
            "Total score (system)",
            "Grade rank",
            "Grade rank (system)",
        ]),
    );
    expect(report.boxes.at(-1)?.label).toBe("Total score (system)");
    const { layout } = await renderDocumentWithLayout(
        createElement(ReportDocument, { report, fontUrl, boldFontUrl }),
    );
    const text = layout.pages
        .flatMap(({ elements }) => elements.map(textOf))
        .join("");
    expect(text).toContain("Entire grade · 3 students");
    expect(text).toContain("Score table (1/2)");
    expect(text).toContain("Score table (2/2)");
});

it("keeps decimal scores and grouped totals on one line within a full A4 table", async () => {
    const subjects = request.subjects.map((subject, i) =>
        i === 1 ? { ...subject, max: 20_000 } : subject,
    );
    const report = buildPdfReport({
        ...request,
        subjects,
        metricIndexes: scoreMetrics(subjects).map(({ index }) => index),
        rows: [
            { ...rows[0], scores: [98.75, 1135.81] },
            { ...rows[1], scores: [0, 12_345.67] },
        ],
    });
    const { layout } = await renderDocumentWithLayout(
        createElement(ReportDocument, { report, fontUrl, boldFontUrl }),
    );
    const tables = layout.pages.flatMap((page) =>
        descendants(page.elements)
            .filter(({ nodeType }) => nodeType === "Table")
            .map((table) => ({ page, table })),
    );
    expect(tables).toHaveLength(1);
    const [{ page, table }] = tables;
    expect(table.x + table.width).toBeLessThanOrEqual(
        page.contentX + page.contentWidth + 0.1,
    );
    expect(table.children[0].children).toHaveLength(12);

    const scoreCells = table.children
        .slice(1)
        .flatMap(({ children }) =>
            children.filter((_, index) =>
                report.columns[index].id.startsWith("metric-"),
            ),
        );
    const scores = scoreCells.map((cell) => {
        const lines = descendants(cell.children).filter(
            ({ nodeType }) => nodeType === "TextLine",
        );
        expect(lines).toHaveLength(1);
        expect(lines[0].x + lines[0].width).toBeLessThanOrEqual(
            cell.x + cell.width + 0.1,
        );
        return textOf(lines[0]);
    });
    expect(scores).toEqual(
        expect.arrayContaining(["98.75", "1,234.56", "12,345.67"]),
    );
});

it("paginates custom subjects without dropping chart rows or table columns", async () => {
    const subjects = Array.from({ length: 12 }, (_, i) => ({
        label: `實作科目${i + 1}`,
        max: 25,
    }));
    const report = buildPdfReport({
        ...request,
        subjects,
        metricIndexes: scoreMetrics(subjects).map(({ index }) => index),
        rows: [{ ...rows[0], scores: subjects.map(() => 20) }],
    });
    expect(report.boxes.at(-1)).toMatchObject({ label: "總成績", max: 300 });
    const { layout } = await renderDocumentWithLayout(
        createElement(ReportDocument, { report, fontUrl, boldFontUrl }),
    );
    const nodes = layout.pages.flatMap(({ elements }) => descendants(elements));
    expect(nodes.filter(({ nodeType }) => nodeType === "Svg")).toHaveLength(3);
    const tables = nodes.filter(({ nodeType }) => nodeType === "Table");
    expect(tables).toHaveLength(2);
    expect(
        tables.flatMap(({ children }) => children[0].children.map(textOf)),
    ).toEqual([
        ...report.columns.slice(0, 12).map(({ label }) => label),
        ...report.columns.slice(0, 3).map(({ label }) => label),
        ...report.columns.slice(12).map(({ label }) => label),
    ]);
});

it("only renders selected chart groups and keeps inline labels and ticks inside the chart frame", async () => {
    const report = buildPdfReport({ ...request, metricIndexes: [0] });
    report.boxes[0] = {
        ...report.boxes[0],
        whiskerLow: 0,
        q1: 20,
        median: 40,
        q3: 60,
        whiskerHigh: 100,
        average: 80,
    };
    const { layout } = await renderDocumentWithLayout(
        createElement(ReportDocument, { report, fontUrl, boldFontUrl }),
    );
    const nodes = descendants(layout.pages[0].elements);
    const chart = nodes.find(({ nodeType }) => nodeType === "Svg");
    if (!chart) throw new Error("Expected a chart on the first page");
    expect(nodes.filter(({ nodeType }) => nodeType === "Svg")).toHaveLength(1);
    const median = nodes.filter(({ textContent }) => textContent === "40");
    expect(median).toHaveLength(2);
    const [inline, tick] = median;
    expect(inline.y).toBeGreaterThan(chart.y);
    expect(inline.y + inline.height).toBeLessThan(chart.y + chart.height / 2);
    expect(tick.y).toBeCloseTo(chart.y + chart.height);
    expect(inline.x).toBeCloseTo(tick.x);
    const [average, averageTick] = nodes.filter(
        ({ textContent, y }) =>
            textContent === "80" &&
            y >= chart.y &&
            y <= chart.y + chart.height + 0.1,
    );
    expect(average.y).toBeGreaterThan(chart.y + chart.height / 2);
    expect(average.y).toBeLessThan(averageTick.y);
    expect(average.x).toBeCloseTo(averageTick.x);
});

it("renders A4 with a chart on page one and intact rows under a repeated table header", async () => {
    const report = buildPdfReport({
        ...request,
        metricIndexes: scoreMetrics(request.subjects).map(({ index }) => index),
        rows: Array.from({ length: 100 }, (_, i) => ({
            id: i + 1,
            classroom: "測試班",
            seat: i + 1,
            name: i === 0 ? "合成測試".repeat(25) : `合成${i + 1}`,
            scores: [75, 80, 89, 90, 92, 6],
        })),
    });
    const { pdf, layout } = await renderDocumentWithLayout(
        createElement(ReportDocument, { report, fontUrl, boldFontUrl }),
    );
    expect(new TextDecoder().decode(pdf.subarray(0, 5))).toBe("%PDF-");
    const pdfText = new TextDecoder().decode(pdf);
    expect(pdfText.match(/\/FontFile2\b/g)?.length).toBeGreaterThanOrEqual(2);
    const baseFonts = Array.from(
        pdfText.matchAll(/\/BaseFont\s*\/([^\s>]+)/g),
        ([, name]) => name,
    );
    expect(baseFonts).toContain("NotoSansTCTableHeader-Bold");
    expect(layout.pages.length).toBeGreaterThan(1);
    const first = layout.pages[0];
    expect(first.width).toBeCloseTo(595.28, 0);
    expect(first.height).toBeCloseTo(841.89, 0);
    const firstPageText = first.elements.map(textOf).join("");
    expect(firstPageText).toContain("箱型圖");
    expect(firstPageText).not.toMatch(/下鬚|上鬚/);
    const chartNodes = descendants(first.elements);
    const charts = chartNodes.filter(({ nodeType }) => nodeType === "Svg");
    expect(charts).toHaveLength(3);
    const [percent, essay, total] = charts;
    expect(percent.height).toBeGreaterThan(essay.height);
    expect(total.height).toBe(essay.height);
    expect(
        chartNodes.filter(
            ({ textContent, y }) =>
                textContent === "75" && y >= percent.y && y < essay.y,
        ),
    ).toHaveLength(2); // One combined statistic label and one average.
    for (const [chart, subjects, endTick] of [
        [percent, ["國文", "英文", "數學", "自然", "社會"], "100"],
        [essay, ["作文"], "6"],
        [total, ["總成績"], "500"],
    ] as const) {
        const labels = chartNodes.filter(
            ({ y }) => y >= chart.y && y <= chart.y + chart.height + 0.1,
        );
        expect(
            labels
                .filter(({ textContent }) =>
                    subjects.some((subject) => subject === textContent),
                )
                .map(({ textContent }) => textContent),
        ).toEqual(subjects);
        expect(
            labels.filter(
                ({ textContent, y }) =>
                    textContent === endTick &&
                    Math.abs(y - (chart.y + chart.height)) < 0.1,
            ),
            `Expected one ${endTick} tick for ${subjects.join(", ")}`,
        ).toHaveLength(1);
    }
    const seats: number[] = [];
    const names: string[] = [];
    let tablePages = 0;
    for (const [pageIndex, page] of layout.pages.entries()) {
        const table = page.elements.find(
            ({ nodeType }) => nodeType === "Table",
        );
        if (!table) {
            // A very tall first row can move the table past the chart page.
            expect(pageIndex).toBe(0);
            continue;
        }
        tablePages += 1;
        const [header, ...body] = table.children.filter(
            ({ nodeType }) => nodeType === "TableRow",
        );
        expect(header).toBeDefined();
        expect(header.children.map(textOf)).toEqual(
            report.columns.map(({ label }) => label),
        );
        expect(header.style.backgroundColor).toBeUndefined();
        for (const cell of header.children) {
            expect(cell.children[0].style).toMatchObject({
                fontFamily: "Noto Sans TC Table Header",
                fontWeight: 700,
            });
        }
        expect(header.width).toBeCloseTo(page.contentWidth, 0);
        expect(header.children[1].width).toBeCloseTo(32, 0);
        expect(header.children[2].width).toBeCloseTo(72, 0);
        for (const { children } of [header, ...body]) {
            for (const cell of children) {
                for (const text of cell.children) {
                    expect(text.style?.textAlign).toBe("Center");
                    expect(text.style?.color).toMatchObject({
                        r: 0,
                        g: 0,
                        b: 0,
                    });
                }
            }
        }
        for (const row of body) {
            if (seats.length % 2 === 0) {
                expect(row.style.backgroundColor).toBeUndefined();
            } else {
                const gray = 242 / 255;
                expect(row.style.backgroundColor).toMatchObject({
                    r: expect.closeTo(gray),
                    g: expect.closeTo(gray),
                    b: expect.closeTo(gray),
                });
            }
            expect(
                textOf(row.children[1]),
                JSON.stringify(row.children.map(textOf)),
            ).not.toBe("");
            expect(row.children).toHaveLength(report.columns.length);
            expect(row.y + row.height).toBeLessThanOrEqual(
                page.contentY + page.contentHeight + 0.1,
            );
            seats.push(Number(textOf(row.children[1])));
            names.push(textOf(row.children[2]));
        }
    }
    expect(tablePages).toBeGreaterThan(1);
    expect(seats).toEqual(report.rows.map(({ id }) => id));
    expect(names).toEqual(report.rows.map(({ values }) => values[2]));
}, 15_000);
