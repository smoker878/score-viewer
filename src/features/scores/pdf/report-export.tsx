import { FileDown } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import { Label } from "#/components/ui/label";

import type { ScoreEntry } from "../api";
import { FilterOption, toggleOption } from "../filters";
import type { PdfRank, PdfRequest, PdfResult, PdfSort } from "./report-options";
import { pdfMetrics, pdfRankColumns, pdfScopeLabel } from "./report-options";

function downloadPdf(bytes: ArrayBuffer, filename: string) {
    const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/pdf" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename.replace(/[/\\?%*:|"<>\s]/g, "－")}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function ReportExport({
    title,
    rows,
    classes,
}: {
    title: string;
    rows: ScoreEntry[];
    classes: string[];
}) {
    const id = useId();
    const [kind, setKind] = useState<PdfRequest["scope"]["kind"]>("grade");
    const [classroom, setClassroom] = useState("");
    const [metricIndexes, setMetricIndexes] = useState(
        pdfMetrics.map(({ index }) => index),
    );
    const [ranks, setRanks] = useState<PdfRank[]>(
        pdfRankColumns.map(({ key }) => key),
    );
    const [sort, setSort] = useState<PdfSort>("seat");
    const [status, setStatus] = useState<
        "idle" | "running" | "failed" | "done"
    >("idle");
    const running = useRef<Worker | null>(null);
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
              : !metricIndexes.length
                ? "請至少勾選一個科目或總成績。"
                : undefined;

    useEffect(
        () => () => {
            running.current?.terminate();
            running.current = null;
        },
        [],
    );

    function generate() {
        if (running.current || problem) return;
        setStatus("running");
        try {
            const worker = new Worker(
                new URL("./report.worker.ts", import.meta.url),
                { type: "module" },
            );
            running.current = worker;
            function finish() {
                if (running.current !== worker) return false;
                worker.terminate();
                running.current = null;
                return true;
            }
            function fail() {
                if (finish()) setStatus("failed");
            }
            worker.onerror = fail;
            worker.onmessageerror = fail;
            worker.onmessage = ({ data }: MessageEvent<PdfResult>) => {
                if (!finish()) return;
                if ("failed" in data) {
                    setStatus("failed");
                    return;
                }
                try {
                    downloadPdf(
                        data.bytes,
                        `${title}－${pdfScopeLabel(scope)}`,
                    );
                    setStatus("done");
                } catch {
                    setStatus("failed");
                }
            };
            worker.postMessage({
                title,
                rows,
                scope,
                metricIndexes,
                ranks,
                sort,
            } satisfies PdfRequest);
        } catch {
            running.current?.terminate();
            running.current = null;
            setStatus("failed");
        }
    }

    return (
        <Dialog.Root
            onOpenChange={(open) => {
                if (open) return;
                running.current?.terminate();
                running.current = null;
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
                    className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-5 overflow-auto rounded-xl border bg-background p-5 shadow-lg sm:p-6"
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
                            包含所選範圍的箱型圖與完整成績表，不受畫面搜尋或分頁影響。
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
                                {pdfMetrics.map(({ index, label }) => (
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
                                {pdfRankColumns.map(({ key, label }) => (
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
                                  ? "已送出 PDF 下載。"
                                  : (problem ??
                                    `將匯出 ${count.toLocaleString("zh-TW")} 位學生的成績。`)}
                        </output>
                        {status === "failed" && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                無法產生 PDF，請再試一次。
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
                                {busy
                                    ? "產生中…"
                                    : status === "failed"
                                      ? "重試下載"
                                      : "下載 PDF"}
                            </Button>
                        </div>
                    </form>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
