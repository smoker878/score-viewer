import type { ReportItem } from "./api";

export type ReportBranch = {
    children: Map<string, ReportBranch>;
    report?: ReportItem;
    active: boolean;
};

const byName = new Intl.Collator("zh-TW", { numeric: true });

export function reportTree(items: ReportItem[], selected?: number) {
    const root: ReportBranch = { children: new Map(), active: false };
    for (const report of items) {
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
        current.report = report;
    }
    return root;
}

export function sortedReportBranches(node: ReportBranch) {
    return [...node.children].sort(([a], [b]) => byName.compare(a, b));
}

export function searchReportTree(root: ReportBranch, query: string) {
    const results: { id: number; name: string; path: string[] }[] = [];

    function visit(node: ReportBranch, path: string[], parentMatches: boolean) {
        for (const [name, child] of sortedReportBranches(node)) {
            const matches = parentMatches || name.toLowerCase().includes(query);
            if (child.report && matches) {
                results.push({ id: child.report.id, name, path });
            }
            if (child.children.size) visit(child, [...path, name], matches);
        }
    }

    visit(root, [], false);
    return results;
}
