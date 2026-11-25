import { fileURLToPath } from "node:url";

import type { ElementInfo } from "@formepdf/core";
import { renderDocumentWithLayout } from "@formepdf/core";
import { createElement } from "react";
import { expect, it } from "vitest";

import { buildPdfBoxPlot } from "./report-box-plot";
import { buildPdfReport } from "./report-data";
import { ReportDocument } from "./report-document";
import type { PdfRequest } from "./report-options";
import { pdfMetrics } from "./report-options";

const rows = [
    { id: 1, classroom: "10", seat: 1, name: "合成甲", scores: [80] },
    { id: 2, classroom: "2", seat: 10, name: "合成乙", scores: [null, 70] },
    { id: 3, classroom: "2", seat: 2, name: "合成丙", scores: [65, 5] },
];
const request: PdfRequest = {
    title: "合成測試成績單",
    rows,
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

it("renders vector box marks and switches to a summary when score labels collide", () => {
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
    const spread = buildPdfBoxPlot(box);
    expect(spread.inline).toBe(true);
    expect(spread.labels.map(({ value }) => value)).toEqual([
        "0",
        "20",
        "40",
        "60",
        "100",
        "80",
    ]);
    expect(spread.ticks.map(({ label }) => label)).toContain("100");
    for (const mark of ["<line", "<rect", "<circle", "<path"]) {
        expect(spread.content).toContain(mark);
    }
    expect(buildPdfBoxPlot({ ...box, average: 40.25 }).inline).toBe(false);
    expect(
        buildPdfBoxPlot({ ...box, max: 6 }).ticks.map(({ label }) => label),
    ).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
});

function textOf(element: ElementInfo): string {
    return element.textContent ?? element.children.map(textOf).join("");
}

it("renders A4 with a chart on page one and intact rows under a repeated table header", async () => {
    const report = buildPdfReport({
        ...request,
        metricIndexes: pdfMetrics.map(({ index }) => index),
        rows: Array.from({ length: 100 }, (_, i) => ({
            id: i + 1,
            classroom: "測試班",
            seat: i + 1,
            name: i === 0 ? "合成測試".repeat(25) : `合成${i + 1}`,
            scores: [75, 80, 89, 90, 92, 6],
        })),
    });
    const fontUrl = fileURLToPath(
        new URL("../NotoSansTC.ttf", import.meta.url),
    );
    const { pdf, layout } = await renderDocumentWithLayout(
        createElement(ReportDocument, { report, fontUrl }),
    );
    expect(new TextDecoder().decode(pdf.subarray(0, 5))).toBe("%PDF-");
    expect(new TextDecoder().decode(pdf)).toContain("/FontFile2");
    expect(layout.pages.length).toBeGreaterThan(1);
    const first = layout.pages[0];
    expect(first.width).toBeCloseTo(595.28, 0);
    expect(first.height).toBeCloseTo(841.89, 0);
    const firstPageText = first.elements.map(textOf).join("");
    expect(firstPageText).toContain("箱型圖");
    expect(firstPageText).toContain(
        "下鬚 75　Q1 75　中位數 75　Q3 75　上鬚 75　平均 75",
    );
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
