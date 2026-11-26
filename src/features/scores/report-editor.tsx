import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { RequestError } from "#/components/request-error";
import { buttonVariants } from "#/components/ui/button";
import { ApiClientError } from "#/lib/api-error";

import type { ReportItem } from "./api";
import { reportQuery, reportsKey } from "./api";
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
    const id = Number(reportId);
    const validId =
        Number.isSafeInteger(id) && id > 0 && String(id) === reportId;
    const detail = useQuery(reportQuery(validId ? id : undefined));
    const client = useQueryClient();
    const navigate = useNavigate();
    const report = detail.data;
    const missing =
        !validId ||
        (detail.error instanceof ApiClientError && detail.error.status === 404);

    async function finishEditing(updated: ReportItem) {
        const listFilter = { queryKey: reportsKey, exact: true };
        await client.cancelQueries(listFilter);
        client.setQueryData<ReportItem[]>(reportsKey, (items) =>
            items?.map((item) => (item.id === updated.id ? updated : item)),
        );
        void client.invalidateQueries(listFilter);
        await navigate({
            to: "/login",
            replace: true,
            state: { reportUpdated: true },
        });
        client.removeQueries({
            queryKey: reportQuery(updated.id).queryKey,
            exact: true,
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
                    {missing ? (
                        <output className="block text-sm text-muted-foreground">
                            找不到這份成績單，可能已被刪除。請返回清單查看。
                        </output>
                    ) : detail.isError ? (
                        <RequestError
                            error={detail.error}
                            busy={detail.isFetching}
                            onRetry={() => void detail.refetch()}
                        />
                    ) : (
                        <output className="block text-sm text-muted-foreground">
                            正在載入成績單…
                        </output>
                    )}
                </section>
            )}
        </>
    );
}
