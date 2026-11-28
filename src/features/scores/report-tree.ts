import { defaultLanguage } from "#/shared/languages";
import { reportDisplayName, reportDisplayTitle } from "#/shared/report-titles";

import type { ReportItem } from "./api";

export type ReportBranch = {
    children: Map<string, ReportBranch>;
    report?: ReportItem & { displayName: string };
    active: boolean;
};

const byName = new Intl.Collator("zh-TW", { numeric: true });

export function reportListTitles(items: ReportItem[], language: string) {
    const titles = items.map((report) => ({
        report,
        name: reportDisplayName(report, language),
        title: reportDisplayTitle(report, language),
    }));
    const counts = new Map<string, number>();
    for (const { title } of titles) {
        counts.set(title, (counts.get(title) ?? 0) + 1);
    }
    return titles.map(({ report, name, title }) => {
        const suffix =
            (counts.get(title) ?? 0) > 1
                ? ` (${reportDisplayName(report, defaultLanguage)})`
                : "";
        return { report, name: name + suffix, title: title + suffix };
    });
}

export function reportTree(
    items: ReportItem[],
    language: string,
    selected?: number,
) {
    const root: ReportBranch = { children: new Map(), active: false };
    for (const { report, name } of reportListTitles(items, language)) {
        let current = root;
        for (const part of report.title.split("/")) {
            let next = current.children.get(part);
            if (!next) {
                next = { children: new Map(), active: false };
                current.children.set(part, next);
            }
            if (report.id === selected) next.active = true;
            current = next;
        }
        current.report = {
            ...report,
            displayName: name,
        };
    }
    return root;
}

export function sortedReportBranches(node: ReportBranch) {
    return [...node.children].sort(([a, left], [b, right]) =>
        byName.compare(
            left.children.size ? a : (left.report?.displayName ?? a),
            right.children.size ? b : (right.report?.displayName ?? b),
        ),
    );
}

export function searchReportTree(root: ReportBranch, query: string) {
    const results: { id: number; name: string; path: string[] }[] = [];

    function visit(node: ReportBranch, path: string[], parentMatches: boolean) {
        for (const [name, child] of sortedReportBranches(node)) {
            const matches = parentMatches || name.toLowerCase().includes(query);
            if (child.report) {
                const { displayName } = child.report;
                if (matches || displayName.toLowerCase().includes(query)) {
                    results.push({
                        id: child.report.id,
                        name: displayName,
                        path,
                    });
                }
            }
            if (child.children.size) visit(child, [...path, name], matches);
        }
    }

    visit(root, [], false);
    return results;
}
