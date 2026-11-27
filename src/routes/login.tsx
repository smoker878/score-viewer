import { createFileRoute } from "@tanstack/react-router";

import { SessionProvider } from "#/features/auth";
import { AdminLayout } from "#/features/scores";

export const Route = createFileRoute("/login")({ component: AdminRoute });

function AdminRoute() {
    return (
        <SessionProvider>
            <AdminLayout />
        </SessionProvider>
    );
}
