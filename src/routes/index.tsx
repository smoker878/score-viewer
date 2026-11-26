import { createFileRoute } from "@tanstack/react-router";

import { homeSearch, ReportView } from "#/features/scores";

export const Route = createFileRoute("/")({
    validateSearch: homeSearch,
    component: Home,
});

function Home() {
    return <ReportView view="/" search={Route.useSearch()} />;
}
