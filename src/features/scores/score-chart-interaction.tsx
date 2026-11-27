import type {
    ChartMark,
    ChartRenderContext,
    SceneNode,
} from "@tanstack/charts";
import { Chart, type ChartProps } from "@tanstack/charts/react/tooltip";
import { tooltip } from "@tanstack/charts/tooltip";
import { portal } from "@tanstack/charts/tooltip/portal";
import { useCallback, useMemo, useRef, useState } from "react";

import { formatScore } from "./view-model";

const highlight = "var(--score-chart-highlight)";

export const scoreChartInteraction = {
    clip: true,
    focusRing: false,
    maxFocusDistance: 0,
} as const;

export const scoreTooltip = {
    use: tooltip,
    portal,
    anchor: "pointer",
    placement: ["right", "left", "bottom", "top"],
    sticky: false,
} as const;

function hasBoxKind(datum: unknown, kind: "summary" | "outlier") {
    return (
        typeof datum === "object" &&
        datum !== null &&
        "kind" in datum &&
        datum.kind === kind
    );
}

export function inspectScoreMark<T>(
    mark: ChartMark<T, number, string>,
    kind: "bar" | "box",
): ChartMark<T, number, string> {
    return {
        ...mark,
        initialize(context) {
            const initialized = mark.initialize(context);
            return {
                ...initialized,
                states: {
                    data: [],
                    definitions: [
                        {
                            when: { focus: "y" },
                            style:
                                kind === "bar"
                                    ? { fill: highlight }
                                    : {
                                          fill: ({ datum }) =>
                                              hasBoxKind(datum, "outlier")
                                                  ? "none"
                                                  : "var(--score-chart-highlight-fill)",
                                          stroke: highlight,
                                      },
                        },
                    ],
                },
                render(renderContext) {
                    const scene = initialized.render(renderContext);
                    const boxes = new Map(
                        scene.points
                            ?.filter(({ datum }) =>
                                hasBoxKind(datum, "summary"),
                            )
                            .map((point) => [point.yValue, point]),
                    );
                    const inspect = (node: SceneNode): SceneNode => {
                        if (node.kind === "group") {
                            return {
                                ...node,
                                children: node.children.map(inspect),
                            };
                        }
                        if (node.kind === "label") return node;
                        if (node.interaction) {
                            return {
                                ...node,
                                interaction: {
                                    ...node.interaction,
                                    affinity: "geometry",
                                },
                            };
                        }
                        // boxX makes the whisker and median decorative; use the
                        // same focus point as their box when either is hit.
                        if (node.kind === "rule" && node.pointOwner) {
                            const point = boxes.get(
                                String(node.pointOwner.yValue),
                            );
                            if (point) {
                                return {
                                    ...node,
                                    pointOwner: point,
                                    interaction: {
                                        point,
                                        affinity: "geometry",
                                    },
                                };
                            }
                        }
                        return node;
                    };
                    return { ...scene, nodes: scene.nodes.map(inspect) };
                },
            };
        },
    };
}

type Crosshair = {
    x: number;
    y: number;
    left: number;
    right: number;
    top: number;
    bottom: number;
    xLabel: string;
    yLabel?: string;
};

const badge =
    "absolute rounded-sm bg-foreground py-0.5 text-xs leading-4 text-background";

// Charts' free cursor mode disables datum focus, so draw the guides
// separately and let the chart handle mark focus and tooltips.
export function ScoreChart<T>({
    definition,
    ariaLabel,
    height,
    onHoverCategory,
}: Pick<
    ChartProps<T, number, string>,
    "definition" | "ariaLabel" | "height"
> & {
    onHoverCategory?: (category: string | null) => void;
}) {
    const rendered = useRef<ChartRenderContext<T, number, string>>(null);
    const [crosshair, setCrosshair] = useState<Crosshair | null>(null);
    const onRender = useCallback(
        (context: ChartRenderContext<T, number, string>) => {
            rendered.current = context;
            setCrosshair(null);
        },
        [],
    );
    const chart = useMemo(
        () => (
            <Chart
                definition={definition}
                ariaLabel={ariaLabel}
                height={height}
                onRender={onRender}
            />
        ),
        [definition, ariaLabel, height, onRender],
    );
    const xBadgeInset = crosshair
        ? `calc(${crosshair.xLabel.length / 2}ch + 0.375rem)`
        : "";
    const clearPointer = () => {
        setCrosshair(null);
        onHoverCategory?.(null);
    };

    return (
        <div
            className="relative"
            onPointerMove={(event) => {
                const current = rendered.current;
                if (!current || event.pointerType === "touch") return;
                const { scene, interaction } = current;
                const position = interaction.clientToScene(
                    event.clientX,
                    event.clientY,
                );
                const plot = scene.chart;
                if (
                    !position ||
                    position.x < plot.x ||
                    position.x > plot.x + plot.width ||
                    position.y < plot.y ||
                    position.y > plot.y + plot.height
                ) {
                    clearPointer();
                    return;
                }
                const { x, y } = scene.scales;
                const value = x.invert?.(position.x);
                if (typeof value !== "number") return;
                const label = y.domain.find(
                    (label) =>
                        Math.abs(y.map(label) - position.y) <= y.bandwidth / 2,
                );
                const category = typeof label === "string" ? label : undefined;
                onHoverCategory?.(category ?? null);
                setCrosshair({
                    x: (position.x / scene.width) * 100,
                    y: (position.y / scene.height) * 100,
                    left: (plot.x / scene.width) * 100,
                    right: ((plot.x + plot.width) / scene.width) * 100,
                    top: (plot.y / scene.height) * 100,
                    bottom: ((plot.y + plot.height) / scene.height) * 100,
                    xLabel: formatScore(value),
                    yLabel: category,
                });
            }}
            onPointerLeave={clearPointer}
            onPointerCancel={clearPointer}
        >
            {chart}
            {crosshair && (
                <div
                    className="pointer-events-none absolute inset-0"
                    aria-hidden="true"
                >
                    <div
                        className="absolute border-l border-dashed border-foreground/60"
                        style={{
                            left: `${crosshair.x}%`,
                            top: `${crosshair.top}%`,
                            height: `${crosshair.bottom - crosshair.top}%`,
                        }}
                    />
                    <div
                        className="absolute border-t border-dashed border-foreground/60"
                        style={{
                            left: `${crosshair.left}%`,
                            top: `${crosshair.y}%`,
                            width: `${crosshair.right - crosshair.left}%`,
                        }}
                    />
                    <span
                        className={`${badge} -translate-x-1/2 px-1.5 tabular-nums`}
                        style={{
                            left: `clamp(${xBadgeInset}, ${crosshair.x}%, 100% - ${xBadgeInset})`,
                            top: `calc(${crosshair.bottom}% + 1px)`,
                        }}
                    >
                        {crosshair.xLabel}
                    </span>
                    {crosshair.yLabel !== undefined && (
                        <span
                            className={`${badge} -translate-y-1/2 truncate px-1`}
                            style={{
                                right: `calc(${100 - crosshair.left}% + 2px)`,
                                top: `clamp(0.625rem, ${crosshair.y}%, 100% - 0.625rem)`,
                                maxWidth: `calc(${crosshair.left}% + 0.375rem)`,
                            }}
                        >
                            {crosshair.yLabel}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}
