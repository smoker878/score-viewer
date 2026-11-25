import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { RequestError } from "#/components/request-error";
import { buttonVariants } from "#/components/ui/button";

import type { ReportItem } from "./api";
import { reportQuery, reportsKey, reportsQuery } from "./api";
import { ReportForm } from "./report-form";

declare module "@tanstack/react-router" {
    interface HistoryState {
        reportUpdated?: boolean;
    }
}

function BackToManagement() {
    return (
        <Link
            to="/login"
            className={buttonVariants({
                variant: "ghost",
                className: "min-h-11",
            })}
        >
            <ArrowLeft aria-hidden />
            返回成績單清單
        </Link>
    );
}

export function NewReportPage() {
    return (
        <>
            <BackToManagement />
            <ReportForm />
        </>
    );
}

export function EditReportPage({ reportId }: { reportId: string }) {
    const list = useQuery(reportsQuery);
    const client = useQueryClient();
    const navigate = useNavigate();
    const report = list.data?.find((item) => String(item.id) === reportId);

    async function finishEditing(updated: ReportItem) {
        const listFilter = { queryKey: reportsKey, exact: true };
        await client.cancelQueries(listFilter);
        client.setQueryData<ReportItem[]>(reportsKey, (items) =>
            items?.map((item) => (item.id === updated.id ? updated : item)),
        );
        client.removeQueries({
            queryKey: reportQuery(updated.id).queryKey,
            exact: true,
        });
        void client.invalidateQueries(listFilter);
        await navigate({
            to: "/login",
            replace: true,
            state: { reportUpdated: true },
        });
    }

    return (
        <>
            <BackToManagement />
            {report ? (
                <ReportForm
                    edit={{
                        report,
                        onCancel: () => void navigate({ to: "/login" }),
                        onSaved: finishEditing,
                    }}
                />
            ) : (
                <section className="space-y-4">
                    <h2 className="text-xl font-semibold">修改成績單</h2>
                    {list.isError ? (
                        <RequestError
                            error={list.error}
                            busy={list.isFetching}
                            onRetry={() => void list.refetch()}
                        />
                    ) : list.isPending || list.isFetching ? (
                        <output className="block text-sm text-muted-foreground">
                            正在載入成績單…
                        </output>
                    ) : (
                        <output className="block text-sm text-muted-foreground">
                            找不到這份成績單，可能已被刪除。請返回清單查看。
                        </output>
                    )}
                </section>
            )}
        </>
    );
}
