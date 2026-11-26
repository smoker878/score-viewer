import { queryOptions } from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";

import { apiClient } from "#/lib/api-client";
import { toApiError } from "#/lib/api-error";
import type { ScoreSubject } from "#/shared/score-subjects";

export const reportsKey = ["reports"] as const;
const reports = apiClient.reports;
const details = reports[":id"];

export type ReportItem = InferResponseType<
    typeof reports.$get,
    200
>["data"][number];
export type ScoreEntry = InferResponseType<
    typeof details.$get,
    200
>["data"]["rows"][number];

export const reportsQuery = queryOptions({
    queryKey: reportsKey,
    queryFn: async ({ signal }) => {
        const response = await reports.$get(undefined, { init: { signal } });
        if (!response.ok) throw await toApiError(response);
        return (await response.json()).data;
    },
});

export function reportQuery(id: number | undefined) {
    return queryOptions({
        queryKey: [...reportsKey, id],
        enabled: id !== undefined,
        queryFn: async ({ signal }) => {
            const response = await details.$get(
                { param: { id: String(id) } },
                { init: { signal } },
            );
            if (!response.ok) throw await toApiError(response);
            return (await response.json()).data;
        },
    });
}

type ReportCsv = { csv: string; subjects: ScoreSubject[] };
type ReportUpdate =
    | (ReportCsv & { title?: string })
    | { maxUpdates: ScoreSubject[]; title?: string }
    | { title: string };

export async function previewReport(json: ReportCsv & { title: string }) {
    const response = await reports.preview.$post({ json });
    if (!response.ok) throw await toApiError(response);
    return (await response.json()).data;
}

export async function previewReplacement(
    id: number,
    json: ReportCsv & { title?: string },
) {
    const response = await details.preview.$post({
        param: { id: String(id) },
        json,
    });
    if (!response.ok) throw await toApiError(response);
    return (await response.json()).data;
}

export async function saveReport(json: ReportCsv & { title: string }) {
    const response = await reports.$post({ json });
    if (!response.ok) throw await toApiError(response);
    return (await response.json()).data;
}

export async function updateReport(id: number, json: ReportUpdate) {
    const response = await details.$patch({ param: { id: String(id) }, json });
    if (!response.ok) throw await toApiError(response);
    return (await response.json()).data;
}

export async function deleteReport(id: number) {
    const response = await details.$delete({ param: { id: String(id) } });
    if (!response.ok) throw await toApiError(response);
    return (await response.json()).data;
}
