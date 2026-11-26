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
    .max(250, "標題最多 250 字")
    .refine(
        (title) => title.split("/").every((segment) => segment.trim()),
        "標題與每一層名稱都不可空白",
    );
type Preview = Awaited<ReturnType<typeof previewReport>>;

type EditOptions = {
    report: ReportItem;
    onCancel: () => void;
    onSaved: (report: ReportItem) => Promise<void>;
};

export function ReportForm({ edit }: { edit?: EditOptions }) {
    const id = useId();
    const titleInput = useRef<HTMLInputElement>(null);
    const maxToFocus = useRef<number | null>(null);
    const client = useQueryClient();
    const auth = useAuth();
    const [error, setError] = useState<Error | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [draft, setDraft] = useState<{
        csv: string;
        fields: { label: string; max: string }[];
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
    useEffect(() => {
        titleInput.current?.focus();
    }, []);
    const form = useForm({
        defaultValues: { title: edit?.report.title ?? "" },
        validators: { onSubmit: z.object({ title: titleSchema }) },
        onSubmit: async ({ value }) => {
            setError(null);
            setSaved(null);
            const title = value.title
                .split("/")
                .map((part) => part.trim())
                .join("/");
            const changedTitle =
                title === edit?.report.title ? undefined : title;
            try {
                if (edit && (!file || preview)) {
                    if (!preview && changedTitle === undefined) {
                        edit.onCancel();
                        return;
                    }
                    const report = await updateReport(
                        edit.report.id,
                        preview
                            ? {
                                  title: changedTitle,
                                  csv: preview.csv,
                                  subjects: preview.subjects,
                              }
                            : { title },
                    );
                    await edit.onSaved(report);
                    return;
                }
                if (!file) {
                    setError(new Error("請選擇 CSV 檔案"));
                    return;
                }
                if (preview) {
                    const report = await saveReport({
                        title: preview.data.title,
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
                        throw new Error(
                            "單次請求上限是 1 MB，請選擇較小的 CSV",
                        );
                    let csv: string;
                    try {
                        csv = new TextDecoder("utf-8", { fatal: true }).decode(
                            await file.arrayBuffer(),
                        );
                    } catch {
                        throw new Error(
                            "無法讀取 CSV。請將檔案另存為 UTF-8 CSV 再試一次。",
                        );
                    }
                    const { labels } = readScoreCsv(csv);
                    maxToFocus.current = 0;
                    setDraft({
                        csv,
                        fields: labels.map((label) => ({ label, max: "" })),
                    });
                    return;
                }
                const { csv, fields } = draft;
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
                const subjects = fields.map(({ label, max }) => ({
                    label,
                    max: Number(max),
                }));
                const data = edit
                    ? await previewReplacement(edit.report.id, {
                          title: changedTitle,
                          csv,
                          subjects,
                      })
                    : await previewReport({ title, csv, subjects });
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
                        : new Error("處理成績單失敗，請重試"),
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
                    {edit ? "修改成績單" : "新增成績單"}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {edit
                        ? "可以只改標題。若選擇新版 CSV，確認後會取代全部學生明細。"
                        : "選擇全年級的 UTF-8 CSV，確認後才會儲存。"}
                </p>
            </div>
            {saved && (
                <div
                    className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-4"
                    aria-live="polite"
                >
                    <p className="break-all text-sm font-medium">
                        已上傳：{saved.title}
                    </p>
                    <Link
                        to="/"
                        search={{ report: saved.id }}
                        className={buttonVariants({
                            variant: "outline",
                            className: "min-h-11",
                        })}
                    >
                        查看成績單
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
                            <form.Field name="title">
                                {(field) => (
                                    <div className="space-y-2">
                                        <Label htmlFor={`${id}-title`}>
                                            標題
                                        </Label>
                                        <Input
                                            ref={titleInput}
                                            id={`${id}-title`}
                                            className="min-h-11"
                                            value={field.state.value}
                                            onBlur={field.handleBlur}
                                            placeholder="115年上學期/第一次段考/二年級"
                                            aria-invalid={
                                                field.state.meta.errors.length >
                                                    0 ||
                                                (error instanceof
                                                    ApiClientError &&
                                                    error.details.code ===
                                                        "DUPLICATE_TITLE")
                                            }
                                            aria-describedby={`${id}-title-info`}
                                            onChange={(event) => {
                                                field.handleChange(
                                                    event.target.value,
                                                );
                                                setPreview(null);
                                                setError(null);
                                                setSaved(null);
                                            }}
                                        />
                                        <p
                                            id={`${id}-title-info`}
                                            className="text-sm text-muted-foreground"
                                        >
                                            用 / 分隔層級，完整標題不可重複。
                                        </p>
                                        {field.state.meta.errors.length > 0 && (
                                            <p
                                                className="text-sm text-destructive"
                                                role="alert"
                                            >
                                                {field.state.meta.errors
                                                    .map(
                                                        (issue) =>
                                                            issue?.message,
                                                    )
                                                    .join("、")}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </form.Field>
                            <div className="space-y-2">
                                <Label htmlFor={`${id}-file`}>
                                    {edit
                                        ? "新版 CSV 檔案（選填）"
                                        : "CSV 檔案"}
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
                                    必須包含班級、座號、姓名。其餘欄位為科目，名稱最多
                                    60 字，不可空白或重複。缺分按 0 計。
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
                                        移除新版 CSV
                                    </Button>
                                )}
                            </div>
                            {draft && (
                                <fieldset className="min-w-0 space-y-3 rounded-lg border p-4">
                                    <legend className="px-1 text-sm font-semibold">
                                        科目滿分（{draft.fields.length} 科）
                                    </legend>
                                    <p
                                        id={`${id}-max-help`}
                                        className="text-sm text-muted-foreground"
                                    >
                                        請填寫每一科的滿分。滿分須大於
                                        0，最多兩位小數。
                                    </p>
                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                        {draft.fields.map(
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
                                                            onChange={(
                                                                event,
                                                            ) => {
                                                                const value =
                                                                    event.target
                                                                        .value;
                                                                setDraft({
                                                                    ...draft,
                                                                    fields: draft.fields.map(
                                                                        (
                                                                            field,
                                                                            position,
                                                                        ) =>
                                                                            position ===
                                                                            index
                                                                                ? {
                                                                                      ...field,
                                                                                      max: value,
                                                                                  }
                                                                                : field,
                                                                    ),
                                                                });
                                                                setInvalidMax(
                                                                    null,
                                                                );
                                                                setPreview(
                                                                    null,
                                                                );
                                                                setError(null);
                                                            }}
                                                        />
                                                        {invalidMax ===
                                                            index && (
                                                            <p
                                                                id={`${fieldId}-error`}
                                                                role="alert"
                                                                className="text-sm text-destructive"
                                                            >
                                                                請輸入大於 0
                                                                的滿分，最多兩位小數。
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
                                        {preview.data.title}
                                    </p>
                                    <p>
                                        {preview.data.classrooms} 個班級 ·{" "}
                                        {preview.data.students} 位學生 ·{" "}
                                        {preview.data.missing} 個空白成績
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
                                        重新確認登入
                                    </Button>
                                )}
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="submit"
                                    className="min-h-11"
                                    disabled={pending || cooldown > 0}
                                >
                                    {cooldown > 0
                                        ? `${cooldown} 秒後可重試`
                                        : pending
                                          ? preview || (edit && !file)
                                              ? "儲存中…"
                                              : "檢查中…"
                                          : preview
                                            ? edit
                                                ? "確認取代成績"
                                                : "確認儲存成績單"
                                            : edit && !file
                                              ? "儲存標題"
                                              : draft
                                                ? "檢查成績並預覽"
                                                : "讀取 CSV 科目"}
                                </Button>
                                {edit && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-11"
                                        onClick={edit.onCancel}
                                    >
                                        取消修改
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
