import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { RequestError } from "#/components/request-error";
import { Button, buttonVariants } from "#/components/ui/button";
import { AuthBoundary, useAuth } from "#/features/auth";

import { ReportForm } from "./report-form";
import { ReportManagement } from "./report-management";

export function UploadPage() {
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
                    返回成績查閱
                </Link>
                {auth.data && (
                    <Button
                        variant="outline"
                        className="min-h-11"
                        disabled={auth.isSigningOut}
                        onClick={() => void auth.signOut()}
                    >
                        {auth.isSigningOut ? "登出中…" : "登出"}
                    </Button>
                )}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">
                成績單後台
            </h1>
            {auth.signOutError && <RequestError error={auth.signOutError} />}
            <div className="rounded-xl border bg-card p-4 sm:p-6">
                <AuthBoundary>
                    {auth.data?.user.isAdmin ? (
                        <div key={auth.data.user.id} className="space-y-6">
                            <ReportManagement />
                            <div className="border-t pt-6">
                                <ReportForm />
                            </div>
                        </div>
                    ) : (
                        <p role="alert" className="text-sm text-destructive">
                            這個帳號沒有管理員權限，請登出並改用管理員帳號。
                        </p>
                    )}
                </AuthBoundary>
            </div>
        </main>
    );
}
