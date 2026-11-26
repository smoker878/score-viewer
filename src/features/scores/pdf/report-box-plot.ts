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

export const plotWidth = 528;
export const plotLabelWidth = 40;
const rowHeight = 62;
const axisHeight = 7;
const leftMargin = 70;
const rightMargin = 24;
const ink = "#000000";
const axis = { stroke: ink, strokeOpacity: 1, strokeWidth: 0.6 };

type Box = Omit<PdfReport["boxes"][number], "isTotal">;

export function buildPdfBoxPlot(max: Box["max"], boxes: Box[]) {
    const height = boxes.length * rowHeight + axisHeight;
    const definition = defineChart({
        clip: false,
        focusRing: false,
        margin: {
            left: leftMargin,
            right: rightMargin,
            top: 0,
            bottom: axisHeight,
        },
        marks: [
            link(boxes, {
                x1: "whiskerLow",
                x2: "whiskerHigh",
                y1: "label",
                y2: "label",
                stroke: ink,
            }),
            barX(boxes, {
                x1: "q1",
                x2: "q3",
                y: "label",
                fill: "#ffffff",
                stroke: ink,
                inset: 2,
            }),
            tickX(
                boxes.flatMap(({ label, whiskerLow, whiskerHigh }) =>
                    [...new Set([whiskerLow, whiskerHigh])].map((value) => ({
                        label,
                        value,
                    })),
                ),
                { x: "value", y: "label", stroke: ink, inset: 4 },
            ),
            tickX(boxes, {
                x: "median",
                y: "label",
                stroke: ink,
                strokeWidth: 1.8,
                inset: 2,
            }),
            dot(
                boxes.flatMap(({ label, outliers }) =>
                    outliers.map((value) => ({ label, value })),
                ),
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
            y: {
                scale: () =>
                    scaleBand<Box["label"]>()
                        .domain(boxes.map(({ label }) => label))
                        .paddingInner(0.55)
                        .paddingOuter(0.275),
                axis: false,
            },
        },
    });
    const scene = createChartScene(definition, {
        width: plotWidth,
        height,
    });
    const { x, y } = scene.scales;
    const svg = renderChartSvg(scene, { ariaLabel: "成績箱型圖" });
    const rows = boxes.map((box) => {
        // The resolved band scale already maps to the same center used by marks.
        const center = y.map(box.label);
        const values = new Set([
            box.whiskerLow,
            box.q1,
            box.median,
            box.q3,
            box.whiskerHigh,
        ]);
        const labels = [...values]
            .sort((a, b) => a - b)
            .map((value) => {
                const anchor = x.map(value);
                return { value: formatScore(value), anchor, x: anchor };
            });
        let nextX = leftMargin;
        for (const label of labels) {
            label.x = Math.max(label.anchor, nextX);
            nextX = label.x + plotLabelWidth;
        }
        nextX = plotWidth - rightMargin;
        for (let i = labels.length - 1; i >= 0; i--) {
            const label = labels[i];
            label.x = Math.min(label.x, nextX);
            nextX = label.x - plotLabelWidth;
        }
        return {
            label: box.label,
            center,
            labels,
            average: { x: x.map(box.average), value: formatScore(box.average) },
        };
    });
    const annotations = rows.flatMap(({ average, center, labels }) => {
        const leaders = labels.flatMap(({ anchor, x }) =>
            x === anchor
                ? []
                : [
                      `<line x1="${x}" y1="${center - 17}" x2="${anchor}" y2="${center - 11}" stroke="#555" stroke-width="0.5"/>`,
                  ],
        );
        return [
            ...leaders,
            `<path d="M${average.x} ${center - 4} l-4 7 h8 z" fill="${ink}" stroke="#fff" stroke-width="0.8"/>`,
        ];
    });
    // Forme renders SVG shapes but not SVG text.
    const content =
        svg.slice(svg.indexOf(">") + 1, svg.lastIndexOf("</svg>")) +
        annotations.join("");

    return {
        content,
        height,
        rows,
        ticks: x.ticks.map(({ label, position }) => ({ label, x: position })),
    };
}
