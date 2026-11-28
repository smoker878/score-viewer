import type { ReactNode } from "react";

import { RequestError } from "#/components/request-error";
import { useAppTranslation } from "#/lib/i18n";

import { useAuth } from "./session-provider";
import { SignInForm } from "./sign-in-form";

export function AuthBoundary({ children }: { children: ReactNode }) {
    const { t } = useAppTranslation();
    const auth = useAuth();
    if (auth.isPending)
        return (
            <output className="block text-sm text-muted-foreground">
                {t("checkingSession")}
            </output>
        );
    if (auth.error)
        return (
            <RequestError
                error={new Error(t("sessionCheckFailed"))}
                onRetry={() => {
                    void auth.refetch();
                }}
            />
        );
    if (!auth.data) return <SignInForm />;
    return children;
}
