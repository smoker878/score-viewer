import { Link, Outlet } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { LanguageMenu } from "#/components/language-menu";
import { RequestError } from "#/components/request-error";
import { ThemeMenu } from "#/components/theme-menu";
import { Button, buttonVariants } from "#/components/ui/button";
import { AuthBoundary, useAuth } from "#/features/auth";
import { useAppTranslation } from "#/lib/i18n";

export function AdminLayout() {
    const { t } = useAppTranslation();
    const auth = useAuth();
    return (
        <main className="mx-auto max-w-3xl space-y-5 p-4 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                    to="/"
                    className={buttonVariants({
                        variant: "ghost",
                        className: "min-h-11",
                    })}
                >
                    <ArrowLeft aria-hidden />
                    {t("backToScores")}
                </Link>
                <div className="ml-auto flex items-center gap-2">
                    {auth.data && (
                        <Button
                            variant="outline"
                            className="min-h-11"
                            disabled={auth.isSigningOut}
                            onClick={() => void auth.signOut()}
                        >
                            {t(auth.isSigningOut ? "signingOut" : "signOut")}
                        </Button>
                    )}
                    <LanguageMenu />
                    <ThemeMenu />
                </div>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">
                {t("administration")}
            </h1>
            {auth.signOutError && <RequestError error={auth.signOutError} />}
            <div className="rounded-xl border bg-card p-4 sm:p-6">
                <AuthBoundary>
                    {auth.data?.user.isAdmin ? (
                        <div key={auth.data.user.id} className="space-y-6">
                            <Outlet />
                        </div>
                    ) : (
                        <p role="alert" className="text-sm text-destructive">
                            {t("adminRequired")}
                        </p>
                    )}
                </AuthBoundary>
            </div>
        </main>
    );
}
