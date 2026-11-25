import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertDialog } from "radix-ui";
import { useRef, useState } from "react";

import { RequestError, useRetryDelay } from "#/components/request-error";
import { Button } from "#/components/ui/button";
import { useAuth } from "#/features/auth";
import { ApiClientError } from "#/lib/api-error";

import type { ReportItem } from "./api";
import { deleteReport, reportQuery, reportsKey, reportsQuery } from "./api";
import { ReportForm } from "./report-form";

export function ReportManagement() {
    const list = useQuery(reportsQuery);
    const client = useQueryClient();
    const heading = useRef<HTMLHeadingElement>(null);
    const [editing, setEditing] = useState<ReportItem | null>(null);
    const [notice, setNotice] = useState("");

    function finishEditing() {
        setEditing(null);
        heading.current?.focus();
    }

    async function refreshReports(report: ReportItem, deleted = false) {
        const listFilter = { queryKey: reportsKey, exact: true };
        const detailFilter = {
            queryKey: reportQuery(report.id).queryKey,
            exact: true,
        };
        await client.cancelQueries(listFilter);
        client.setQueryData<ReportItem[]>(reportsKey, (items) =>
            deleted
                ? items?.filter((item) => item.id !== report.id)
                : items?.map((item) => (item.id === report.id ? report : item)),
        );
        client.removeQueries(detailFilter);
        void client.invalidateQueries(listFilter);
    }

    return (
        <section className="space-y-4">
            <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">
                已上傳的成績單
            </h2>
            <output
                className={
                    notice
                        ? "block break-all text-sm font-medium text-primary"
                        : "sr-only"
                }
            >
                {notice}
            </output>
            {editing ? (
                <ReportForm
                    key={editing.id}
                    edit={{
                        report: editing,
                        onCancel: finishEditing,
                        onSaved: async (report) => {
                            await refreshReports(report);
                            setNotice(`已更新：${report.title}`);
                            finishEditing();
                        },
                    }}
                />
            ) : (
                <>
                    {list.isPending && (
                        <output className="block text-sm text-muted-foreground">
                            正在載入成績單…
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
                            還沒有成績單，請用下方的表單上傳第一份 CSV。
                        </p>
                    )}
                    {!!list.data?.length && (
                        <ul className="divide-y rounded-lg border">
                            {list.data.map((report) => (
                                <li
                                    key={report.id}
                                    className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                                >
                                    <Link
                                        to="/"
                                        search={{ report: report.id }}
                                        className="min-w-0 break-all rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline"
                                    >
                                        {report.title}
                                    </Link>
                                    <div className="flex shrink-0 gap-2">
                                        <Button
                                            variant="outline"
                                            className="min-h-11"
                                            aria-label={`修改 ${report.title}`}
                                            onClick={() => {
                                                setNotice("");
                                                setEditing(report);
                                            }}
                                        >
                                            修改
                                        </Button>
                                        <DeleteReportButton
                                            report={report}
                                            onDeleted={(deleted) => {
                                                setNotice(
                                                    `已刪除：${deleted.title}`,
                                                );
                                                void refreshReports(
                                                    deleted,
                                                    true,
                                                );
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
                </>
            )}
        </section>
    );
}

function DeleteReportButton({
    report,
    onDeleted,
    focusHeading,
}: {
    report: ReportItem;
    onDeleted: (report: ReportItem) => void;
    focusHeading: () => void;
}) {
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
            const result = await deleteReport(report.id);
            deleted.current = true;
            setOpen(false);
            onDeleted(result);
        } catch (failure) {
            setError(
                failure instanceof Error
                    ? failure
                    : new Error("刪除失敗，請重試"),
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
                    aria-label={`刪除 ${report.title}`}
                >
                    刪除
                </Button>
            </AlertDialog.Trigger>
            <AlertDialog.Portal>
                <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
                <AlertDialog.Content
                    className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-auto rounded-xl border bg-background p-5 shadow-lg sm:p-6"
                    onCloseAutoFocus={(event) => {
                        if (deleted.current) {
                            event.preventDefault();
                            focusHeading();
                        }
                    }}
                >
                    <AlertDialog.Title className="text-lg font-semibold">
                        永久刪除成績單？
                    </AlertDialog.Title>
                    <AlertDialog.Description className="break-all text-sm text-muted-foreground">
                        「{report.title}」及其所有學生明細都會被刪除，無法復原。
                    </AlertDialog.Description>
                    {error && <RequestError error={error} />}
                    {error instanceof ApiClientError &&
                        error.status === 401 && (
                            <Button
                                variant="outline"
                                className="min-h-11"
                                onClick={() => void auth.refetch()}
                            >
                                重新確認登入
                            </Button>
                        )}
                    <div className="flex flex-wrap justify-end gap-2">
                        <AlertDialog.Cancel asChild>
                            <Button
                                variant="outline"
                                className="min-h-11"
                                disabled={pending}
                            >
                                取消
                            </Button>
                        </AlertDialog.Cancel>
                        <Button
                            variant="destructive"
                            className="min-h-11"
                            disabled={pending || cooldown > 0}
                            onClick={() => void confirmDelete()}
                        >
                            {pending
                                ? "刪除中…"
                                : cooldown > 0
                                  ? `${cooldown} 秒後可重試`
                                  : "永久刪除"}
                        </Button>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
