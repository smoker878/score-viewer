import { Document, Page, Svg, Text, View } from "@formepdf/react";

import { PdfcnDataTable, tableHeaderFontFamily } from "./pdfcn-data-table";
import { buildPdfBoxPlot, plotLabelWidth, plotWidth } from "./report-box-plot";
import type { PdfReport } from "./report-data";

const reportFontFamily = "Noto Sans TC";

const margin = 28;
const contentWidth = 595.28 - 2 * margin;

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
}: {
    max: PdfReport["boxes"][number]["max"];
    boxes: PdfReport["boxes"];
}) {
    const { content, height, rows, ticks } = buildPdfBoxPlot(max, boxes);
    return (
        <View wrap={false} style={{ marginBottom: 5 }}>
            <View
                style={{
                    position: "relative",
                    width: plotWidth,
                    height: height + 12,
                }}
            >
                {max === 100 && (
                    <Text
                        style={{
                            position: "absolute",
                            left: 0,
                            top: 0,
                            fontSize: 9,
                            fontWeight: 700,
                        }}
                    >
                        百分制科目
                    </Text>
                )}
                <Svg
                    width={plotWidth}
                    height={height}
                    viewBox={`0 0 ${plotWidth} ${height}`}
                    content={content}
                />
                {rows.map((row) => (
                    <PlotRow key={row.label} {...row} />
                ))}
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
                    top: center - 7,
                    width: 46,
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
    const scales = new Set(report.boxes.map(({ max }) => max));
    return (
        <Document
            title={`${report.title} — ${report.scope}`}
            lang="zh-TW"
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
                        {report.scope} · {report.rows.length} 人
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
                        箱型圖
                    </Text>
                    <Text style={{ fontSize: 9, marginBottom: 6 }}>
                        箱體兩端為 Q1／Q3，粗線為中位數，▲
                        為平均，圓點為離群值。缺分以 0 計。
                    </Text>
                    {[...scales].map((max) => (
                        <BoxPlot
                            key={max}
                            max={max}
                            boxes={report.boxes.filter(
                                (box) => box.max === max,
                            )}
                        />
                    ))}
                </View>
                <Text
                    style={{ fontSize: 13, fontWeight: 700, marginBottom: 5 }}
                >
                    成績表
                </Text>
                <PdfcnDataTable
                    columns={report.columns}
                    rows={report.rows}
                    width={contentWidth}
                />
            </Page>
        </Document>
    );
}
