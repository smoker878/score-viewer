import { Link } from "@tanstack/react-router";
import { ChevronRight, FileSpreadsheet, Folder, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { type ReactNode, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { useAppTranslation } from "#/lib/i18n";

import {
    type ReportBranch,
    searchReportTree,
    sortedReportBranches,
} from "./report-tree";

type ReportDestination = {
    view: "/" | "/charts";
    selected?: number;
    inDialog?: boolean;
};

function ReportLink({
    view,
    selected,
    inDialog,
    id,
    children,
}: ReportDestination & { id: number; children: ReactNode }) {
    const active = id === selected;
    const link = (
        <Link
            to={view}
            search={{ report: id }}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 min-w-0 items-center gap-2 rounded-md border-l-2 px-2 text-sm hover:bg-muted ${active ? "border-primary bg-primary/10 font-semibold text-primary" : "border-transparent"}`}
        >
            <FileSpreadsheet className="size-4 shrink-0" aria-hidden />
            {children}
        </Link>
    );
    return inDialog ? <Dialog.Close asChild>{link}</Dialog.Close> : link;
}

export function ReportTree({
    node,
    openPath,
    ...destination
}: ReportDestination & { node: ReportBranch; openPath?: string[] }) {
    return (
        <ul className="space-y-1">
            {sortedReportBranches(node).map(([label, child]) => {
                const onPath = label === openPath?.[0];
                const link = child.report && (
                    <ReportLink {...destination} id={child.report.id}>
                        <span className="break-all">
                            {child.report.displayName}
                        </span>
                    </ReportLink>
                );
                return (
                    <li key={label}>
                        {child.children.size ? (
                            <details
                                open={child.active || onPath || undefined}
                                className="group/folder"
                            >
                                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-muted">
                                    <ChevronRight
                                        className="size-3.5 shrink-0 group-open/folder:rotate-90"
                                        aria-hidden
                                    />
                                    <Folder
                                        className="size-4 shrink-0 text-muted-foreground"
                                        aria-hidden
                                    />
                                    <span className="break-all">{label}</span>
                                </summary>
                                <div className="ml-2 space-y-1 border-l pl-2">
                                    {link}
                                    <ReportTree
                                        {...destination}
                                        node={child}
                                        openPath={
                                            onPath
                                                ? openPath?.slice(1)
                                                : undefined
                                        }
                                    />
                                </div>
                            </details>
                        ) : (
                            link
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

export function SearchableReports({
    tree,
    searchClassName,
    children,
    ...destination
}: ReportDestination & {
    tree?: ReportBranch;
    searchClassName?: string;
    children: ReactNode;
}) {
    const { t } = useAppTranslation();
    const [value, setValue] = useState("");
    const input = useRef<HTMLInputElement>(null);
    const query = value.trim().toLowerCase();
    const results = query && tree ? searchReportTree(tree, query) : undefined;

    return (
        <>
            <div className={searchClassName}>
                <div className="flex items-center gap-1">
                    <Input
                        ref={input}
                        type="search"
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        placeholder={t("searchReports")}
                        aria-label={t("searchReports")}
                        className="min-h-11 [&::-webkit-search-cancel-button]:hidden"
                    />
                    {value && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-lg"
                            className="size-11 shrink-0"
                            aria-label={t("clearSearch")}
                            onClick={() => {
                                setValue("");
                                input.current?.focus();
                            }}
                        >
                            <X aria-hidden />
                        </Button>
                    )}
                </div>
            </div>
            {/* Keep the browser mounted so clearing search restores open folders and scroll. */}
            <div hidden={results !== undefined}>{children}</div>
            <output
                className={
                    results
                        ? "block px-2 py-2 text-sm text-muted-foreground"
                        : undefined
                }
            >
                {results &&
                    (results.length
                        ? t("matchingReports", { count: results.length })
                        : t("noMatchingReports"))}
            </output>
            {!!results?.length && (
                <ul className="space-y-1">
                    {results.map(({ id, name, path }) => (
                        <li key={id}>
                            <ReportLink {...destination} id={id}>
                                <span className="min-w-0 space-y-0.5 py-2">
                                    <span className="block break-all font-medium">
                                        {name}
                                    </span>
                                    <span className="block break-all text-xs text-muted-foreground">
                                        {path.join(" / ") || t("rootFolder")}
                                    </span>
                                </span>
                            </ReportLink>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}
