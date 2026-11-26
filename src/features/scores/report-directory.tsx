import type { UseQueryResult } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, FileSpreadsheet, Folder } from "lucide-react";
import { Fragment, useEffect, useRef } from "react";

import { RequestError } from "#/components/request-error";

import type { ReportItem } from "./api";
import { type ReportBranch, sortedReportBranches } from "./report-tree";

const entryClass =
    "flex min-h-14 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium hover:bg-muted";

export function ReportDirectory({
    folder,
    tree,
    list,
}: {
    folder?: string;
    tree?: ReportBranch;
    list: UseQueryResult<ReportItem[]>;
}) {
    const heading = useRef<HTMLHeadingElement>(null);
    const previousFolder = useRef(folder);
    useEffect(() => {
        if (previousFolder.current !== folder) {
            previousFolder.current = folder;
            heading.current?.focus();
        }
    }, [folder]);

    const parts = folder?.split("/") ?? [];
    const current = parts.reduce(
        (node, part) => node?.children.get(part),
        tree,
    );
    const entries = current ? sortedReportBranches(current) : [];
    const isFolder = !!current?.children.size;

    return (
        <section
            aria-labelledby="report-directory-heading"
            className="space-y-4"
        >
            {folder && (
                <nav aria-label="資料夾路徑">
                    <ol className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                        <li>
                            <Link
                                to="/"
                                search={{}}
                                className="inline-flex min-h-11 items-center underline underline-offset-4"
                            >
                                所有成績單
                            </Link>
                        </li>
                        {parts.map((part, index) => {
                            const path = parts.slice(0, index + 1).join("/");
                            return (
                                <li
                                    key={path}
                                    className="flex min-w-0 items-center gap-2"
                                >
                                    <ChevronRight
                                        className="size-4 shrink-0"
                                        aria-hidden
                                    />
                                    {path === folder ? (
                                        <span
                                            className="break-all"
                                            aria-current="page"
                                        >
                                            {part}
                                        </span>
                                    ) : (
                                        <Link
                                            to="/"
                                            search={{ folder: path }}
                                            className="inline-flex min-h-11 items-center break-all underline underline-offset-4"
                                        >
                                            {part}
                                        </Link>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                </nav>
            )}
            <h1
                id="report-directory-heading"
                ref={heading}
                tabIndex={-1}
                className="break-all text-2xl font-semibold tracking-tight sm:text-3xl"
            >
                {parts.at(-1) ?? "所有成績單"}
            </h1>
            {list.isPending && (
                <p aria-live="polite" className="text-sm text-muted-foreground">
                    正在載入成績單…
                </p>
            )}
            {list.isError && (
                <RequestError
                    error={list.error}
                    busy={list.isFetching}
                    onRetry={() => void list.refetch()}
                />
            )}
            {tree && (folder ? !isFolder : entries.length === 0) && (
                <p className="text-sm text-muted-foreground">
                    {folder
                        ? "找不到這個資料夾，請返回所有成績單。"
                        : "尚未上傳成績單"}
                </p>
            )}
            {entries.length > 0 && (
                <ul className="divide-y rounded-lg border p-1">
                    {entries.map(([label, branch]) => (
                        <Fragment key={label}>
                            {branch.children.size > 0 && (
                                <li>
                                    <Link
                                        to="/"
                                        search={{
                                            folder: [...parts, label].join("/"),
                                        }}
                                        className={entryClass}
                                    >
                                        <Folder
                                            className="size-5 shrink-0 text-primary"
                                            aria-hidden
                                        />
                                        <span className="min-w-0 flex-1 break-all">
                                            <span className="sr-only">
                                                資料夾：
                                            </span>
                                            {label}
                                        </span>
                                        <ChevronRight
                                            className="size-4 shrink-0 text-muted-foreground"
                                            aria-hidden
                                        />
                                    </Link>
                                </li>
                            )}
                            {branch.report && (
                                <li>
                                    <Link
                                        to="/"
                                        search={{ report: branch.report.id }}
                                        className={entryClass}
                                    >
                                        <FileSpreadsheet
                                            className="size-5 shrink-0 text-muted-foreground"
                                            aria-hidden
                                        />
                                        <span className="min-w-0 break-all">
                                            {label}
                                        </span>
                                    </Link>
                                </li>
                            )}
                        </Fragment>
                    ))}
                </ul>
            )}
        </section>
    );
}
