import { useForm, useStore } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";

import { RequestError, useRetryDelay } from "#/components/request-error";
import { Button, buttonVariants } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useAuth } from "#/features/auth";
import { ApiClientError } from "#/lib/api-error";
import { useAppTranslation } from "#/lib/i18n";
import { appLanguages, defaultLanguage, languages } from "#/shared/languages";
import {
    type ReportTitleTranslations,
    reportDisplayTitle,
    reportTitleLanguages,
    reportTitleLimit,
} from "#/shared/report-titles";
import { readScoreCsv } from "#/shared/score-csv";
import type { ScoreSubject } from "#/shared/score-subjects";
import { decimalScorePattern, isSubjectMax } from "#/shared/score-subjects";

import type { ReportItem } from "./api";
import {
    previewReplacement,
    previewReport,
    reportsKey,
    saveReport,
    updateReport,
} from "./api";

const titleSchema = z
    .string()
    .max(reportTitleLimit, "titleTooLong")
    .refine(
        (title) => title.split("/").every((segment) => segment.trim()),
        "emptyTitlePart",
    );
type Preview = Awaited<ReturnType<typeof previewReport>>;
type MaxField = { label: string; max: string };

type EditOptions = {
    report: ReportItem & { subjects: ScoreSubject[] };
    onCancel: () => void;
    onSaved: (report: ReportItem) => Promise<void>;
};

export function ReportForm({ edit }: { edit?: EditOptions }) {
    const { t, language } = useAppTranslation();
    const id = useId();
    const titleInput = useRef<HTMLInputElement>(null);
    const maxToFocus = useRef<number | null>(null);
    const client = useQueryClient();
    const auth = useAuth();
    const [error, setError] = useState<Error | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [original] = useState(() => ({
        title: edit?.report.title ?? "",
        titleTranslations: edit?.report.titleTranslations ?? {},
        subjects: edit?.report.subjects ?? [],
    }));
    const [currentFields, setCurrentFields] = useState<MaxField[]>(() =>
        original.subjects.map(({ label, max }) => ({
            label,
            max: String(max),
        })),
    );
    const [draft, setDraft] = useState<{
        csv: string;
        fields: MaxField[];
    } | null>(null);
    const [invalidMax, setInvalidMax] = useState<number | null>(null);
    const [preview, setPreview] = useState<{
        csv: string;
        subjects: ScoreSubject[];
        data: Preview;
    } | null>(null);
    const [saved, setSaved] = useState<ReportItem | null>(null);
    const [fileKey, setFileKey] = useState(0);
    const cooldown = useRetryDelay(error);
    const maxFields = file ? draft?.fields : edit ? currentFields : undefined;
    useEffect(() => {
        titleInput.current?.focus();
    }, []);

    function parseMaxFields(fields: MaxField[]) {
        const invalid = fields.findIndex(
            ({ max }) =>
                !decimalScorePattern.test(max.trim()) ||
                !isSubjectMax(Number(max)),
        );
        if (invalid !== -1) {
            maxToFocus.current = invalid;
            setInvalidMax(invalid);
            return;
        }
        setInvalidMax(null);
        return fields.map(({ label, max }) => ({ label, max: Number(max) }));
    }

    function changeMaxField(index: number, max: string) {
        if (!maxFields) return;
        const fields = maxFields.map((field, position) =>
            position === index ? { ...field, max } : field,
        );
        if (draft) setDraft({ ...draft, fields });
        else setCurrentFields(fields);
        setInvalidMax(null);
        setPreview(null);
        setError(null);
    }

    const form = useForm({
        defaultValues: {
            title: original.title,
            titleTranslations: original.titleTranslations,
        },
        validators: {
            onSubmit: z.object({
                title: titleSchema,
                titleTranslations: z.partialRecord(
                    z.enum(reportTitleLanguages),
                    z.string().trim().max(reportTitleLimit, "titleTooLong"),
                ),
            }),
        },
        onSubmit: async ({ value }) => {
            setError(null);
            setSaved(null);
            const title = value.title
                .split("/")
                .map((part) => part.trim())
                .join("/");
            const changedTitle = title === original.title ? undefined : title;
            const translationUpdates: ReportTitleTranslations = {};
            for (const locale of reportTitleLanguages) {
                const translation =
                    value.titleTranslations[locale]?.trim() ?? "";
                if (
                    translation !== (original.titleTranslations[locale] ?? "")
                ) {
                    translationUpdates[locale] = translation;
                }
            }
            const titleTranslations = Object.keys(translationUpdates).length
                ? translationUpdates
                : undefined;
            const titleChanges = { title: changedTitle, titleTranslations };
            try {
                if (edit && (!file || preview)) {
                    const subjects =
                        preview?.subjects ?? parseMaxFields(currentFields);
                    if (!subjects) return;
                    const maxUpdates = subjects.filter(
                        ({ max }, index) =>
                            max !== original.subjects[index]?.max,
                    );
                    if (
                        !preview &&
                        !maxUpdates.length &&
                        changedTitle === undefined &&
                        titleTranslations === undefined
                    ) {
                        edit.onCancel();
                        return;
                    }
                    const report = await updateReport(
                        edit.report.id,
                        preview
                            ? {
                                  ...titleChanges,
                                  csv: preview.csv,
                                  subjects,
                              }
                            : maxUpdates.length
                              ? { ...titleChanges, maxUpdates }
                              : titleTranslations
                                ? { ...titleChanges, titleTranslations }
                                : { title },
                    );
                    await edit.onSaved(report);
                    return;
                }
                if (!file) {
                    setError(new Error(t("chooseCsv")));
                    return;
                }
                if (preview) {
                    const report = await saveReport({
                        title: preview.data.title,
                        titleTranslations: preview.data.titleTranslations,
                        csv: preview.csv,
                        subjects: preview.subjects,
                    });
                    setSaved(report);
                    setFile(null);
                    setDraft(null);
                    setPreview(null);
                    setFileKey((key) => key + 1);
                    form.reset();
                    void client.invalidateQueries({ queryKey: reportsKey });
                    return;
                }
                if (!draft) {
                    if (file.size > 1024 * 1024)
                        throw new Error(t("csvTooLarge"));
                    let csv: string;
                    try {
                        csv = new TextDecoder("utf-8", { fatal: true }).decode(
                            await file.arrayBuffer(),
                        );
                    } catch {
                        throw new Error(t("csvUnreadable"));
                    }
                    const { labels } = readScoreCsv(csv);
                    maxToFocus.current = 0;
                    setDraft({
                        csv,
                        fields: labels.map((label) => ({ label, max: "100" })),
                    });
                    return;
                }
                const { csv, fields } = draft;
                const subjects = parseMaxFields(fields);
                if (!subjects) return;
                const data = edit
                    ? await previewReplacement(edit.report.id, {
                          ...titleChanges,
                          csv,
                          subjects,
                      })
                    : await previewReport({
                          title,
                          titleTranslations,
                          csv,
                          subjects,
                      });
                setPreview({ data, csv, subjects });
            } catch (failure) {
                if (
                    failure instanceof ApiClientError &&
                    failure.details.code === "DUPLICATE_TITLE"
                ) {
                    setPreview(null);
                }
                setError(
                    failure instanceof Error
                        ? failure
                        : new Error(t("reportProcessingFailed")),
                );
            }
        },
    });
    const submitting = useStore(form.store, (state) => state.isSubmitting);
    useEffect(() => {
        if (submitting || maxToFocus.current === null) return;
        document.getElementById(`${id}-max-${maxToFocus.current}`)?.focus();
        maxToFocus.current = null;
    }, [id, submitting]);
    return (
        <section className="space-y-5">
            <div className="space-y-1">
                <h2 className="text-xl font-semibold">
                    {t(edit ? "editReport" : "newReport")}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {edit
                        ? t("editReportInstructions")
                        : t("newReportInstructions")}
                </p>
            </div>
            {saved && (
                <div
                    className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-4"
                    aria-live="polite"
                >
                    <p className="break-all text-sm font-medium">
                        {t("uploaded", {
                            title: reportDisplayTitle(saved, language),
                        })}
                    </p>
                    <Link
                        to="/"
                        search={{ report: saved.id }}
                        className={buttonVariants({
                            variant: "outline",
                            className: "min-h-11",
                        })}
                    >
                        {t("viewReport")}
                    </Link>
                </div>
            )}
            <form
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.handleSubmit();
                }}
            >
                <form.Subscribe selector={(state) => state.isSubmitting}>
                    {(pending) => (
                        <fieldset
                            disabled={pending}
                            className="space-y-4 min-w-0"
                        >
                            <table className="w-full table-fixed text-sm">
                                <caption className="pb-2 text-left font-medium">
                                    {t("reportTitleTranslations")}
                                </caption>
                                <tbody className="[&_td]:py-2 [&_th]:py-2">
                                    {appLanguages.map((locale) => {
                                        const required =
                                            locale === defaultLanguage;
                                        const inputId = `${id}-title-${locale}`;
                                        return (
                                            <tr
                                                key={locale}
                                                className="border-t"
                                            >
                                                <th
                                                    scope="row"
                                                    className="w-28 pr-3 text-left align-top font-medium sm:w-36"
                                                >
                                                    <Label
                                                        htmlFor={inputId}
                                                        className="block pt-2"
                                                    >
                                                        <span lang={locale}>
                                                            {languages[locale]}
                                                        </span>
                                                        <span className="mt-1 block text-xs text-muted-foreground">
                                                            {t(
                                                                required
                                                                    ? "reportTitleRequired"
                                                                    : "reportTitleOptional",
                                                            )}
                                                        </span>
                                                    </Label>
                                                </th>
                                                <td>
                                                    <form.Field
                                                        name={
                                                            required
                                                                ? "title"
                                                                : `titleTranslations.${locale}`
                                                        }
                                                    >
                                                        {(field) => (
                                                            <div className="space-y-2">
                                                                <Input
                                                                    ref={
                                                                        required
                                                                            ? titleInput
                                                                            : undefined
                                                                    }
                                                                    id={inputId}
                                                                    lang={
                                                                        locale
                                                                    }
                                                                    required={
                                                                        required
                                                                    }
                                                                    className="min-h-11"
                                                                    value={
                                                                        field
                                                                            .state
                                                                            .value ??
                                                                        ""
                                                                    }
                                                                    onBlur={
                                                                        field.handleBlur
                                                                    }
                                                                    placeholder={
                                                                        required
                                                                            ? t(
                                                                                  "reportTitleExample",
                                                                              )
                                                                            : undefined
                                                                    }
                                                                    aria-invalid={
                                                                        field
                                                                            .state
                                                                            .meta
                                                                            .errors
                                                                            .length >
                                                                            0 ||
                                                                        (required &&
                                                                            error instanceof
                                                                                ApiClientError &&
                                                                            error
                                                                                .details
                                                                                .code ===
                                                                                "DUPLICATE_TITLE")
                                                                    }
                                                                    aria-describedby={`${inputId}-info`}
                                                                    onChange={(
                                                                        event,
                                                                    ) => {
                                                                        field.handleChange(
                                                                            event
                                                                                .target
                                                                                .value,
                                                                        );
                                                                        setPreview(
                                                                            null,
                                                                        );
                                                                        setError(
                                                                            null,
                                                                        );
                                                                        setSaved(
                                                                            null,
                                                                        );
                                                                    }}
                                                                />
                                                                <p
                                                                    id={`${inputId}-info`}
                                                                    className="text-sm text-muted-foreground"
                                                                >
                                                                    {t(
                                                                        required
                                                                            ? "reportTitleHelp"
                                                                            : "reportTitleTranslationHelp",
                                                                    )}
                                                                </p>
                                                                {field.state
                                                                    .meta.errors
                                                                    .length >
                                                                    0 && (
                                                                    <p
                                                                        className="text-sm text-destructive"
                                                                        role="alert"
                                                                    >
                                                                        {field.state.meta.errors
                                                                            .map(
                                                                                (
                                                                                    issue,
                                                                                ) =>
                                                                                    issue &&
                                                                                    t(
                                                                                        issue.message,
                                                                                    ),
                                                                            )
                                                                            .join(
                                                                                "、",
                                                                            )}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        )}
                                                    </form.Field>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            <div className="space-y-2">
                                <Label htmlFor={`${id}-file`}>
                                    {t(edit ? "replacementCsv" : "csvFile")}
                                </Label>
                                <Input
                                    key={fileKey}
                                    id={`${id}-file`}
                                    type="file"
                                    className="min-h-11"
                                    accept=".csv,text/csv"
                                    aria-describedby={`${id}-format`}
                                    onChange={(event) => {
                                        setFile(
                                            event.target.files?.[0] ?? null,
                                        );
                                        setDraft(null);
                                        setInvalidMax(null);
                                        setPreview(null);
                                        setError(null);
                                        setSaved(null);
                                    }}
                                />
                                <p
                                    id={`${id}-format`}
                                    className="text-sm text-muted-foreground"
                                >
                                    {t("csvHelp")}
                                </p>
                                {edit && file && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-11"
                                        onClick={() => {
                                            setFile(null);
                                            setDraft(null);
                                            setInvalidMax(null);
                                            setFileKey((key) => key + 1);
                                            setPreview(null);
                                            setError(null);
                                            titleInput.current?.focus();
                                        }}
                                    >
                                        {t("removeReplacementCsv")}
                                    </Button>
                                )}
                            </div>
                            {maxFields && (
                                <fieldset className="min-w-0 space-y-3 rounded-lg border p-4">
                                    <legend className="px-1 text-sm font-semibold">
                                        {t("subjectMaxScores", {
                                            count: maxFields.length,
                                        })}
                                    </legend>
                                    <p
                                        id={`${id}-max-help`}
                                        className="text-sm text-muted-foreground"
                                    >
                                        {t(
                                            draft
                                                ? "defaultMaxScores"
                                                : "minMaxScore",
                                        )}{" "}
                                        {t("invalidMaxScore")}
                                    </p>
                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                        {maxFields.map(
                                            ({ label, max }, index) => {
                                                const fieldId = `${id}-max-${index}`;
                                                return (
                                                    <div
                                                        key={label}
                                                        className="min-w-0 space-y-2"
                                                    >
                                                        <Label
                                                            htmlFor={fieldId}
                                                            className="break-all"
                                                        >
                                                            {label}
                                                        </Label>
                                                        <Input
                                                            id={fieldId}
                                                            inputMode="decimal"
                                                            className="min-h-11"
                                                            value={max}
                                                            aria-invalid={
                                                                invalidMax ===
                                                                index
                                                            }
                                                            aria-describedby={
                                                                invalidMax ===
                                                                index
                                                                    ? `${fieldId}-error`
                                                                    : `${id}-max-help`
                                                            }
                                                            onChange={(event) =>
                                                                changeMaxField(
                                                                    index,
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                        />
                                                        {invalidMax ===
                                                            index && (
                                                            <p
                                                                id={`${fieldId}-error`}
                                                                role="alert"
                                                                className="text-sm text-destructive"
                                                            >
                                                                {t(
                                                                    "invalidMaxScore",
                                                                )}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            },
                                        )}
                                    </div>
                                </fieldset>
                            )}
                            {preview && (
                                <div
                                    className="space-y-1 rounded-lg border bg-muted/50 p-4 text-sm"
                                    aria-live="polite"
                                >
                                    <p className="break-all font-semibold">
                                        {reportDisplayTitle(
                                            preview.data,
                                            language,
                                        )}
                                    </p>
                                    <p>
                                        {t("classroomCount", {
                                            count: preview.data.classrooms,
                                        })}
                                        {" · "}
                                        {t("studentCount", {
                                            count: preview.data.students,
                                        })}
                                        {" · "}
                                        {t("missingScores", {
                                            count: preview.data.missing,
                                        })}
                                    </p>
                                </div>
                            )}
                            {error && <RequestError error={error} />}
                            {error instanceof ApiClientError &&
                                error.status === 401 && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-11"
                                        onClick={() => void auth.refetch()}
                                    >
                                        {t("refreshSession")}
                                    </Button>
                                )}
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="submit"
                                    className="min-h-11"
                                    disabled={pending || cooldown > 0}
                                >
                                    {cooldown > 0
                                        ? t("retryIn", { count: cooldown })
                                        : pending
                                          ? preview || (edit && !file)
                                              ? t("saving")
                                              : t("checking")
                                          : preview
                                            ? edit
                                                ? t("confirmReplaceScores")
                                                : t("confirmSaveReport")
                                            : edit && !file
                                              ? t("saveChanges")
                                              : draft
                                                ? t("previewScores")
                                                : t("readCsvSubjects")}
                                </Button>
                                {edit && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-11"
                                        onClick={edit.onCancel}
                                    >
                                        {t("cancelEdit")}
                                    </Button>
                                )}
                            </div>
                        </fieldset>
                    )}
                </form.Subscribe>
            </form>
        </section>
    );
}
