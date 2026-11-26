import { useQuery } from "@tanstack/react-query";
import { Link, useHydrated, useNavigate } from "@tanstack/react-router";
import {
    ArrowLeft,
    BookOpen,
    ChartNoAxesCombined,
    ChevronRight,
    FileSpreadsheet,
    Folder,
    LayoutList,
    Menu,
    Upload,
    X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { lazy, Suspense, useMemo } from "react";
import { z } from "zod";

import { RequestError } from "#/components/request-error";
import { Button, buttonVariants } from "#/components/ui/button";
import { ApiClientError } from "#/lib/api-error";

import { reportQuery, reportsQuery } from "./api";
import { FilterOption, toggleOption } from "./filters";
import { ReportExport } from "./pdf/report-export";
import { ReportDirectory } from "./report-directory";
import {
    type ReportBranch,
    reportTree,
    sortedReportBranches,
} from "./report-tree";
import { ScoreTable } from "./score-table";

const Charts = lazy(() =>
    import("./score-charts").then(({ ScoreCharts }) => ({
        default: ScoreCharts,
    })),
);
export const reportSearch = z.object({
    report: z.number().int().positive().optional().catch(undefined),
    classes: z.array(z.string()).max(5000).optional().catch(undefined),
});
export const homeSearch = reportSearch.extend({
    folder: z.string().min(1).max(250).optional().catch(undefined),
});
type Search = z.infer<typeof homeSearch>;
type View = "/" | "/charts";

function ReportTree({
    node,
    view,
    selected,
}: {
    node: ReportBranch;
    view: View;
    selected: number | undefined;
}) {
    return (
        <ul className="space-y-1">
            {sortedReportBranches(node).map(([label, child]) => {
                const active =
                    child.report?.id === selected && child.report !== undefined;
                const link = child.report && (
                    <Dialog.Close asChild>
                        <Link
                            to={view}
                            search={{ report: child.report.id }}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-h-11 min-w-0 items-center gap-2 rounded-md border-l-2 px-2 text-sm hover:bg-muted ${active ? "border-primary bg-primary/10 font-semibold text-primary" : "border-transparent"}`}
                        >
                            <FileSpreadsheet
                                className="size-4 shrink-0"
                                aria-hidden
                            />
                            <span className="break-all">{label}</span>
                        </Link>
                    </Dialog.Close>
                );
                return (
                    <li key={label}>
                        {child.children.size ? (
                            <details
                                open={child.active || undefined}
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
                                        node={child}
                                        view={view}
                                        selected={selected}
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

export function ReportView({ view, search }: { view: View; search: Search }) {
    const navigate = useNavigate({ from: view });
    // Prerendered HTML is shared by all search strings. Apply selection only after hydration.
    const hydrated = useHydrated();
    const list = useQuery({ ...reportsQuery, enabled: hydrated });
    const showDirectory = view === "/" && (!hydrated || !search.report);
    const selected = hydrated
        ? (search.report ??
          (view === "/charts" ? list.data?.[0]?.id : undefined))
        : undefined;
    const tree = useMemo(
        () =>
            hydrated && list.data ? reportTree(list.data, selected) : undefined,
        [hydrated, list.data, selected],
    );
    const report = useQuery(reportQuery(selected));
    const missing =
        report.error instanceof ApiClientError && report.error.status === 404;
    const data = missing ? undefined : report.data;
    const parentFolder = data?.title.split("/").slice(0, -1);
    const reportSchemaKey = data && JSON.stringify([data.id, data.subjects]);
    const rows = data?.rows ?? [];
    const classes = [...new Set(rows.map((row) => row.classroom))].sort(
        (a, b) => a.localeCompare(b, "zh-TW", { numeric: true }),
    );
    const checked = search.classes
        ? classes.filter((name) => search.classes?.includes(name))
        : classes;
    const all = checked.length === classes.length;
    const filtered = all
        ? rows
        : rows.filter((row) => checked.includes(row.classroom));
    const scope = all
        ? "全年級"
        : checked.length === 1
          ? `${checked[0]} 班`
          : checked.length
            ? `所選 ${checked.length} 班`
            : "未選班級";
    const setClasses = (value: string[]) => {
        void navigate({
            to: view,
            search: {
                report: selected,
                classes: value.length === classes.length ? undefined : value,
            },
            replace: true,
            resetScroll: false,
        });
    };
    const pageLink = { report: selected, classes: search.classes };

    return (
        <div className="min-h-screen bg-linear-to-b from-primary/8 to-muted/30">
            <header className="border-b bg-background">
                <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
                    <Link
                        to="/"
                        search={{}}
                        className="flex min-h-11 items-center gap-2.5 rounded-md text-lg font-bold tracking-tight"
                    >
                        <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
                            <BookOpen className="size-5" aria-hidden />
                        </span>
                        Score Viewer
                    </Link>
                    <div className="ml-auto flex items-center gap-2">
                        <Link
                            to="/login"
                            className={buttonVariants({
                                variant: "outline",
                                className: "min-h-11",
                            })}
                        >
                            <Upload aria-hidden />
                            成績單後台
                        </Link>
                        <Dialog.Root>
                            <Dialog.Trigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon-lg"
                                    className="size-11"
                                    aria-label="選擇成績單"
                                    title="選擇成績單"
                                >
                                    <Menu className="size-5" aria-hidden />
                                </Button>
                            </Dialog.Trigger>
                            <Dialog.Portal>
                                <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 duration-200 data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=open]:animate-in" />
                                <Dialog.Content
                                    aria-describedby={undefined}
                                    className="fixed inset-y-0 right-0 z-50 flex w-[calc(100%-3rem)] max-w-xs flex-col border-l bg-background shadow-lg duration-200 data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=open]:animate-in"
                                >
                                    <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3">
                                        <Dialog.Title className="font-semibold">
                                            成績單
                                            {list.data
                                                ? ` · ${list.data.length} 份`
                                                : ""}
                                        </Dialog.Title>
                                        <Dialog.Close asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon-lg"
                                                className="size-11"
                                                aria-label="關閉成績單清單"
                                            >
                                                <X
                                                    className="size-5"
                                                    aria-hidden
                                                />
                                            </Button>
                                        </Dialog.Close>
                                    </div>
                                    <nav
                                        aria-label="成績單清單"
                                        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3"
                                    >
                                        {list.isPending && (
                                            <p
                                                className="p-2 text-sm text-muted-foreground"
                                                aria-live="polite"
                                            >
                                                載入成績單清單…
                                            </p>
                                        )}
                                        {list.isError && (
                                            <RequestError
                                                error={list.error}
                                                busy={list.isFetching}
                                                onRetry={() =>
                                                    void list.refetch()
                                                }
                                            />
                                        )}
                                        {list.data?.length === 0 && (
                                            <p className="p-2 text-sm text-muted-foreground">
                                                尚未上傳成績單
                                            </p>
                                        )}
                                        {tree && tree.children.size > 0 && (
                                            <ReportTree
                                                node={tree}
                                                view={view}
                                                selected={selected}
                                            />
                                        )}
                                    </nav>
                                </Dialog.Content>
                            </Dialog.Portal>
                        </Dialog.Root>
                    </div>
                </div>
            </header>
            <div className="mx-auto max-w-screen-2xl px-4 py-5 sm:px-6">
                <main className="min-w-0 rounded-xl border bg-card p-4 shadow-xs sm:p-6">
                    {showDirectory && (
                        <ReportDirectory
                            folder={hydrated ? search.folder : undefined}
                            tree={tree}
                            list={list}
                        />
                    )}
                    {!showDirectory && selected === undefined && (
                        <div className="space-y-3 py-10 text-center">
                            <FileSpreadsheet
                                className="mx-auto size-8 text-muted-foreground"
                                aria-hidden
                            />
                            <h1 className="text-2xl font-semibold">成績查閱</h1>
                            <p
                                className="text-sm text-muted-foreground"
                                aria-live="polite"
                            >
                                {list.isPending
                                    ? "正在載入成績單…"
                                    : list.isError
                                      ? "清單目前無法載入，請展開「選擇成績單」後重試。"
                                      : "尚無成績單，請管理員先上傳 CSV。"}
                            </p>
                        </div>
                    )}
                    {selected !== undefined && report.isPending && (
                        <p
                            className="p-6 text-sm text-muted-foreground"
                            aria-live="polite"
                        >
                            正在載入成績…
                        </p>
                    )}
                    {report.isError && (
                        <RequestError
                            error={report.error}
                            busy={report.isFetching}
                            onRetry={
                                missing
                                    ? undefined
                                    : () => void report.refetch()
                            }
                        />
                    )}
                    {data && (
                        <div className="space-y-6">
                            <Link
                                to="/"
                                search={{
                                    folder:
                                        parentFolder?.join("/") || undefined,
                                }}
                                className={buttonVariants({
                                    variant: "ghost",
                                    className: "min-h-11",
                                })}
                            >
                                <ArrowLeft aria-hidden />
                                {parentFolder?.length
                                    ? "返回資料夾"
                                    : "所有成績單"}
                            </Link>
                            <div className="space-y-2 rounded-xl bg-primary/5 p-4 sm:p-6">
                                <p className="break-words text-sm text-muted-foreground">
                                    {data.title
                                        .split("/")
                                        .slice(0, -1)
                                        .join(" / ") || "成績單"}
                                </p>
                                <h1 className="break-all text-2xl font-semibold tracking-tight sm:text-3xl">
                                    {data.title.split("/").at(-1)}
                                </h1>
                                <p className="text-sm text-muted-foreground">
                                    {classes.length} 個班級 · {rows.length}{" "}
                                    位學生
                                </p>
                            </div>
                            <nav
                                aria-label="成績單頁面"
                                className="flex flex-wrap gap-2 border-b pb-3"
                            >
                                <Link
                                    to="/"
                                    search={pageLink}
                                    aria-current={
                                        view === "/" ? "page" : undefined
                                    }
                                    className={buttonVariants({
                                        variant:
                                            view === "/" ? "default" : "ghost",
                                        className: "min-h-11",
                                    })}
                                >
                                    <LayoutList aria-hidden />
                                    成績表
                                </Link>
                                <Link
                                    to="/charts"
                                    search={pageLink}
                                    aria-current={
                                        view === "/charts" ? "page" : undefined
                                    }
                                    className={buttonVariants({
                                        variant:
                                            view === "/charts"
                                                ? "default"
                                                : "ghost",
                                        className: "min-h-11",
                                    })}
                                >
                                    <ChartNoAxesCombined aria-hidden />
                                    圖表
                                </Link>
                                <ReportExport
                                    key={reportSchemaKey}
                                    title={data.title}
                                    subjects={data.subjects}
                                    rows={rows}
                                    classes={classes}
                                />
                            </nav>
                            <fieldset className="space-y-2">
                                <legend className="text-sm font-semibold">
                                    篩選班級
                                </legend>
                                <div className="flex flex-wrap gap-2">
                                    <FilterOption
                                        checked={
                                            all
                                                ? true
                                                : checked.length
                                                  ? "indeterminate"
                                                  : false
                                        }
                                        onChange={(value) =>
                                            setClasses(value ? classes : [])
                                        }
                                    >
                                        全年級
                                    </FilterOption>
                                    {classes.map((name) => (
                                        <FilterOption
                                            key={name}
                                            checked={checked.includes(name)}
                                            onChange={(value) =>
                                                setClasses(
                                                    toggleOption(
                                                        checked,
                                                        name,
                                                        value,
                                                    ),
                                                )
                                            }
                                        >
                                            {name}
                                        </FilterOption>
                                    ))}
                                </div>
                            </fieldset>
                            <p className="inline-flex rounded-full bg-primary/8 px-3 py-1 text-sm font-medium text-primary">
                                目前範圍：{scope} · {filtered.length} 人
                            </p>
                            {view === "/" ? (
                                <ScoreTable
                                    key={reportSchemaKey}
                                    subjects={data.subjects}
                                    rows={filtered}
                                    allRows={rows}
                                />
                            ) : (
                                <Suspense
                                    fallback={
                                        <p
                                            className="text-sm text-muted-foreground"
                                            aria-live="polite"
                                        >
                                            正在載入圖表元件…
                                        </p>
                                    }
                                >
                                    <Charts
                                        key={reportSchemaKey}
                                        subjects={data.subjects}
                                        rows={filtered}
                                        allRows={rows}
                                        selectedClasses={checked}
                                    />
                                </Suspense>
                            )}
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
