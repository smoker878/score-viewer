import { barX, defineChart, lineX } from "@tanstack/charts";
import { boxRows, boxX } from "@tanstack/charts/box";
import { decorative } from "@tanstack/charts/mark/decorative";
import { ruleX } from "@tanstack/charts/rule";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { text } from "@tanstack/charts/text";
import { memo, useMemo, useState } from "react";

import { Button } from "#/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "#/components/ui/select";
import type { ScoreSubject } from "#/shared/score-subjects";
import { scoreMetrics } from "#/shared/score-subjects";

import type { ScoreEntry } from "./api";
import { FilterOption, toggleOption } from "./filters";
import {
    inspectScoreMark,
    ScoreChart,
    scoreChartInteraction,
    scoreTooltip,
} from "./score-chart-interaction";
import {
    formatScore,
    scoreBuckets,
    scoreOf,
    summarize,
    withNormalExpectedCounts,
} from "./view-model";

const fill = "var(--score-chart-fill)";
const stroke = "var(--score-chart-stroke)";
const referenceColor = "var(--score-chart-reference)";
const averageColor = "var(--score-chart-average)";
type Series = { label: string; rows: ScoreEntry[]; index: number };
type Bar = { label: string; value: number; expected?: number };

function BoxPanel({
    title,
    max,
    series,
}: {
    title: string;
    max: number;
    series: Series[];
}) {
    const stats = new Map<
        string,
        { lowest: number; highest: number; average: number }
    >();
    const points = series.flatMap(({ label, rows, index }) => {
        let lowest = Infinity;
        let highest = -Infinity;
        let sum = 0;
        const observations = rows.map((row) => {
            const value = scoreOf(row, index);
            lowest = Math.min(lowest, value);
            highest = Math.max(highest, value);
            sum += value;
            return { key: `${label}:${row.id}`, label, value };
        });
        if (observations.length) {
            stats.set(label, { lowest, highest, average: sum / rows.length });
        }
        return observations;
    });
    const summaries = boxRows(points, {
        category: "label",
        value: "value",
    }).flatMap((item) => {
        const values = stats.get(item.category);
        if (item.kind !== "summary" || !values) return [];
        return [
            {
                category: item.category,
                average: values.average,
                rows: [
                    { label: "最高", value: formatScore(values.highest) },
                    { label: "最低", value: formatScore(values.lowest) },
                    { label: "平均", value: formatScore(values.average) },
                    { label: "中位數", value: formatScore(item.median) },
                    {
                        label: "中間 50%",
                        value: `${formatScore(item.q1)}–${formatScore(item.q3)}`,
                    },
                    { label: "人數", value: `${item.count} 人` },
                ],
            },
        ];
    });
    const byCategory = new Map(summaries.map((item) => [item.category, item]));
    const definition = defineChart({
        ...scoreChartInteraction,
        marks: [
            inspectScoreMark(
                boxX(points, {
                    x: "value",
                    y: "label",
                    key: "key",
                    fill,
                    stroke,
                    inset: 4,
                }),
                "box",
            ),
            text(summaries, {
                x: "average",
                y: "category",
                key: "category",
                text: () => "▲",
                dy: 12,
                fontSize: 11,
                fill: averageColor,
            }),
        ],
        scales: {
            x: { scale: scaleLinear().domain([0, max]), grid: true },
            y: { scale: () => scaleBand<string>().padding(0.35) },
        },
        tooltip: {
            ...scoreTooltip,
            content: ([primaryPoint]) => {
                const item =
                    primaryPoint && byCategory.get(primaryPoint.yValue);
                return { title: item?.category, rows: item?.rows ?? [] };
            },
        },
    });
    return (
        <div className="min-w-0 rounded-xl border bg-card p-3 shadow-xs sm:p-4">
            <h3 className="mb-2 text-sm font-semibold text-primary">{title}</h3>
            <ScoreChart
                definition={definition}
                height={Math.max(138, series.length * 34 + 54)}
                ariaLabel={`${title}箱型圖`}
            />
            <details className="text-sm">
                <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground">
                    查看箱型圖數值
                </summary>
                <ul className="space-y-2 py-2">
                    {summaries.map((item) => (
                        <li
                            key={item.category}
                            className="rounded-md bg-primary/5 px-3 py-2"
                        >
                            <strong>{item.category}</strong>
                            <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                                {item.rows.map(({ label, value }) => (
                                    <div className="flex gap-1" key={label}>
                                        <dt className="text-muted-foreground">
                                            {label}
                                        </dt>
                                        <dd>{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </li>
                    ))}
                </ul>
            </details>
        </div>
    );
}

const Bars = memo(function Bars({
    title,
    data,
    max,
    reference,
    unit,
    onHoverCategory,
}: {
    title: string;
    data: Bar[];
    max?: number;
    reference?: number;
    unit: string;
    onHoverCategory?: (category: string | null) => void;
}) {
    const bars = inspectScoreMark(
        barX(data, { x: "value", y: "label", fill: stroke }),
        "bar",
    );
    const hasNormalLine = data[0]?.expected !== undefined;
    const definition = defineChart({
        ...scoreChartInteraction,
        marks: [
            bars,
            ...(reference === undefined
                ? []
                : [
                      ruleX([reference], {
                          stroke: referenceColor,
                          strokeWidth: 2,
                      }),
                  ]),
            ...(hasNormalLine
                ? [
                      decorative(
                          lineX(data, {
                              x: "expected",
                              y: "label",
                              stroke: averageColor,
                              strokeWidth: 2,
                              strokeDasharray: "5 3",
                          }),
                      ),
                  ]
                : []),
        ],
        scales: {
            x: {
                scale: scaleLinear().domain([
                    0,
                    max ??
                        Math.max(
                            1,
                            ...data.map(({ value, expected }) =>
                                Math.max(value, expected ?? 0),
                            ),
                        ),
                ]),
                grid: true,
            },
            y: { scale: () => scaleBand<string>().padding(0.34) },
        },
        tooltip: {
            ...scoreTooltip,
            content: ([primaryPoint]) => ({
                title: primaryPoint?.yValue,
                rows: primaryPoint
                    ? [
                          {
                              label: unit === "人" ? "人數" : "平均",
                              value: `${formatScore(primaryPoint.xValue)} ${unit}`,
                          },
                      ]
                    : [],
            }),
        },
    });
    return (
        <section className="min-w-0 rounded-xl border bg-card p-3 shadow-xs sm:p-4">
            <h3 className="text-sm font-semibold text-primary">{title}</h3>
            {reference !== undefined && (
                <p className="mt-1 text-sm text-muted-foreground">
                    參考線：全年級平均 {formatScore(reference)} {unit}
                </p>
            )}
            {onHoverCategory && (
                <p className="mt-1 text-sm text-muted-foreground">
                    將游標移到班級橫條，預覽該班的分數分布。
                </p>
            )}
            {hasNormalLine && (
                <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                    <span
                        aria-hidden="true"
                        className="w-5 shrink-0 border-t-2 border-dashed border-(--score-chart-average)"
                    />
                    常態分布參考（各分數區間的預期人數）
                </p>
            )}
            <ScoreChart
                definition={definition}
                height={Math.max(140, data.length * 29 + 52)}
                ariaLabel={`${title}（${unit}）`}
                onHoverCategory={onHoverCategory}
            />
            <details className="text-sm">
                <summary className="min-h-11 cursor-pointer py-3 text-muted-foreground">
                    查看數值
                </summary>
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                    {data.map(({ label, value, expected }) => (
                        <div key={label} className="contents">
                            <dt>{label}</dt>
                            <dd className="text-right tabular-nums">
                                {formatScore(value)} {unit}
                                {expected !== undefined && (
                                    <span className="ml-2 text-muted-foreground">
                                        預期 {formatScore(expected)} 人
                                    </span>
                                )}
                            </dd>
                        </div>
                    ))}
                </dl>
            </details>
        </section>
    );
});

export function ScoreCharts({
    rows,
    allRows,
    selectedClasses,
    subjects,
}: {
    rows: ScoreEntry[];
    allRows: ScoreEntry[];
    selectedClasses: string[];
    subjects: ScoreSubject[];
}) {
    const metrics = scoreMetrics(subjects);
    const [selected, setSelected] = useState(() =>
        subjects.map((_, index) => index),
    );
    const [split, setSplit] = useState(false);
    const [focus, setFocus] = useState("0");
    const [hoveredClass, setHoveredClass] = useState<string | null>(null);
    const byClass = useMemo(
        () =>
            selectedClasses.map((name) => ({
                label: `${name} 班`,
                rows: rows.filter((row) => row.classroom === name),
            })),
        [rows, selectedClasses],
    );
    const metric =
        metrics.find(({ index }) => String(index) === focus) ?? metrics[0];
    const metricIndex = metric.index;
    const classAverages = useMemo(
        () =>
            byClass.map(({ label, rows }) => ({
                label,
                value: summarize(rows, metricIndex).average,
            })),
        [byClass, metricIndex],
    );
    const chosen = metrics.filter(({ index }) => selected.includes(index));
    const percentMetrics = chosen.filter(
        ({ max, index }) => index >= 0 && max === 100,
    );
    const otherMetrics = chosen.filter(
        ({ max, index }) => index < 0 || max !== 100,
    );
    const scope =
        rows.length === allRows.length
            ? "全年級"
            : selectedClasses.length === 1
              ? `${selectedClasses[0]} 班`
              : "所選班級";
    const previewClass = byClass.find(({ label }) => label === hoveredClass);
    const values = (previewClass?.rows ?? rows).map((row) =>
        scoreOf(row, metricIndex),
    );
    const isEssay = metric.index >= 0 && metric.label === "作文";
    const standardStep = metric.index === -1 ? 50 : 10;
    const step = Math.max(
        Math.min(standardStep, Math.ceil(metric.max * 10) / 100),
        Math.ceil(metric.max * 5) / 100,
    );
    const distribution =
        isEssay && metric.max <= 10
            ? Array.from(
                  { length: Math.floor(metric.max) + 1 },
                  (_, value) => ({
                      label: String(value),
                      value: values.filter((score) => score === value).length,
                      start: value - 0.5,
                      end: value + 0.5,
                  }),
              )
            : scoreBuckets(values, metric.max, step);
    return (
        <div className="space-y-8">
            <section aria-labelledby="box-title" className="space-y-4">
                <div>
                    <h2 id="box-title" className="text-xl font-semibold">
                        箱型圖
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        比較各科或各班的分數分布。將游標移到圖上，或展開下方的數值明細。
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <li className="flex items-center gap-2">
                            <span
                                className="text-(--score-chart-average)"
                                aria-hidden
                            >
                                ▲
                            </span>
                            平均值
                        </li>
                        <li className="flex items-center gap-2">
                            <span
                                className="h-3 w-0.5 bg-(--score-chart-stroke)"
                                aria-hidden
                            />
                            中位數
                        </li>
                        <li className="flex items-center gap-2">
                            <span
                                className="h-2.5 w-4 rounded-xs border border-(--score-chart-stroke) bg-(--score-chart-fill)"
                                aria-hidden
                            />
                            中間 50%
                        </li>
                    </ul>
                </div>
                <div className="space-y-3 rounded-xl bg-primary/5 p-3 sm:p-4">
                    <fieldset className="space-y-2">
                        <legend className="text-sm font-semibold">
                            比較科目
                        </legend>
                        <div className="flex flex-wrap gap-2">
                            {metrics.map(({ index, label }) => (
                                <FilterOption
                                    key={index}
                                    checked={selected.includes(index)}
                                    onChange={(value) =>
                                        setSelected(
                                            toggleOption(
                                                selected,
                                                index,
                                                value,
                                            ),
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
                </div>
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
                                        className="rounded-xl border bg-primary/5 p-3"
                                    >
                                        <dt className="text-sm font-medium">
                                            {label}平均
                                        </dt>
                                        <dd className="mt-1 text-xl font-semibold text-primary tabular-nums">
                                            {formatScore(stats.average)}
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
                                unit={isEssay ? "級分" : "分"}
                                data={classAverages}
                                reference={
                                    summarize(allRows, metric.index).average
                                }
                                onHoverCategory={setHoveredClass}
                            />
                            <Bars
                                title={`${metric.label} · 分數分布（${previewClass?.label ?? scope}）`}
                                data={withNormalExpectedCounts(
                                    distribution,
                                    values,
                                )}
                                unit="人"
                            />
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
