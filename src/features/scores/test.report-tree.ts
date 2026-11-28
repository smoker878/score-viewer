import { expect, it } from "vitest";

import {
    reportTree,
    searchReportTree,
    sortedReportBranches,
} from "./report-tree";

it("sorts translated report names naturally and keeps duplicate translations distinguishable", () => {
    const tree = reportTree(
        [
            { id: 1, title: "學年/甲", titleTranslations: { en: "Report 10" } },
            { id: 2, title: "學年/乙", titleTranslations: { en: "Report 2" } },
            { id: 3, title: "學年/丙", titleTranslations: { en: "Report 2" } },
        ],
        "en",
    );
    const folder = tree.children.get("學年");
    expect(
        folder &&
            sortedReportBranches(folder)
                .map(([, node]) => node.report?.id)
                .at(-1),
    ).toBe(1);
    const results = searchReportTree(tree, "report 2");
    expect(results).toHaveLength(2);
    expect(results).toEqual(
        expect.arrayContaining([
            { id: 2, name: "Report 2 (乙)", path: ["學年"] },
            { id: 3, name: "Report 2 (丙)", path: ["學年"] },
        ]),
    );
});
