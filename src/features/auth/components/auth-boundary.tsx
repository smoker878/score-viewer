import type { ReactNode } from "react";

import { RequestError } from "#/components/request-error";

import { useAuth } from "./session-provider";
import { SignInForm } from "./sign-in-form";

export function AuthBoundary({ children }: { children: ReactNode }) {
    const auth = useAuth();
    if (auth.isPending)
        return (
            <output className="block text-sm text-muted-foreground">
                正在確認登入狀態…
            </output>
        );
    if (auth.error)
        return (
            <RequestError
                error={new Error("無法確認登入狀態，請檢查連線後重試")}
                onRetry={() => {
                    void auth.refetch();
                }}
            />
        );
    if (!auth.data) return <SignInForm />;
    return children;
}
