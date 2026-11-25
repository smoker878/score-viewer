import {
    barX,
    createChartScene,
    defineChart,
    dot,
    link,
    renderChartSvg,
    tickX,
} from "@tanstack/charts";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";

import { formatScore } from "../view-model";
import type { PdfReport } from "./report-data";

export const plotWidth = 482;
export const plotHeight = 32;
export const plotLabelWidth = 40;
const ink = "#000000";
const axis = { stroke: ink, strokeOpacity: 1, strokeWidth: 0.6 };

export function buildPdfBoxPlot(box: PdfReport["boxes"][number]) {
    const { label, max, whiskerLow, whiskerHigh, q1, median, q3, average } =
        box;
    const values = [
        { name: "下鬚", value: whiskerLow },
        { name: "Q1", value: q1 },
        { name: "中位數", value: median },
        { name: "Q3", value: q3 },
        { name: "上鬚", value: whiskerHigh },
        { name: "平均", value: average },
    ];
    const definition = defineChart({
        clip: false,
        focusRing: false,
        margin: { left: 24, right: 24, top: 2, bottom: 7 },
        marks: [
            link([box], {
                x1: "whiskerLow",
                x2: "whiskerHigh",
                y1: "label",
                y2: "label",
                stroke: ink,
            }),
            barX([box], {
                x1: "q1",
                x2: "q3",
                y: "label",
                fill: "#ffffff",
                stroke: ink,
                inset: 2,
            }),
            tickX(
                [...new Set([whiskerLow, whiskerHigh])].map((value) => ({
                    label,
                    value,
                })),
                { x: "value", y: "label", stroke: ink, inset: 4 },
            ),
            tickX([box], {
                x: "median",
                y: "label",
                stroke: ink,
                strokeWidth: 1.8,
                inset: 2,
            }),
            dot(
                box.outliers.map((value) => ({ label, value })),
                { x: "value", y: "label", r: 1.4, fill: ink, stroke: ink },
            ),
        ],
        scales: {
            x: {
                scale: scaleLinear().domain([0, max]),
                grid: { ...axis, strokeWidth: 0.4, strokeDasharray: "1 3" },
                axis: {
                    line: axis,
                    ticks: { count: 5, size: 3, line: axis },
                    tickLabels: false,
                },
            },
            y: { scale: () => scaleBand<string>().padding(0.25), axis: false },
        },
    });
    const scene = createChartScene(definition, {
        width: plotWidth,
        height: plotHeight,
    });
    const { x, y } = scene.scales;
    const svg = renderChartSvg(scene, { ariaLabel: `${label}箱型圖` });
    const meanX = x.map(average);
    const meanY = y.map(label) + y.bandwidth / 2 + 5;
    // Forme takes inner SVG markup. Keep labels as native PDF text for CJK.
    const content =
        svg.slice(svg.indexOf(">") + 1, svg.lastIndexOf("</svg>")) +
        `<path d="M${meanX} ${meanY} l-3 5 h6 z" fill="${ink}"/>`;
    const labels = values.map(({ name, value }) => ({
        name,
        value: formatScore(value),
        x: x.map(value),
    }));
    const sorted = [...labels].sort((a, b) => a.x - b.x);
    const inline = sorted.every(
        (item, i) => i === 0 || item.x - sorted[i - 1].x >= plotLabelWidth,
    );

    return {
        content,
        labels,
        inline,
        ticks: x.ticks.map(({ label, position }) => ({ label, x: position })),
    };
}
