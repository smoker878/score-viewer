import { useQuery } from "@tanstack/react-query";
import { Link, useHydrated, useNavigate } from "@tanstack/react-router";
import {
    ArrowLeft,
    BookOpen,
    ChartNoAxesCombined,
    FileSpreadsheet,
    LayoutList,
    Menu,
    Upload,
    X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { lazy, Suspense, useMemo } from "react";
import { z } from "zod";

import { RequestError } from "#/components/request-error";
import { ThemeMenu } from "#/components/theme-menu";
import { Button, buttonVariants } from "#/components/ui/button";
import { ApiClientError } from "#/lib/api-error";

import { reportQuery, reportsQuery } from "./api";
import { FilterOption, toggleOption } from "./filters";
import { ReportExport } from "./pdf/report-export";
import { ReportTree, SearchableReports } from "./report-browser";
import { ReportDirectory } from "./report-directory";
import { reportTree } from "./report-tree";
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
                <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-x-1 gap-y-2 px-4 py-3 sm:gap-x-2 sm:px-6">
                    <Link
                        to="/"
                        search={{}}
                        className="flex min-h-11 items-center gap-2.5 rounded-md text-base font-bold tracking-tight sm:text-lg"
                    >
                        <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
                            <BookOpen className="size-5" aria-hidden />
                        </span>
                        Score Viewer
                    </Link>
                    <div className="ml-auto flex items-center gap-1 sm:gap-2">
                        <ThemeMenu />
                        <Link
                            to="/login"
                            className={buttonVariants({
                                variant: "outline",
                                className: "min-h-11",
                            })}
                        >
                            <Upload className="hidden sm:block" aria-hidden />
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
                                    className="fixed inset-y-0 right-0 z-50 flex w-[calc(100%-3rem)] max-w-xs flex-col border-l bg-popover text-popover-foreground shadow-lg duration-200 data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=open]:animate-in"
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
                                        <SearchableReports
                                            tree={tree}
                                            view={view}
                                            selected={selected}
                                            inDialog
                                            searchClassName="mb-3"
                                        >
                                            {!!tree?.children.size && (
                                                <ReportTree
                                                    node={tree}
                                                    view={view}
                                                    selected={selected}
                                                    inDialog
                                                />
                                            )}
                                        </SearchableReports>
                                    </nav>
                                </Dialog.Content>
                            </Dialog.Portal>
                        </Dialog.Root>
                    </div>
                </div>
            </header>
            <div
                className={`mx-auto max-w-screen-2xl py-5 ${showDirectory ? "lg:px-6" : "px-4 sm:px-6"}`}
            >
                <main
                    className={`min-w-0 bg-card shadow-xs ${showDirectory ? "border-y py-4 lg:rounded-xl lg:border lg:p-6" : "rounded-xl border p-4 sm:p-6"}`}
                >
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
                            {parentFolder?.length === 0 && (
                                <Link
                                    to="/"
                                    search={{}}
                                    className={buttonVariants({
                                        variant: "ghost",
                                        className: "min-h-11",
                                    })}
                                >
                                    <ArrowLeft aria-hidden />
                                    所有成績單
                                </Link>
                            )}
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
