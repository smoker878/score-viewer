import { barX, defineChart } from "@tanstack/charts";
import { boxRows, boxX } from "@tanstack/charts/box";
import { Chart } from "@tanstack/charts/react";
import { ruleX } from "@tanstack/charts/rule";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "#/components/ui/select";
import { subjects, total } from "#/shared/score-subjects";

import type { ScoreEntry } from "./api";
import { FilterOption, toggleOption } from "./filters";
import {
    formatScore,
    missingOf,
    scoreBuckets,
    scoreOf,
    summarize,
} from "./view-model";

const metrics = [
    ...subjects.map((subject, index) => ({ ...subject, index })),
    { ...total, index: -1 },
];
const fill = "var(--score-chart-fill)";
const stroke = "var(--score-chart-stroke)";
const referenceColor = "var(--score-chart-reference)";
type Series = { label: string; rows: ScoreEntry[]; index: number };
type Bar = { label: string; value: number };

function BoxPanel({
    title,
    max,
    series,
}: {
    title: string;
    max: number;
    series: Series[];
}) {
    const points = series.flatMap(({ label, rows, index }) =>
        rows.map((row) => ({
            label,
            value: scoreOf(row, index),
            missing: missingOf(row, index),
        })),
    );
    const definition = defineChart({
        marks: [
            boxX(points, { x: "value", y: "label", fill, stroke, inset: 4 }),
        ],
        scales: {
            x: { scale: scaleLinear, domain: [0, max], grid: true },
            y: { scale: () => scaleBand<string>().padding(0.35) },
        },
    });
    const summaries = boxRows(points, { category: "label", value: "value" });
    return (
        <div className="min-w-0 rounded-lg border bg-card p-3 sm:p-4">
            <h3 className="mb-2 text-sm font-semibold">{title}</h3>
            <Chart
                definition={definition}
                height={Math.max(138, series.length * 34 + 54)}
                ariaLabel={`${title}箱型圖`}
            />
            <details className="text-sm">
                <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground">
                    查看箱型圖數值
                </summary>
                <ul className="space-y-2 py-2">
                    {summaries
                        .filter((item) => item.kind === "summary")
                        .map((item) => (
                            <li
                                key={item.category}
                                className="rounded-md bg-muted/55 px-3 py-2"
                            >
                                <strong>{item.category}</strong>：中位數{" "}
                                {formatScore(item.median)}，中間 50%{" "}
                                {formatScore(item.q1)}–{formatScore(item.q3)}，
                                鬚端 {formatScore(item.whiskerLow)}–
                                {formatScore(item.whiskerHigh)} · {item.count}{" "}
                                人（缺分{" "}
                                {
                                    points.filter(
                                        (point) =>
                                            point.label === item.category &&
                                            point.missing,
                                    ).length
                                }{" "}
                                人）
                            </li>
                        ))}
                </ul>
            </details>
        </div>
    );
}

function Bars({
    title,
    data,
    max,
    reference,
    unit,
}: {
    title: string;
    data: Bar[];
    max?: number;
    reference?: number;
    unit: string;
}) {
    const bars = barX(data, { x: "value", y: "label", fill: stroke });
    const definition = defineChart({
        marks:
            reference === undefined
                ? [bars]
                : [
                      bars,
                      ruleX([reference], {
                          stroke: referenceColor,
                          strokeWidth: 2,
                      }),
                  ],
        scales: {
            x: {
                scale: scaleLinear,
                domain: [
                    0,
                    max ?? Math.max(1, ...data.map((item) => item.value)),
                ],
                grid: true,
            },
            y: { scale: () => scaleBand<string>().padding(0.34) },
        },
    });
    return (
        <section className="min-w-0 rounded-lg border bg-card p-3 sm:p-4">
            <h3 className="text-sm font-semibold">{title}</h3>
            {reference !== undefined && (
                <p className="mt-1 text-sm text-muted-foreground">
                    參考線：全年級平均 {formatScore(reference)} {unit}
                </p>
            )}
            <Chart
                definition={definition}
                height={Math.max(140, data.length * 29 + 52)}
                ariaLabel={`${title}（${unit}）`}
            />
            <details className="text-sm">
                <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground">
                    查看數值
                </summary>
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                    {data.map(({ label, value }) => (
                        <div key={label} className="contents">
                            <dt>{label}</dt>
                            <dd className="text-right tabular-nums">
                                {formatScore(value)} {unit}
                            </dd>
                        </div>
                    ))}
                </dl>
            </details>
        </section>
    );
}

export function ScoreCharts({
    rows,
    allRows,
    selectedClasses,
}: {
    rows: ScoreEntry[];
    allRows: ScoreEntry[];
    selectedClasses: string[];
}) {
    const [selected, setSelected] = useState([0, 1, 2, 3, 4]);
    const [split, setSplit] = useState(false);
    const [focus, setFocus] = useState("0");
    const byClass = selectedClasses.map((name) => ({
        label: `${name} 班`,
        rows: rows.filter((row) => row.classroom === name),
    }));
    const metric =
        metrics.find(({ index }) => String(index) === focus) ?? metrics[0];
    const chosen = metrics.filter(({ index }) => selected.includes(index));
    const percentMetrics = chosen.filter(({ max }) => max === 100);
    const otherMetrics = chosen.filter(({ max }) => max !== 100);
    const scope =
        rows.length === allRows.length
            ? "全年級"
            : selectedClasses.length === 1
              ? `${selectedClasses[0]} 班`
              : "所選班級";
    const values = rows.map((row) => scoreOf(row, metric.index));
    const distribution =
        metric.max === 6
            ? Array.from({ length: 7 }, (_, value) => ({
                  label: String(value),
                  value: values.filter((score) => score === value).length,
              }))
            : scoreBuckets(values, metric.max, metric.index === -1 ? 50 : 10);
    return (
        <div className="space-y-8">
            <section aria-labelledby="box-title" className="space-y-4">
                <div>
                    <h2 id="box-title" className="text-xl font-semibold">
                        箱型圖
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        比較中位數、中間 50% 的分布與離群值。缺分以 0 計入。
                    </p>
                </div>
                <fieldset className="space-y-2">
                    <legend className="text-sm font-semibold">比較科目</legend>
                    <div className="flex flex-wrap gap-2">
                        {metrics.map(({ index, label }) => (
                            <FilterOption
                                key={index}
                                checked={selected.includes(index)}
                                onChange={(value) =>
                                    setSelected(
                                        toggleOption(selected, index, value),
                                    )
                                }
                            >
                                {label}
                            </FilterOption>
                        ))}
                    </div>
                </fieldset>
                <fieldset
                    className="flex flex-wrap gap-2"
                    aria-label="箱型圖分組"
                >
                    <Button
                        variant={!split ? "default" : "outline"}
                        className="min-h-11"
                        aria-pressed={!split}
                        onClick={() => setSplit(false)}
                    >
                        合併所選班級
                    </Button>
                    <Button
                        variant={split ? "default" : "outline"}
                        className="min-h-11"
                        aria-pressed={split}
                        onClick={() => setSplit(true)}
                    >
                        按班級拆開
                    </Button>
                </fieldset>
                {!rows.length || !chosen.length ? (
                    <p
                        className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground"
                        aria-live="polite"
                    >
                        {!rows.length
                            ? "請勾選至少一個班級。"
                            : "請勾選至少一個科目或總成績。"}
                    </p>
                ) : split ? (
                    <div className="grid gap-3 xl:grid-cols-2">
                        {chosen.map(({ label, index, max }) => (
                            <BoxPanel
                                key={index}
                                title={label}
                                max={max}
                                series={[
                                    ...byClass,
                                    { label: "全年級", rows: allRows },
                                ].map((item) => ({ ...item, index }))}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="space-y-3">
                        {!!percentMetrics.length && (
                            <BoxPanel
                                title={`${scope} · 百分制科目`}
                                max={100}
                                series={percentMetrics.map(
                                    ({ label, index }) => ({
                                        label,
                                        rows,
                                        index,
                                    }),
                                )}
                            />
                        )}
                        {otherMetrics.map(({ label, index, max }) => (
                            <BoxPanel
                                key={index}
                                title={`${scope} · ${label}`}
                                max={max}
                                series={[{ label, rows, index }]}
                            />
                        ))}
                    </div>
                )}
            </section>
            {!!rows.length && (
                <>
                    <section
                        className="space-y-3"
                        aria-labelledby="summary-title"
                    >
                        <h2
                            id="summary-title"
                            className="text-xl font-semibold"
                        >
                            各科概況
                        </h2>
                        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                            {metrics.map(({ label, index }) => {
                                const stats = summarize(rows, index);
                                return (
                                    <div
                                        key={index}
                                        className="rounded-lg border bg-card p-3"
                                    >
                                        <dt className="text-sm font-medium">
                                            {label}平均
                                        </dt>
                                        <dd className="mt-1 text-xl font-semibold tabular-nums">
                                            {formatScore(stats.average)}
                                        </dd>
                                        <dd className="mt-1 text-sm text-muted-foreground">
                                            有分 {stats.valid} · 缺分{" "}
                                            {stats.missing}
                                        </dd>
                                    </div>
                                );
                            })}
                        </dl>
                    </section>
                    <section
                        className="space-y-3"
                        aria-labelledby="detail-title"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2
                                id="detail-title"
                                className="text-xl font-semibold"
                            >
                                單科與總成績細看
                            </h2>
                            <Select value={focus} onValueChange={setFocus}>
                                <SelectTrigger
                                    aria-label="分析科目"
                                    className="min-h-11 w-36"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {metrics.map(({ label, index }) => (
                                        <SelectItem
                                            key={index}
                                            value={String(index)}
                                        >
                                            {label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-3 xl:grid-cols-2">
                            <Bars
                                title={`${metric.label} · 班級平均`}
                                max={metric.max}
                                unit={metric.max === 6 ? "級分" : "分"}
                                data={byClass.map(({ label, rows }) => ({
                                    label,
                                    value: summarize(rows, metric.index)
                                        .average,
                                }))}
                                reference={
                                    summarize(allRows, metric.index).average
                                }
                            />
                            <Bars
                                title={`${metric.label} · 分數分布`}
                                data={distribution}
                                unit="人"
                            />
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
