import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { ScorePagination } from "./score-pagination";

function renderPagination(pageIndex: number, pageCount: number) {
    return renderToStaticMarkup(
        createElement(ScorePagination, {
            label: "成績表分頁",
            pageIndex,
            pageCount,
            onPageChange: () => {},
        }),
    );
}

it("hides pagination when there is no page to navigate to", () => {
    expect(renderPagination(0, 0)).toBe("");
    expect(renderPagination(0, 1)).toBe("");
});

it("only shows arrows that can navigate and marks the current page", () => {
    const first = renderPagination(0, 3);
    expect(first).not.toContain('aria-label="上一頁"');
    expect(first).toContain('aria-label="下一頁"');
    expect(first).toMatch(/data-variant="default"[^>]*aria-current="page"/);
    expect(first).toMatch(/aria-current="page"[^>]*aria-label="第 1 頁"/);

    const middle = renderPagination(1, 3);
    expect(middle).toContain('aria-label="上一頁"');
    expect(middle).toContain('aria-label="下一頁"');

    const last = renderPagination(2, 3);
    expect(last).toContain('aria-label="上一頁"');
    expect(last).not.toContain('aria-label="下一頁"');
    expect(last).toMatch(/aria-current="page"[^>]*aria-label="第 3 頁"/);
});

it("shows at most ten page numbers and shifts the range beyond page ten", () => {
    const visiblePages = (markup: string) =>
        Array.from(markup.matchAll(/aria-label="第 (\d+) 頁"/g), (match) =>
            Number(match[1]),
        );

    expect(visiblePages(renderPagination(0, 25))).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(visiblePages(renderPagination(10, 25))).toEqual([
        6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ]);
    expect(visiblePages(renderPagination(24, 25))).toEqual([
        16, 17, 18, 19, 20, 21, 22, 23, 24, 25,
    ]);
});
