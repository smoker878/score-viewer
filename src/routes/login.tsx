import { createFileRoute } from "@tanstack/react-router";

import { UploadPage } from "#/features/scores";

export const Route = createFileRoute("/login")({ component: UploadPage });
