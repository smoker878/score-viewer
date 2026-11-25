import { createFileRoute } from "@tanstack/react-router";

import { NewReportPage } from "#/features/scores";

export const Route = createFileRoute("/login/new")({
    component: NewReportPage,
});
