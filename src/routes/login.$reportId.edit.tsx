import { createFileRoute } from "@tanstack/react-router";

import { EditReportPage } from "#/features/scores";

export const Route = createFileRoute("/login/$reportId/edit")({
    component: EditRoute,
});

function EditRoute() {
    const { reportId } = Route.useParams();
    return <EditReportPage key={reportId} reportId={reportId} />;
}
