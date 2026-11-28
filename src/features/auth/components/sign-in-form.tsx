import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";

import { RequestError, useRetryDelay } from "#/components/request-error";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { toApiError } from "#/lib/api-error";
import { authClient } from "#/lib/auth-client";
import { useAppTranslation } from "#/lib/i18n";

import { signInSchema } from "../schema";
import { useAuth } from "./session-provider";

export function SignInForm() {
    const { t } = useAppTranslation();
    const id = useId();
    const auth = useAuth();
    const [error, setError] = useState<Error | null>(null);
    const cooldown = useRetryDelay(error);
    const form = useForm({
        defaultValues: { username: "", password: "" },
        validators: { onSubmit: signInSchema },
        onSubmit: async ({ value }) => {
            setError(null);
            try {
                const result = await authClient.signIn.username({
                    ...value,
                    username: value.username.trim(),
                    fetchOptions: {
                        onError: async (context) => {
                            if (context.response.status === 429)
                                setError(
                                    await toApiError(context.response.clone()),
                                );
                        },
                    },
                });
                if (result.error) {
                    if (result.error.status !== 429)
                        setError(new Error(t("signInFailed")));
                    return;
                }
                await auth.refetch();
            } catch {
                setError(new Error(t("signInConnectionFailed")));
            }
        },
    });
    return (
        <section className="mx-auto w-full max-w-md space-y-6">
            <div className="space-y-2">
                <h1 className="text-2xl font-semibold">{t("adminSignIn")}</h1>
                <p className="text-sm text-muted-foreground">
                    {t("signInInstructions")}
                </p>
            </div>
            <form
                className="space-y-4"
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.handleSubmit();
                }}
            >
                {(["username", "password"] as const).map((name) => (
                    <form.Field key={name} name={name}>
                        {(field) => (
                            <div className="space-y-2">
                                <Label htmlFor={`${id}-${name}`}>
                                    {t(name)}
                                </Label>
                                <Input
                                    id={`${id}-${name}`}
                                    name={name}
                                    type={
                                        name === "username"
                                            ? "text"
                                            : "password"
                                    }
                                    autoComplete={
                                        name === "username"
                                            ? "username"
                                            : "current-password"
                                    }
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(event) =>
                                        field.handleChange(event.target.value)
                                    }
                                    aria-invalid={
                                        field.state.meta.errors.length > 0
                                    }
                                    aria-describedby={`${id}-${name}-error`}
                                />
                                <p
                                    id={`${id}-${name}-error`}
                                    className="text-sm text-destructive"
                                    aria-live="polite"
                                >
                                    {field.state.meta.errors
                                        .map((issue) => issue?.message)
                                        .join("、")}
                                </p>
                            </div>
                        )}
                    </form.Field>
                ))}
                {error ? <RequestError error={error} /> : null}
                <form.Subscribe selector={(state) => state.isSubmitting}>
                    {(pending) => (
                        <Button
                            type="submit"
                            className="min-h-11 w-full"
                            disabled={pending || cooldown > 0}
                        >
                            {pending
                                ? t("signingIn")
                                : cooldown > 0
                                  ? t("retryIn", { count: cooldown })
                                  : t("signIn")}
                        </Button>
                    )}
                </form.Subscribe>
            </form>
        </section>
    );
}
