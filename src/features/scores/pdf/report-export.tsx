import { FileDown } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import { Label } from "#/components/ui/label";
import type { ScoreSubject } from "#/shared/score-subjects";
import { scoreMetrics } from "#/shared/score-subjects";

import type { ScoreEntry } from "../api";
import { FilterOption, toggleOption } from "../filters";
import type { PdfRank, PdfRequest, PdfResult, PdfSort } from "./report-options";
import { pdfRankColumns } from "./report-options";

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
}: {
    title: string;
    rows: ScoreEntry[];
    classes: string[];
    subjects: ScoreSubject[];
}) {
    const id = useId();
    const metrics = scoreMetrics(subjects);
    const rankColumns = pdfRankColumns(subjects);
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
    const problem =
        kind === "class" && !selectedClass
            ? "請先選擇班級。"
            : !count
              ? "這個範圍沒有可匯出的成績。"
              : !metrics.some(({ index }) => metricIndexes.includes(index))
                ? "請至少勾選一個科目或總成績。"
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
            preview.document.documentElement.lang = "zh-Hant";
            preview.document.title = "正在產生 PDF…";
            preview.document.body.textContent = "正在產生 PDF…";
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
                <Button type="button" variant="outline" className="min-h-11">
                    <FileDown aria-hidden /> 匯出 PDF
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
                            匯出 PDF 成績單
                        </Dialog.Title>
                        <Dialog.Description className="text-sm text-muted-foreground">
                            PDF
                            包含所選範圍的箱型圖與完整成績表，不受畫面搜尋或分頁影響。產生後會在新分頁開啟。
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
                                匯出範圍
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
                                        {value === "grade" ? "全年級" : "班級"}
                                    </Label>
                                ))}
                            </div>
                            {kind === "class" && (
                                <div className="space-y-2">
                                    <Label htmlFor={`${id}-class`}>
                                        選擇班級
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
                                        <option value="">請選擇班級</option>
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
                                匯出項目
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
                                排序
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
                                        {value === "seat"
                                            ? "座號由小到大"
                                            : "總成績由高到低"}
                                    </Label>
                                ))}
                            </div>
                        </fieldset>
                        <output className="block text-sm text-muted-foreground">
                            {busy
                                ? "正在產生 PDF，資料較多時可能需要一些時間…"
                                : status === "done"
                                  ? "已在新分頁開啟 PDF。"
                                  : (problem ??
                                    `將匯出 ${count.toLocaleString("zh-TW")} 位學生的成績。`)}
                        </output>
                        {(status === "failed" ||
                            status === "blocked" ||
                            status === "closed") && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {status === "blocked"
                                    ? "瀏覽器封鎖了新分頁，請允許本站開啟彈出式視窗後再試一次。"
                                    : status === "closed"
                                      ? "預覽分頁已關閉，請重新產生 PDF。"
                                      : "無法產生 PDF，請再試一次。"}
                            </p>
                        )}
                        <div className="flex flex-wrap justify-end gap-2">
                            <Dialog.Close asChild>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="min-h-11"
                                >
                                    {busy ? "取消產生" : "關閉"}
                                </Button>
                            </Dialog.Close>
                            <Button
                                type="submit"
                                disabled={busy || !!problem}
                                className="min-h-11"
                            >
                                {busy ? "產生中…" : "產生PDF"}
                            </Button>
                        </div>
                    </form>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
