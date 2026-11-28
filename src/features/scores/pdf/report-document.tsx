import { Document, Page, Svg, Text, View } from "@formepdf/react";

import { PdfcnDataTable, tableHeaderFontFamily } from "./pdfcn-data-table";
import { buildPdfBoxPlot, plotLabelWidth, plotWidth } from "./report-box-plot";
import type { PdfReport } from "./report-data";
import { pdfI18n } from "./report-data";

const reportFontFamily = "Noto Sans TC";

const margin = 28;
const contentWidth = 595.28 - 2 * margin;
const graphemes = new Intl.Segmenter("zh-TW");

function compactPlotLabel(label: string) {
    const letters = Array.from(
        graphemes.segment(label),
        ({ segment }) => segment,
    );
    return letters.length > 12
        ? `${letters.slice(0, 8).join("")}…${letters.slice(-3).join("")}`
        : label;
}

function PlotLabel({ x, y, label }: { x: number; y: number; label: string }) {
    return (
        <Text
            style={{
                position: "absolute",
                top: y,
                left: x - plotLabelWidth / 2,
                width: plotLabelWidth,
                fontSize: 8,
                textAlign: "center",
            }}
        >
            {label}
        </Text>
    );
}

function BoxPlot({
    max,
    boxes,
    isTotal,
    percentSubjects,
}: {
    max: PdfReport["boxes"][number]["max"];
    boxes: PdfReport["boxes"];
    isTotal: boolean;
    percentSubjects: string;
}) {
    const { content, height, rows, ticks } = buildPdfBoxPlot(max, boxes);
    const labels = rows.map(({ label }) => compactPlotLabel(label));
    return (
        <View wrap={false} style={{ marginBottom: 5 }}>
            <View
                style={{
                    position: "relative",
                    width: plotWidth,
                    height: height + 12,
                }}
            >
                {max === 100 && !isTotal && (
                    <Text
                        style={{
                            position: "absolute",
                            left: 0,
                            top: 0,
                            fontSize: 9,
                            fontWeight: 700,
                        }}
                    >
                        {percentSubjects}
                    </Text>
                )}
                <Svg
                    width={plotWidth}
                    height={height}
                    viewBox={`0 0 ${plotWidth} ${height}`}
                    content={content}
                />
                {rows.map((row, index) => {
                    const label = labels[index];
                    const repeated =
                        labels.indexOf(label) !== labels.lastIndexOf(label);
                    return (
                        <PlotRow
                            key={row.label}
                            {...row}
                            label={repeated ? `${index + 1}. ${label}` : label}
                        />
                    );
                })}
                {ticks.map(({ x, label }) => (
                    <PlotLabel key={label} x={x} y={height} label={label} />
                ))}
            </View>
        </View>
    );
}

function PlotRow({
    label,
    center,
    labels,
    average,
}: ReturnType<typeof buildPdfBoxPlot>["rows"][number]) {
    return (
        <>
            <Text
                style={{
                    position: "absolute",
                    left: 0,
                    top: center - 16,
                    width: 50,
                    fontWeight: 700,
                }}
            >
                {label}
            </Text>
            {labels.map(({ anchor, x, value }) => (
                <PlotLabel key={anchor} x={x} y={center - 29} label={value} />
            ))}
            <PlotLabel x={average.x} y={center + 14} label={average.value} />
        </>
    );
}

export function ReportDocument({
    report,
    fontUrl,
    boldFontUrl,
}: {
    report: PdfReport;
    fontUrl: string;
    boldFontUrl: string;
}) {
    const t = pdfI18n.getFixedT(report.language);
    const groups = new Map<number | "total", PdfReport["boxes"]>();
    for (const box of report.boxes) {
        const key = box.isTotal ? "total" : box.max;
        const group = groups.get(key) ?? [];
        group.push(box);
        groups.set(key, group);
    }
    const boxGroups = [...groups.values()].flatMap((boxes) =>
        Array.from({ length: Math.ceil(boxes.length / 8) }, (_, i) =>
            boxes.slice(i * 8, (i + 1) * 8),
        ),
    );
    const identityColumns = 3;
    const columnsPerTable = 9;
    const tableGroups = Array.from(
        {
            length: Math.ceil(
                (report.columns.length - identityColumns) / columnsPerTable,
            ),
        },
        (_, i) => {
            const start = identityColumns + i * columnsPerTable;
            return { start, end: start + columnsPerTable };
        },
    );
    return (
        <Document
            title={`${report.title} — ${report.scope}`}
            lang={report.language}
            fonts={[
                { family: reportFontFamily, src: fontUrl },
                {
                    family: tableHeaderFontFamily,
                    src: boldFontUrl,
                    fontWeight: 700,
                },
            ]}
            style={{
                fontFamily: reportFontFamily,
                fontSize: 10,
                color: "#000000",
            }}
        >
            <Page size="A4" margin={margin}>
                <View wrap={false} style={{ marginBottom: 14 }}>
                    <Text style={{ fontSize: 20, fontWeight: 700 }}>
                        {report.title}
                    </Text>
                    <Text style={{ marginTop: 4 }}>
                        {report.scope} ·{" "}
                        {t("studentCount", { count: report.rows.length })}
                    </Text>
                </View>
                <View wrap={false} style={{ marginBottom: 12 }}>
                    <Text
                        style={{
                            fontSize: 13,
                            fontWeight: 700,
                            marginBottom: 4,
                        }}
                    >
                        {t("boxPlot")}
                    </Text>
                    <Text style={{ fontSize: 9, marginBottom: 6 }}>
                        {t("pdfBoxPlotLegend")}
                    </Text>
                </View>
                {boxGroups.map((boxes) => (
                    <BoxPlot
                        key={JSON.stringify([boxes[0].isTotal, boxes[0].label])}
                        max={boxes[0].max}
                        isTotal={boxes[0].isTotal}
                        boxes={boxes}
                        percentSubjects={t("percentSubjects")}
                    />
                ))}
                {tableGroups.map(({ start, end }, index) => (
                    <View key={start} style={{ marginBottom: 12 }}>
                        <Text
                            style={{
                                fontSize: 13,
                                fontWeight: 700,
                                marginBottom: 5,
                            }}
                        >
                            {tableGroups.length > 1
                                ? t("pdfScoreTablePart", {
                                      part: index + 1,
                                      total: tableGroups.length,
                                  })
                                : t("scoreTable")}
                        </Text>
                        <PdfcnDataTable
                            columns={[
                                ...report.columns.slice(0, identityColumns),
                                ...report.columns.slice(start, end),
                            ]}
                            rows={report.rows.map(({ id, values }) => ({
                                id,
                                values: [
                                    ...values.slice(0, identityColumns),
                                    ...values.slice(start, end),
                                ],
                            }))}
                            width={contentWidth}
                        />
                    </View>
                ))}
            </Page>
        </Document>
    );
}
