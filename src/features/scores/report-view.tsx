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

import { LanguageMenu } from "#/components/language-menu";
import { RequestError } from "#/components/request-error";
import { ThemeMenu } from "#/components/theme-menu";
import { Button, buttonVariants } from "#/components/ui/button";
import { ApiClientError } from "#/lib/api-error";
import { isLanguage, useAppTranslation } from "#/lib/i18n";
import { defaultLanguage } from "#/shared/languages";
import { reportDisplayTitle, reportTitleLimit } from "#/shared/report-titles";
import { displaySubjects } from "#/shared/subject-translations";

import { reportQuery, reportsQuery } from "./api";
import { FilterOption, toggleOption } from "./filters";
import { ReportExport } from "./pdf/report-export";
import { ReportTree, SearchableReports } from "./report-browser";
import { ReportDirectory } from "./report-directory";
import { reportTree } from "./report-tree";
import { ScoreTable } from "./score-table";
import { subjectTranslationsQuery } from "./subject-translations-api";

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
    folder: z.string().min(1).max(reportTitleLimit).optional().catch(undefined),
});
type Search = z.infer<typeof homeSearch>;
type View = "/" | "/charts";

export function ReportView({ view, search }: { view: View; search: Search }) {
    const { t, language } = useAppTranslation();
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
            hydrated && list.data
                ? reportTree(list.data, language, selected)
                : undefined,
        [hydrated, list.data, language, selected],
    );
    const report = useQuery(reportQuery(selected));
    const missing =
        report.error instanceof ApiClientError && report.error.status === 404;
    const data = missing ? undefined : report.data;
    const needsTranslations =
        isLanguage(language) && language !== defaultLanguage;
    const translationQuery = useQuery({
        ...subjectTranslationsQuery,
        enabled: selected !== undefined && needsTranslations,
    });
    const catalog = translationQuery.data;
    const waitingForTranslations = needsTranslations && !catalog;
    const originalSubjects = data?.subjects;
    const subjects = useMemo(
        () =>
            displaySubjects(
                originalSubjects ?? [],
                catalog?.entries ?? [],
                isLanguage(language) ? language : defaultLanguage,
                [t("classroom"), t("seat"), t("studentName"), t("rowNumber")],
            ),
        [originalSubjects, catalog, language, t],
    );
    const title = data ? reportDisplayTitle(data, language) : "";
    const titleParts = title.split("/");
    const parentFolder = titleParts.slice(0, -1);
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
        ? t("wholeGrade")
        : checked.length === 1
          ? t("className", { name: checked[0] })
          : checked.length
            ? t("selectedClasses", { count: checked.length })
            : t("noClassesSelected");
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

    function handleLanguageChange(nextLanguage: string) {
        const folder = search.folder;
        if (
            showDirectory &&
            folder &&
            !list.data?.some((item) =>
                reportDisplayTitle(item, nextLanguage).startsWith(`${folder}/`),
            )
        ) {
            void navigate({ to: "/", search: {}, replace: true });
        }
    }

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
                        <LanguageMenu onLanguageChange={handleLanguageChange} />
                        <ThemeMenu />
                        <Link
                            to="/login"
                            className={buttonVariants({
                                variant: "outline",
                                className: "min-h-11",
                            })}
                        >
                            <Upload className="hidden sm:block" aria-hidden />
                            {t("administration")}
                        </Link>
                        <Dialog.Root>
                            <Dialog.Trigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon-lg"
                                    className="size-11"
                                    aria-label={t("chooseReport")}
                                    title={t("chooseReport")}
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
                                            {list.data
                                                ? t("reportCount", {
                                                      count: list.data.length,
                                                  })
                                                : t("reports")}
                                        </Dialog.Title>
                                        <Dialog.Close asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon-lg"
                                                className="size-11"
                                                aria-label={t(
                                                    "closeReportList",
                                                )}
                                            >
                                                <X
                                                    className="size-5"
                                                    aria-hidden
                                                />
                                            </Button>
                                        </Dialog.Close>
                                    </div>
                                    <nav
                                        aria-label={t("reportList")}
                                        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3"
                                    >
                                        {list.isPending && (
                                            <p
                                                className="p-2 text-sm text-muted-foreground"
                                                aria-live="polite"
                                            >
                                                {t("loadingReports")}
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
                                                {t("noReports")}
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
                            <h1 className="text-2xl font-semibold">
                                {t("scoreViewer")}
                            </h1>
                            <p
                                className="text-sm text-muted-foreground"
                                aria-live="polite"
                            >
                                {list.isPending
                                    ? t("loadingReports")
                                    : list.isError
                                      ? t("reportListUnavailable")
                                      : t("uploadFirstReport")}
                            </p>
                        </div>
                    )}
                    {selected !== undefined && report.isPending && (
                        <p
                            className="p-6 text-sm text-muted-foreground"
                            aria-live="polite"
                        >
                            {t("loadingScores")}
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
                            {parentFolder.length === 0 && (
                                <Link
                                    to="/"
                                    search={{}}
                                    className={buttonVariants({
                                        variant: "ghost",
                                        className: "min-h-11",
                                    })}
                                >
                                    <ArrowLeft aria-hidden />
                                    {t("allReports")}
                                </Link>
                            )}
                            <div className="space-y-2 rounded-xl bg-primary/5 p-4 sm:p-6">
                                <p className="break-words text-sm text-muted-foreground">
                                    {parentFolder.join(" / ") || t("reports")}
                                </p>
                                <h1 className="break-all text-2xl font-semibold tracking-tight sm:text-3xl">
                                    {titleParts.at(-1)}
                                </h1>
                                <p className="text-sm text-muted-foreground">
                                    {t("classroomCount", {
                                        count: classes.length,
                                    })}
                                    {" · "}
                                    {t("studentCount", { count: rows.length })}
                                </p>
                            </div>
                            <nav
                                aria-label={t("reportPages")}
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
                                    {t("scoreTable")}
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
                                    {t("charts")}
                                </Link>
                                <ReportExport
                                    key={reportSchemaKey}
                                    title={title}
                                    subjects={subjects}
                                    rows={rows}
                                    classes={classes}
                                    disabled={waitingForTranslations}
                                />
                            </nav>
                            {waitingForTranslations &&
                                (translationQuery.isError ? (
                                    <RequestError
                                        error={translationQuery.error}
                                        busy={translationQuery.isFetching}
                                        onRetry={() =>
                                            void translationQuery.refetch()
                                        }
                                    />
                                ) : (
                                    <output className="block text-sm text-muted-foreground">
                                        {t("loadingSubjectTranslations")}
                                    </output>
                                ))}
                            <fieldset className="space-y-2">
                                <legend className="text-sm font-semibold">
                                    {t("filterClasses")}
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
                                        {t("wholeGrade")}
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
                                {t("currentScope", {
                                    scope,
                                    students: t("studentCount", {
                                        count: filtered.length,
                                    }),
                                })}
                            </p>
                            {view === "/" ? (
                                <ScoreTable
                                    key={reportSchemaKey}
                                    subjects={subjects}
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
                                            {t("loadingCharts")}
                                        </p>
                                    }
                                >
                                    <Charts
                                        key={reportSchemaKey}
                                        subjects={subjects}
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
