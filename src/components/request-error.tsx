import { useEffect, useState } from "react";

import { ApiClientError } from "#/lib/api-error";
import { useAppTranslation } from "#/lib/i18n";

import { Button } from "./ui/button";

export function useRetryDelay(error: unknown) {
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        const update = () =>
            setSeconds(
                error instanceof ApiClientError && error.status === 429
                    ? Math.max(
                          0,
                          Math.ceil((error.retryAt - Date.now()) / 1000),
                      )
                    : 0,
            );
        update();
        const interval = window.setInterval(update, 1000);
        return () => window.clearInterval(interval);
    }, [error]);
    return seconds;
}

export function RequestError({
    error,
    onRetry,
    busy = false,
}: {
    error: Error;
    onRetry?: () => void;
    busy?: boolean;
}) {
    const { t } = useAppTranslation();
    const seconds = useRetryDelay(error);
    const status = error instanceof ApiClientError ? error.status : undefined;
    const message =
        status === 401
            ? t("signInRequired")
            : status === 429
              ? t("tooManyRequests")
              : error.message;
    return (
        <div
            className="space-y-3 rounded-md border border-destructive/40 p-4"
            role="alert"
        >
            <p className="text-sm text-destructive">{message}</p>
            {error instanceof ApiClientError && error.details.requestId ? (
                <p className="break-all text-sm text-muted-foreground">
                    {t("requestId", { id: error.details.requestId })}
                </p>
            ) : null}
            {onRetry ? (
                <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    disabled={busy || seconds > 0}
                    onClick={onRetry}
                >
                    {seconds > 0
                        ? t("retryIn", { count: seconds })
                        : busy
                          ? t("working")
                          : t("retry")}
                </Button>
            ) : null}
        </div>
    );
}
