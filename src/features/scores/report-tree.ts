import { reportDisplayTitle } from "#/shared/report-titles";

import type { ReportItem } from "./api";

export type ReportBranch = {
    children: Map<string, ReportBranch>;
    reports: (ReportItem & { displayName: string })[];
    active: boolean;
};

const byName = new Intl.Collator("zh-TW", { numeric: true });

export function reportListTitles(items: ReportItem[], language: string) {
    const titles = items.map((report) => {
        const title = reportDisplayTitle(report, language);
        return { report, title, path: title.split("/") };
    });
    const counts = new Map<string, number>();
    for (const { title } of titles) {
        counts.set(title, (counts.get(title) ?? 0) + 1);
    }
    return titles.map(({ report, path, title }) => {
        const suffix = (counts.get(title) ?? 0) > 1 ? ` (${report.title})` : "";
        return {
            report,
            path,
            name: `${path[path.length - 1]}${suffix}`,
            title: title + suffix,
        };
    });
}

export function reportTree(
    items: ReportItem[],
    language: string,
    selected?: number,
) {
    const root: ReportBranch = {
        children: new Map(),
        reports: [],
        active: false,
    };
    for (const { report, name, path } of reportListTitles(items, language)) {
        let current = root;
        for (const part of path) {
            let next = current.children.get(part);
            if (!next) {
                next = { children: new Map(), reports: [], active: false };
                current.children.set(part, next);
            }
            if (report.id === selected) next.active = true;
            current = next;
        }
        current.reports.push({
            ...report,
            displayName: name,
        });
    }
    return root;
}

export function sortedReportBranches(node: ReportBranch) {
    return [...node.children].sort(([a], [b]) => byName.compare(a, b));
}

export function searchReportTree(root: ReportBranch, query: string) {
    const results: { id: number; name: string; path: string[] }[] = [];
    const pathQuery = query.replace(/\s*\/\s*/g, "/");

    function visit(node: ReportBranch, path: string[], parentMatches: boolean) {
        for (const [name, child] of sortedReportBranches(node)) {
            const childPath = [...path, name];
            const matches =
                parentMatches ||
                childPath.join("/").toLowerCase().includes(pathQuery);
            for (const { id, displayName } of child.reports) {
                if (matches || displayName.toLowerCase().includes(query)) {
                    results.push({
                        id,
                        name: displayName,
                        path,
                    });
                }
            }
            if (child.children.size) visit(child, childPath, matches);
        }
    }

    visit(root, [], false);
    return results;
}
