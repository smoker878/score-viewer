import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

import { securityHeaders } from "./src/server/lib/security.ts";

const config = defineConfig({
    resolve: { tsconfigPaths: true },
    // A lazy Worker is not part of Vite's initial dependency scan.
    optimizeDeps: { include: ["@formepdf/core/worker", "@formepdf/react"] },
    server: {
        host: process.env.HOST || "127.0.0.1",
        port: Number(process.env.PORT || 3000),
        strictPort: true,
    },
    plugins: [
        devtools(),
        tailwindcss(),
        tanstackStart({
            server: { entry: "./server-entry.ts" },
        }),
        nitro({
            preset: "node-server",
            // TanStack Start and Hono expect the native Fetch Response class.
            features: { fastResponse: false },
            // Nitro must prerender before it builds the production asset manifest.
            prerender: {
                routes: [
                    "/",
                    "/charts",
                    "/login",
                    "/login/new",
                    "/login/subject-translations",
                ],
                failOnError: true,
            },
            routeRules: { "/**": { headers: securityHeaders } },
        }),
        viteReact({
            // PDF JSX runs in a Worker, which has no window for Fast Refresh.
            refreshExclude: [
                /\/node_modules\//,
                /\/src\/features\/scores\/pdf\/(?:report-document|pdfcn-data-table)\.tsx$/,
            ],
        }),
    ],
});

export default config;
