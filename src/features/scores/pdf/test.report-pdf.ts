import { fileURLToPath } from "node:url";

import type { ElementInfo } from "@formepdf/core";
import { renderDocumentWithLayout } from "@formepdf/core";
import { createElement } from "react";
import { expect, it } from "vitest";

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
    expect(first.elements.map(textOf).join("")).toContain("箱型圖");
    const seats: number[] = [];
    const names: string[] = [];
    for (const page of layout.pages) {
        const table = page.elements.find(
            ({ nodeType }) => nodeType === "Table",
        );
        expect(table).toBeDefined();
        const [header, ...body] = (table?.children ?? []).filter(
            ({ nodeType }) => nodeType === "TableRow",
        );
        expect(header).toBeDefined();
        expect(header.children.map(textOf)).toEqual(
            report.columns.map(({ label }) => label),
        );
        expect(header.width).toBeCloseTo(page.contentWidth, 0);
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
    expect(seats).toEqual(report.rows.map(({ id }) => id));
    expect(names).toEqual(report.rows.map(({ values }) => values[2]));
}, 15_000);
