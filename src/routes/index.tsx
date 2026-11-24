import { createFileRoute } from "@tanstack/react-router";

import { ReportView, reportSearch } from "#/features/scores";

export const Route = createFileRoute("/")({
    validateSearch: reportSearch,
    component: Home,
});

function Home() {
    return <ReportView view="/" search={Route.useSearch()} />;
}
