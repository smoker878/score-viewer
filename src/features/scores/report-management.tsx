import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { AlertDialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";

import { RequestError, useRetryDelay } from "#/components/request-error";
import { Button, buttonVariants } from "#/components/ui/button";
import { useAuth } from "#/features/auth";
import { ApiClientError } from "#/lib/api-error";
import { useAppTranslation } from "#/lib/i18n";

import type { ReportItem } from "./api";
import { deleteReport, reportQuery, reportsKey, reportsQuery } from "./api";
import { reportListTitles } from "./report-tree";

export function ReportManagement() {
    const { t, language } = useAppTranslation();
    const list = useQuery(reportsQuery);
    const titles = reportListTitles(list.data ?? [], language);
    const client = useQueryClient();
    const heading = useRef<HTMLHeadingElement>(null);
    const updated = useLocation({
        select: (location) => location.state.reportUpdated,
    });
    const [deletedTitle, setDeletedTitle] = useState<string>();
    const notice = deletedTitle
        ? t("deletedReport", { title: deletedTitle })
        : "";

    useEffect(() => {
        if (updated) heading.current?.focus();
    }, [updated]);

    async function removeDeletedReport(report: ReportItem) {
        const listFilter = { queryKey: reportsKey, exact: true };
        const detailFilter = {
            queryKey: reportQuery(report.id).queryKey,
            exact: true,
        };
        await client.cancelQueries(listFilter);
        client.setQueryData<ReportItem[]>(reportsKey, (items) =>
            items?.filter((item) => item.id !== report.id),
        );
        client.removeQueries(detailFilter);
        void client.invalidateQueries(listFilter);
    }

    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                    ref={heading}
                    tabIndex={-1}
                    className="text-xl font-semibold"
                >
                    {t("uploadedReports")}
                </h2>
                <div className="flex flex-wrap gap-2">
                    <Link
                        to="/login/subject-translations"
                        className={buttonVariants({
                            variant: "outline",
                            className: "min-h-11",
                        })}
                    >
                        {t("subjectTranslations")}
                    </Link>
                    <Link
                        to="/login/new"
                        className={buttonVariants({ className: "min-h-11" })}
                    >
                        <Plus aria-hidden />
                        {t("newReport")}
                    </Link>
                </div>
            </div>
            <output
                className={
                    notice || updated
                        ? "block break-all text-sm font-medium text-primary"
                        : "sr-only"
                }
            >
                {notice || (updated ? t("reportUpdated") : "")}
            </output>
            {list.isPending && (
                <output className="block text-sm text-muted-foreground">
                    {t("loadingReports")}
                </output>
            )}
            {list.isError && (
                <RequestError
                    error={list.error}
                    busy={list.isFetching}
                    onRetry={() => void list.refetch()}
                />
            )}
            {list.isSuccess && list.data.length === 0 && (
                <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                    {t("noManageableReports")}
                </p>
            )}
            {!!list.data?.length && (
                <ul className="divide-y rounded-lg border">
                    {titles.map(({ report, title }) => (
                        <li
                            key={report.id}
                            className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                        >
                            <Link
                                to="/"
                                search={{ report: report.id }}
                                className="min-w-0 break-all rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline"
                            >
                                {title}
                            </Link>
                            <div className="flex shrink-0 gap-2">
                                <Link
                                    to="/login/$reportId/edit"
                                    params={{ reportId: String(report.id) }}
                                    className={buttonVariants({
                                        variant: "outline",
                                        className: "min-h-11",
                                    })}
                                    aria-label={t("editReportNamed", {
                                        title,
                                    })}
                                >
                                    {t("edit")}
                                </Link>
                                <DeleteReportButton
                                    id={report.id}
                                    title={title}
                                    onDeleted={(deleted) => {
                                        setDeletedTitle(title);
                                        void removeDeletedReport(deleted);
                                    }}
                                    focusHeading={() =>
                                        heading.current?.focus()
                                    }
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function DeleteReportButton({
    id,
    title,
    onDeleted,
    focusHeading,
}: {
    id: number;
    title: string;
    onDeleted: (report: ReportItem) => void;
    focusHeading: () => void;
}) {
    const { t } = useAppTranslation();
    const auth = useAuth();
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<Error | null>(null);
    const deleted = useRef(false);
    const cooldown = useRetryDelay(error);

    async function confirmDelete() {
        if (pending || cooldown > 0) return;
        setPending(true);
        setError(null);
        try {
            const result = await deleteReport(id);
            deleted.current = true;
            setOpen(false);
            onDeleted(result);
        } catch (failure) {
            setError(
                failure instanceof Error
                    ? failure
                    : new Error(t("deleteFailed")),
            );
        } finally {
            setPending(false);
        }
    }

    return (
        <AlertDialog.Root
            open={open}
            onOpenChange={(nextOpen) => {
                if (!pending) setOpen(nextOpen);
            }}
        >
            <AlertDialog.Trigger asChild>
                <Button
                    variant="ghost"
                    className="min-h-11"
                    aria-label={t("deleteReportNamed", { title })}
                >
                    {t("delete")}
                </Button>
            </AlertDialog.Trigger>
            <AlertDialog.Portal>
                <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
                <AlertDialog.Content
                    className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-auto rounded-xl border bg-popover p-5 text-popover-foreground shadow-lg sm:p-6"
                    onCloseAutoFocus={(event) => {
                        if (deleted.current) {
                            event.preventDefault();
                            focusHeading();
                        }
                    }}
                >
                    <AlertDialog.Title className="text-lg font-semibold">
                        {t("confirmDeleteTitle")}
                    </AlertDialog.Title>
                    <AlertDialog.Description className="break-all text-sm text-muted-foreground">
                        {t("confirmDeleteDescription", { title })}
                    </AlertDialog.Description>
                    {error && <RequestError error={error} />}
                    {error instanceof ApiClientError &&
                        error.status === 401 && (
                            <Button
                                variant="outline"
                                className="min-h-11"
                                onClick={() => void auth.refetch()}
                            >
                                {t("refreshSession")}
                            </Button>
                        )}
                    <div className="flex flex-wrap justify-end gap-2">
                        <AlertDialog.Cancel asChild>
                            <Button
                                variant="outline"
                                className="min-h-11"
                                disabled={pending}
                            >
                                {t("cancel")}
                            </Button>
                        </AlertDialog.Cancel>
                        <Button
                            variant="destructive"
                            className="min-h-11"
                            disabled={pending || cooldown > 0}
                            onClick={() => void confirmDelete()}
                        >
                            {pending
                                ? t("deleting")
                                : cooldown > 0
                                  ? t("retryIn", { count: cooldown })
                                  : t("deletePermanently")}
                        </Button>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
