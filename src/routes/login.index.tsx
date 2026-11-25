import { createFileRoute } from "@tanstack/react-router";

import { ReportManagement } from "#/features/scores";

export const Route = createFileRoute("/login/")({
    component: ReportManagement,
});
