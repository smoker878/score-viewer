import { createFileRoute } from "@tanstack/react-router";

import { ReportView, reportSearch } from "#/features/scores";

export const Route = createFileRoute("/charts")({
    validateSearch: reportSearch,
    component: Charts,
});

function Charts() {
    return <ReportView view="/charts" search={Route.useSearch()} />;
}
