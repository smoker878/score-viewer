import { FileDown } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import { Label } from "#/components/ui/label";
import { defaultLanguage, isLanguage, useAppTranslation } from "#/lib/i18n";
import type { ScoreSubject } from "#/shared/score-subjects";

import type { ScoreEntry } from "../api";
import { FilterOption, toggleOption } from "../filters";
import type { PdfRank, PdfRequest, PdfResult, PdfSort } from "./report-options";
import { pdfMetrics, pdfRankColumns } from "./report-options";

function showPdf(preview: Window, bytes: ArrayBuffer) {
    const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/pdf" }),
    );
    try {
        preview.location.replace(url);
    } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
    }
    // Keep the PDF available for the viewer until the preview tab closes.
    const timer = window.setInterval(() => {
        if (!preview.closed) return;
        URL.revokeObjectURL(url);
        window.clearInterval(timer);
    }, 1_000);
}

export function ReportExport({
    title,
    rows,
    classes,
    subjects,
    disabled = false,
}: {
    title: string;
    rows: ScoreEntry[];
    classes: string[];
    subjects: ScoreSubject[];
    disabled?: boolean;
}) {
    const { t, language: currentLanguage } = useAppTranslation();
    const language = isLanguage(currentLanguage)
        ? currentLanguage
        : defaultLanguage;
    const id = useId();
    const metrics = pdfMetrics(subjects, t);
    const rankColumns = pdfRankColumns(subjects, t);
    const [kind, setKind] = useState<PdfRequest["scope"]["kind"]>("grade");
    const [classroom, setClassroom] = useState("");
    const [metricIndexes, setMetricIndexes] = useState(() =>
        metrics.map(({ index }) => index),
    );
    const [ranks, setRanks] = useState<PdfRank[]>(
        rankColumns.map(({ key }) => key),
    );
    const [sort, setSort] = useState<PdfSort>("seat");
    const [status, setStatus] = useState<
        "idle" | "running" | "blocked" | "closed" | "failed" | "done"
    >("idle");
    const cancelPending = useRef<(() => void) | null>(null);
    const busy = status === "running";
    const selectedClass = classes.includes(classroom) ? classroom : "";
    const scope =
        kind === "grade"
            ? ({ kind } as const)
            : ({ kind, classroom: selectedClass } as const);
    const count =
        kind === "grade"
            ? rows.length
            : rows.filter((row) => row.classroom === selectedClass).length;
    const problem = disabled
        ? t("loadingSubjectTranslations")
        : kind === "class" && !selectedClass
          ? t("selectClassFirst")
          : !count
            ? t("noScoresToExport")
            : !metrics.some(({ index }) => metricIndexes.includes(index))
              ? t("selectMetric")
              : undefined;

    useEffect(
        () => () => {
            cancelPending.current?.();
        },
        [],
    );

    function generate() {
        if (cancelPending.current || problem) return;
        // Open during the submit gesture; the Worker finishes asynchronously.
        const preview = window.open("about:blank", "_blank");
        if (!preview) {
            setStatus("blocked");
            return;
        }
        try {
            preview.opener = null;
            preview.document.documentElement.lang = language;
            preview.document.title = t("generatingPdf");
            preview.document.body.textContent = t("generatingPdf");
            setStatus("running");
            const worker = new Worker(
                new URL("./report.worker.ts", import.meta.url),
                { type: "module" },
            );
            const cancel = () => {
                if (finish()) preview.close();
            };
            function finish() {
                if (cancelPending.current !== cancel) return false;
                worker.terminate();
                cancelPending.current = null;
                return true;
            }
            const fail = () => {
                if (!finish()) return;
                preview.close();
                setStatus("failed");
            };
            cancelPending.current = cancel;
            worker.onerror = fail;
            worker.onmessageerror = fail;
            worker.onmessage = ({ data }: MessageEvent<PdfResult>) => {
                if ("failed" in data) {
                    fail();
                    return;
                }
                if (!finish()) return;
                if (preview.closed) {
                    setStatus("closed");
                    return;
                }
                try {
                    showPdf(preview, data.bytes);
                    setStatus("done");
                } catch {
                    preview.close();
                    setStatus("failed");
                }
            };
            worker.postMessage({
                language,
                title,
                rows,
                subjects,
                scope,
                metricIndexes,
                ranks,
                sort,
            } satisfies PdfRequest);
        } catch {
            if (cancelPending.current) cancelPending.current();
            else preview.close();
            setStatus("failed");
        }
    }

    return (
        <Dialog.Root
            onOpenChange={(open) => {
                if (open) return;
                cancelPending.current?.();
                setStatus("idle");
            }}
        >
            <Dialog.Trigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    disabled={disabled}
                >
                    <FileDown aria-hidden /> {t("exportPdf")}
                </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
                <Dialog.Content
                    className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-5 overflow-auto rounded-xl border bg-popover p-5 text-popover-foreground shadow-lg sm:p-6"
                    onPointerDownOutside={(event) => {
                        if (busy) event.preventDefault();
                    }}
                >
                    <div className="space-y-1">
                        <Dialog.Title className="text-lg font-semibold">
                            {t("exportPdfTitle")}
                        </Dialog.Title>
                        <Dialog.Description className="text-sm text-muted-foreground">
                            {t("pdfInstructions")}
                        </Dialog.Description>
                    </div>
                    <form
                        className="space-y-5"
                        onSubmit={(event) => {
                            event.preventDefault();
                            generate();
                        }}
                        onChange={() => {
                            if (!busy) setStatus("idle");
                        }}
                    >
                        <fieldset disabled={busy} className="space-y-2">
                            <legend className="text-sm font-semibold">
                                {t("pdfScope")}
                            </legend>
                            <div className="flex flex-wrap gap-2">
                                {(["grade", "class"] as const).map((value) => (
                                    <Label
                                        key={value}
                                        className="min-h-11 gap-2 rounded-md border px-3 has-checked:border-primary/50 has-checked:bg-primary/5"
                                    >
                                        <input
                                            type="radio"
                                            name={`${id}-scope`}
                                            value={value}
                                            className="accent-primary"
                                            checked={kind === value}
                                            onChange={() => setKind(value)}
                                        />
                                        {t(
                                            value === "grade"
                                                ? "wholeGrade"
                                                : "classroom",
                                        )}
                                    </Label>
                                ))}
                            </div>
                            {kind === "class" && (
                                <div className="space-y-2">
                                    <Label htmlFor={`${id}-class`}>
                                        {t("chooseClass")}
                                    </Label>
                                    <select
                                        id={`${id}-class`}
                                        className="min-h-11 w-full rounded-md border bg-background px-3 text-sm"
                                        value={selectedClass}
                                        onChange={(event) =>
                                            setClassroom(event.target.value)
                                        }
                                        required
                                    >
                                        <option value="">
                                            {t("selectClass")}
                                        </option>
                                        {classes.map((name) => (
                                            <option key={name} value={name}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </fieldset>
                        <fieldset disabled={busy} className="space-y-2">
                            <legend className="text-sm font-semibold">
                                {t("pdfFields")}
                            </legend>
                            <div className="flex flex-wrap gap-2">
                                {metrics.map(({ index, label }) => (
                                    <FilterOption
                                        key={index}
                                        checked={metricIndexes.includes(index)}
                                        onChange={(checked) => {
                                            setMetricIndexes((previous) =>
                                                toggleOption(
                                                    previous,
                                                    index,
                                                    checked,
                                                ),
                                            );
                                            setStatus("idle");
                                        }}
                                    >
                                        {label}
                                    </FilterOption>
                                ))}
                                {rankColumns.map(({ key, label }) => (
                                    <FilterOption
                                        key={key}
                                        checked={ranks.includes(key)}
                                        onChange={(checked) => {
                                            setRanks((previous) =>
                                                toggleOption(
                                                    previous,
                                                    key,
                                                    checked,
                                                ),
                                            );
                                            setStatus("idle");
                                        }}
                                    >
                                        {label}
                                    </FilterOption>
                                ))}
                            </div>
                        </fieldset>
                        <fieldset disabled={busy} className="space-y-2">
                            <legend className="text-sm font-semibold">
                                {t("sort")}
                            </legend>
                            <div className="flex flex-wrap gap-2">
                                {(["seat", "total"] as const).map((value) => (
                                    <Label
                                        key={value}
                                        className="min-h-11 gap-2 rounded-md border px-3 has-checked:border-primary/50 has-checked:bg-primary/5"
                                    >
                                        <input
                                            type="radio"
                                            name={`${id}-sort`}
                                            value={value}
                                            className="accent-primary"
                                            checked={sort === value}
                                            onChange={() => setSort(value)}
                                        />
                                        {t(
                                            value === "seat"
                                                ? "sortBySeat"
                                                : "sortByScore",
                                        )}
                                    </Label>
                                ))}
                            </div>
                        </fieldset>
                        <output className="block text-sm text-muted-foreground">
                            {busy
                                ? t("pdfInProgress")
                                : status === "done"
                                  ? t("pdfOpened")
                                  : (problem ??
                                    t("pdfStudentCount", { count }))}
                        </output>
                        {(status === "failed" ||
                            status === "blocked" ||
                            status === "closed") && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {status === "blocked"
                                    ? t("pdfBlocked")
                                    : status === "closed"
                                      ? t("pdfTabClosed")
                                      : t("pdfFailed")}
                            </p>
                        )}
                        <div className="flex flex-wrap justify-end gap-2">
                            <Dialog.Close asChild>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="min-h-11"
                                >
                                    {t(busy ? "cancelPdf" : "close")}
                                </Button>
                            </Dialog.Close>
                            <Button
                                type="submit"
                                disabled={busy || !!problem}
                                className="min-h-11"
                            >
                                {t(busy ? "generatingPdf" : "generatePdf")}
                            </Button>
                        </div>
                    </form>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
