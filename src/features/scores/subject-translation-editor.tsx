import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useBlocker } from "@tanstack/react-router";
import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { RequestError, useRetryDelay } from "#/components/request-error";
import { Button, buttonVariants } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { useAuth } from "#/features/auth";
import { ApiClientError } from "#/lib/api-error";
import { useAppTranslation } from "#/lib/i18n";
import type { AppLanguage } from "#/shared/languages";
import { appLanguages, defaultLanguage, languages } from "#/shared/languages";
import { subjectLabelLimit } from "#/shared/score-subjects";
import type { SubjectTranslation } from "#/shared/subject-translations";

import {
    saveSubjectTranslations,
    subjectTranslationsQuery,
} from "./subject-translations-api";

type Row = SubjectTranslation & { id: string };
type Draft = { revision: number; rows: Row[] };

export function SubjectTranslationEditor() {
    const { t } = useAppTranslation();
    const auth = useAuth();
    const client = useQueryClient();
    const query = useQuery(subjectTranslationsQuery);
    const [draft, setDraft] = useState<Draft>();
    const [saved, setSaved] = useState(false);
    const [attempted, setAttempted] = useState(false);
    const [reloading, setReloading] = useState(false);
    const prefix = useId();
    const nextRow = useRef(0);
    const nextFocus = useRef<string>(null);
    const mutation = useMutation({
        mutationFn: saveSubjectTranslations,
        onSuccess: async (catalog) => {
            await client.cancelQueries(subjectTranslationsQuery);
            client.setQueryData(subjectTranslationsQuery.queryKey, catalog);
            setDraft(undefined);
            setAttempted(false);
            setSaved(true);
        },
    });
    const rows =
        draft?.rows ??
        query.data?.entries.map((entry, index) => ({
            ...entry,
            id: `saved-${index}`,
        })) ??
        [];
    const counts = new Map<string, number>();
    for (const { label } of rows) {
        const name = label.trim();
        counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const cooldown = useRetryDelay(mutation.error);
    const conflict =
        mutation.error instanceof ApiClientError &&
        mutation.error.details.code === "SUBJECT_TRANSLATION_CONFLICT";
    const expired =
        mutation.error instanceof ApiClientError &&
        mutation.error.status === 401;

    useBlocker({
        shouldBlockFn: () =>
            draft !== undefined && !window.confirm(t("discardSubjectDraft")),
        enableBeforeUnload: draft !== undefined,
    });

    useEffect(() => {
        if (!draft || !nextFocus.current) return;
        document.getElementById(nextFocus.current)?.focus();
        nextFocus.current = null;
    }, [draft]);

    function changeRows(rows: Row[]) {
        if (!query.data) return;
        setSaved(false);
        setDraft({ revision: draft?.revision ?? query.data.revision, rows });
    }

    function changeCell(row: Row, language: AppLanguage, value: string) {
        const updated =
            language === defaultLanguage
                ? { ...row, label: value }
                : {
                      ...row,
                      translations: { ...row.translations, [language]: value },
                  };
        changeRows(rows.map((item) => (item.id === row.id ? updated : item)));
    }

    function removeRow(index: number) {
        const neighbor = rows[index + 1] ?? rows[index - 1];
        nextFocus.current = neighbor
            ? `${prefix}-${neighbor.id}-${defaultLanguage}`
            : `${prefix}-add`;
        changeRows(rows.filter((_, position) => position !== index));
    }

    async function reloadCatalog() {
        if (!window.confirm(t("discardSubjectDraft"))) return;
        setReloading(true);
        try {
            const result = await query.refetch();
            if (!result.isSuccess) return;
            setDraft(undefined);
            setAttempted(false);
            mutation.reset();
        } finally {
            setReloading(false);
        }
    }

    return (
        <>
            <Link
                to="/login"
                className={buttonVariants({
                    variant: "ghost",
                    className: "min-h-11",
                })}
            >
                <ArrowLeft aria-hidden />
                {t("backToReportList")}
            </Link>
            <section aria-labelledby={`${prefix}-title`} className="space-y-4">
                <div className="space-y-1">
                    <h2
                        id={`${prefix}-title`}
                        className="text-xl font-semibold"
                    >
                        {t("subjectTranslations")}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {t("subjectTranslationsInstructions", {
                            language: languages[defaultLanguage],
                        })}
                    </p>
                </div>
                {query.isPending && (
                    <output className="block text-sm text-muted-foreground">
                        {t("loadingSubjectTranslations")}
                    </output>
                )}
                {query.isError && (
                    <RequestError
                        error={query.error}
                        busy={query.isFetching}
                        onRetry={draft ? undefined : () => void query.refetch()}
                    />
                )}
                {query.data && (
                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (
                                !draft ||
                                mutation.isPending ||
                                cooldown ||
                                conflict
                            )
                                return;
                            setAttempted(true);
                            const invalid = rows.find(({ label }) => {
                                const name = label.trim();
                                return !name || (counts.get(name) ?? 0) > 1;
                            });
                            if (invalid) {
                                document
                                    .getElementById(
                                        `${prefix}-${invalid.id}-${defaultLanguage}`,
                                    )
                                    ?.focus();
                                return;
                            }
                            mutation.mutate({
                                revision: draft.revision,
                                entries: rows.map(
                                    ({ label, translations }) => ({
                                        label: label.trim(),
                                        translations: Object.fromEntries(
                                            Object.entries(translations)
                                                .map(([key, value]) => [
                                                    key,
                                                    value.trim(),
                                                ])
                                                .filter(([, value]) => value),
                                        ),
                                    }),
                                ),
                            });
                        }}
                    >
                        <fieldset
                            className="min-w-0 space-y-3"
                            disabled={mutation.isPending || reloading}
                        >
                            <legend className="sr-only">
                                {t("subjectTranslations")}
                            </legend>
                            <TranslationTable
                                rows={rows}
                                counts={counts}
                                showRequired={attempted}
                                prefix={prefix}
                                onChange={changeCell}
                                onRemove={removeRow}
                            />
                            <Button
                                id={`${prefix}-add`}
                                type="button"
                                variant="outline"
                                className="min-h-11"
                                onClick={() => {
                                    const id = `new-${nextRow.current++}`;
                                    nextFocus.current = `${prefix}-${id}-${defaultLanguage}`;
                                    changeRows([
                                        ...rows,
                                        { id, label: "", translations: {} },
                                    ]);
                                }}
                            >
                                <Plus aria-hidden />
                                {t("addSubjectRow")}
                            </Button>
                        </fieldset>
                        {conflict ? (
                            <div role="alert" className="space-y-2">
                                <p className="text-sm text-destructive">
                                    {t("subjectTranslationConflict")}
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="min-h-11"
                                    disabled={query.isFetching || reloading}
                                    onClick={() => void reloadCatalog()}
                                >
                                    {t(
                                        query.isFetching
                                            ? "working"
                                            : "reloadSubjectTranslations",
                                    )}
                                </Button>
                            </div>
                        ) : (
                            mutation.error && (
                                <RequestError error={mutation.error} />
                            )
                        )}
                        {expired && (
                            <Button
                                type="button"
                                variant="outline"
                                className="min-h-11"
                                onClick={() => void auth.refetch()}
                            >
                                {t("refreshSession")}
                            </Button>
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                            <Button
                                type="submit"
                                disabled={
                                    !draft ||
                                    mutation.isPending ||
                                    cooldown > 0 ||
                                    conflict
                                }
                                className="min-h-11"
                            >
                                {mutation.isPending
                                    ? t("saving")
                                    : cooldown
                                      ? t("retryIn", { count: cooldown })
                                      : t("saveChanges")}
                            </Button>
                            <output className="text-sm text-muted-foreground">
                                {saved
                                    ? t("subjectTranslationsSaved")
                                    : draft
                                      ? t("subjectTranslationsUnsaved")
                                      : ""}
                            </output>
                        </div>
                    </form>
                )}
            </section>
        </>
    );
}

function TranslationTable({
    rows,
    counts,
    showRequired,
    prefix,
    onChange,
    onRemove,
}: {
    rows: Row[];
    counts: ReadonlyMap<string, number>;
    showRequired: boolean;
    prefix: string;
    onChange: (row: Row, language: AppLanguage, value: string) => void;
    onRemove: (index: number) => void;
}) {
    const { t } = useAppTranslation();
    if (!rows.length) {
        return (
            <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                {t("noSubjectTranslations")}
            </p>
        );
    }

    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
                <thead className="bg-muted/50">
                    <tr>
                        {appLanguages.map((language) => (
                            <th
                                key={language}
                                scope="col"
                                className="min-w-36 px-3 py-2 font-medium"
                            >
                                {languages[language]}
                            </th>
                        ))}
                        <th scope="col" className="px-3 py-2">
                            <span className="sr-only">
                                {t("subjectRowActions")}
                            </span>
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {rows.map((row, index) => {
                        const name = row.label.trim();
                        const issue =
                            !name && showRequired
                                ? t("subjectNameRequired")
                                : name && (counts.get(name) ?? 0) > 1
                                  ? t("duplicateSubjectName")
                                  : undefined;
                        const id = `${prefix}-${row.id}`;
                        return (
                            <tr key={row.id}>
                                {appLanguages.map((language) => {
                                    const source = language === defaultLanguage;
                                    const Field = source ? Textarea : Input;
                                    const error = source ? issue : undefined;
                                    return (
                                        <td
                                            key={language}
                                            className="px-3 py-2 align-top"
                                        >
                                            <Field
                                                id={`${id}-${language}`}
                                                aria-label={t(
                                                    "subjectTranslationCell",
                                                    {
                                                        row: index + 1,
                                                        language:
                                                            languages[language],
                                                    },
                                                )}
                                                aria-required={
                                                    source || undefined
                                                }
                                                aria-invalid={
                                                    !!error || undefined
                                                }
                                                aria-describedby={
                                                    error
                                                        ? `${id}-issue`
                                                        : undefined
                                                }
                                                value={
                                                    source
                                                        ? row.label
                                                        : (row.translations[
                                                              language
                                                          ] ?? "")
                                                }
                                                maxLength={subjectLabelLimit}
                                                className={
                                                    source
                                                        ? "min-h-11 resize-y"
                                                        : "h-11"
                                                }
                                                rows={source ? 1 : undefined}
                                                onChange={(event) =>
                                                    onChange(
                                                        row,
                                                        language,
                                                        event.target.value,
                                                    )
                                                }
                                            />
                                            {error && (
                                                <p
                                                    id={`${id}-issue`}
                                                    className="mt-1 text-sm text-destructive"
                                                    aria-live="polite"
                                                >
                                                    {error}
                                                </p>
                                            )}
                                        </td>
                                    );
                                })}
                                <td className="px-3 py-2 align-top">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="min-h-11"
                                        aria-label={t("removeSubjectRow", {
                                            row: index + 1,
                                        })}
                                        onClick={() => onRemove(index)}
                                    >
                                        {t("delete")}
                                    </Button>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
