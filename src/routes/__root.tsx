import { TanStackDevtools } from "@tanstack/react-devtools";
import type { QueryClient } from "@tanstack/react-query";
import {
    createRootRouteWithContext,
    HeadContent,
    Scripts,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { useEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";

import { env } from "#/env";
import { createI18n, preferredLanguage } from "#/lib/i18n";

import TanStackQueryDevtools from "../integrations/tanstack-query/devtools";
import appCss from "../styles.css?url";

interface MyRouterContext {
    queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
    head: () => ({
        meta: [
            {
                charSet: "utf-8",
            },
            {
                name: "viewport",
                content: "width=device-width, initial-scale=1",
            },
            {
                title: env.VITE_APP_TITLE ?? "Score Viewer",
            },
        ],
        links: [
            { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
            {
                rel: "stylesheet",
                href: appCss,
            },
        ],
    }),
    shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
    const [instance] = useState(createI18n);
    const { i18n } = useTranslation(undefined, { i18n: instance });

    useEffect(() => {
        void instance.changeLanguage(preferredLanguage());
    }, [instance]);

    return (
        <html lang={i18n.language} suppressHydrationWarning>
            <head>
                <script src="/theme-init.js" />
                <HeadContent />
            </head>
            <body>
                <I18nextProvider i18n={instance}>{children}</I18nextProvider>
                {import.meta.env.DEV ? (
                    <TanStackDevtools
                        config={{
                            position: "bottom-right",
                        }}
                        plugins={[
                            {
                                name: "Tanstack Router",
                                render: <TanStackRouterDevtoolsPanel />,
                            },
                            TanStackQueryDevtools,
                        ]}
                    />
                ) : null}
                <Scripts />
            </body>
        </html>
    );
}
