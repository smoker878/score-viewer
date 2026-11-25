import { createFileRoute } from "@tanstack/react-router";

import { AdminLayout } from "#/features/scores";

export const Route = createFileRoute("/login")({ component: AdminLayout });
