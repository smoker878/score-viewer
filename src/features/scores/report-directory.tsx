import type { UseQueryResult } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, FileSpreadsheet, Folder } from "lucide-react";
import { Fragment, useEffect, useRef } from "react";

import { RequestError } from "#/components/request-error";
import { useAppTranslation } from "#/lib/i18n";

import type { ReportItem } from "./api";
import { ReportTree, SearchableReports } from "./report-browser";
import { type ReportBranch, sortedReportBranches } from "./report-tree";

const entryClass =
    "flex min-h-11 items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-ring";

function ReportColumns({
    tree,
    parts,
}: {
    tree: ReportBranch;
    parts: string[];
}) {
    const { t } = useAppTranslation();
    const scroller = useRef<HTMLDivElement>(null);
    const columns = [{ name: t("rootFolder"), path: "", node: tree }];
    for (const part of parts) {
        const parent = columns[columns.length - 1];
        const node = parent.node.children.get(part);
        if (!node?.children.size) break;
        const path = parent.path ? `${parent.path}/${part}` : part;
        columns.push({ name: part, path, node });
    }
    const currentPath = columns[columns.length - 1].path;

    useEffect(() => {
        if (scroller.current)
            scroller.current.scrollLeft = currentPath
                ? scroller.current.scrollWidth
                : 0;
    }, [currentPath]);

    return (
        <div
            ref={scroller}
            className="hidden overflow-x-auto overscroll-x-contain rounded-lg border lg:block"
        >
            <div className="flex min-h-[60svh] min-w-max divide-x">
                {columns.map(({ name, path, node }, index) => (
                    <section
                        key={path}
                        aria-label={name}
                        className="w-60 shrink-0"
                    >
                        <h2 className="break-all border-b bg-muted/40 px-3 py-2 text-sm font-medium">
                            {name}
                        </h2>
                        <ul className="space-y-1 p-1">
                            {sortedReportBranches(node).map(
                                ([label, branch]) => {
                                    const folder = path
                                        ? `${path}/${label}`
                                        : label;
                                    const onPath =
                                        columns[index + 1]?.path === folder;
                                    return (
                                        <Fragment key={label}>
                                            {branch.children.size > 0 && (
                                                <li>
                                                    <Link
                                                        to="/"
                                                        search={{ folder }}
                                                        resetScroll={false}
                                                        activeOptions={{
                                                            exact: true,
                                                        }}
                                                        aria-current={
                                                            onPath
                                                                ? "location"
                                                                : undefined
                                                        }
                                                        className={`${entryClass} ${onPath ? "bg-primary/10 font-semibold text-primary hover:bg-primary/15" : ""}`}
                                                    >
                                                        <Folder
                                                            className="size-4 shrink-0"
                                                            aria-hidden
                                                        />
                                                        <span className="min-w-0 flex-1 break-all">
                                                            <span className="sr-only">
                                                                {t(
                                                                    "folderPrefix",
                                                                )}
                                                            </span>
                                                            {label}
                                                        </span>
                                                        <ChevronRight
                                                            className="size-4 shrink-0"
                                                            aria-hidden
                                                        />
                                                    </Link>
                                                </li>
                                            )}
                                            {branch.reports.map(
                                                ({ id, displayName }) => (
                                                    <li key={id}>
                                                        <Link
                                                            to="/"
                                                            search={{
                                                                report: id,
                                                            }}
                                                            className={
                                                                entryClass
                                                            }
                                                        >
                                                            <FileSpreadsheet
                                                                className="size-4 shrink-0 text-muted-foreground"
                                                                aria-hidden
                                                            />
                                                            <span className="min-w-0 break-all">
                                                                {displayName}
                                                            </span>
                                                        </Link>
                                                    </li>
                                                ),
                                            )}
                                        </Fragment>
                                    );
                                },
                            )}
                        </ul>
                    </section>
                ))}
            </div>
        </div>
    );
}

export function ReportDirectory({
    folder,
    tree,
    list,
}: {
    folder?: string;
    tree?: ReportBranch;
    list: UseQueryResult<ReportItem[]>;
}) {
    const { t } = useAppTranslation();
    const parts = folder?.split("/") ?? [];
    const current = parts.reduce(
        (node, part) => node?.children.get(part),
        tree,
    );

    return (
        <section
            aria-labelledby="report-directory-heading"
            className="space-y-3"
        >
            <h1
                id="report-directory-heading"
                className="px-4 text-2xl font-semibold tracking-tight sm:px-6 sm:text-3xl lg:px-0"
            >
                {t("allReports")}
            </h1>
            <SearchableReports
                tree={tree}
                view="/"
                searchClassName="px-4 sm:px-6 lg:px-0"
            >
                {list.isPending && (
                    <p
                        aria-live="polite"
                        className="px-4 text-sm text-muted-foreground lg:px-0"
                    >
                        {t("loadingReports")}
                    </p>
                )}
                {list.isError && (
                    <div className="px-4 lg:px-0">
                        <RequestError
                            error={list.error}
                            busy={list.isFetching}
                            onRetry={() => void list.refetch()}
                        />
                    </div>
                )}
                {tree && folder && !current?.children.size && (
                    <p className="px-4 py-2 text-sm text-muted-foreground lg:px-0">
                        {t("folderNotFound")}{" "}
                        <Link
                            to="/"
                            search={{}}
                            className="underline underline-offset-4"
                        >
                            {t("backToRoot")}
                        </Link>
                    </p>
                )}
                {tree && !tree.children.size && (
                    <p className="px-4 text-sm text-muted-foreground lg:px-0">
                        {t("noReports")}
                    </p>
                )}
                {!!tree?.children.size && (
                    <>
                        <ReportColumns tree={tree} parts={parts} />
                        <div className="min-h-[50svh] border-y px-2 py-1 lg:hidden">
                            <ReportTree
                                key={folder}
                                node={tree}
                                view="/"
                                openPath={parts}
                            />
                        </div>
                    </>
                )}
            </SearchableReports>
        </section>
    );
}
