import { expect, it } from "vitest";

import {
    reportTree,
    searchReportTree,
    sortedReportBranches,
} from "./report-tree";

it("sorts translated report names naturally and keeps duplicate translations distinguishable", () => {
    const tree = reportTree(
        [
            {
                id: 1,
                title: "學年/甲",
                titleTranslations: { en: "Year/Quiz/Report 10" },
            },
            {
                id: 2,
                title: "學年/乙",
                titleTranslations: { en: "Year / Quiz / Report 2" },
            },
            {
                id: 3,
                title: "測驗/乙",
                titleTranslations: { en: "Year/Quiz/Report 2" },
            },
            { id: 4, title: "學年/無翻譯", titleTranslations: {} },
        ],
        "en",
    );
    const folder = tree.children.get("Year")?.children.get("Quiz");
    expect(
        folder && sortedReportBranches(folder).map(([name]) => name),
    ).toEqual(["Report 2", "Report 10"]);
    expect(tree.children.get("學年")?.children.has("甲")).toBe(false);
    expect(searchReportTree(tree, "無翻譯")).toEqual([
        { id: 4, name: "無翻譯", path: ["學年"] },
    ]);
    const results = searchReportTree(tree, "quiz / report 2");
    expect(results).toHaveLength(2);
    expect(results).toEqual(
        expect.arrayContaining([
            { id: 2, name: "Report 2 (學年/乙)", path: ["Year", "Quiz"] },
            { id: 3, name: "Report 2 (測驗/乙)", path: ["Year", "Quiz"] },
        ]),
    );
});
