import { Document, Page, Svg, Text, View } from "@formepdf/react";

import { PdfcnDataTable } from "./pdfcn-data-table";
import {
    buildPdfBoxPlot,
    plotHeight,
    plotLabelWidth,
    plotWidth,
} from "./report-box-plot";
import type { PdfReport } from "./report-data";

const reportFontFamily = "Noto Sans TC";

const margin = 28;
const contentWidth = 595.28 - 2 * margin;

function PlotLabel({ x, label }: { x: number; label: string }) {
    return (
        <Text
            style={{
                position: "absolute",
                top: 0,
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

function BoxPlot({ box }: { box: PdfReport["boxes"][number] }) {
    const { content, labels, inline, ticks } = buildPdfBoxPlot(box);
    return (
        <View
            wrap={false}
            style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 5,
            }}
        >
            <Text style={{ width: 46, fontWeight: 700 }}>{box.label}</Text>
            <View style={{ width: plotWidth }}>
                {inline && (
                    <View style={{ height: 12 }}>
                        {labels.map(({ x, name, value }) => (
                            <PlotLabel
                                key={name}
                                x={x}
                                label={name === "平均" ? `▲ ${value}` : value}
                            />
                        ))}
                    </View>
                )}
                <Svg
                    width={plotWidth}
                    height={plotHeight}
                    viewBox={`0 0 ${plotWidth} ${plotHeight}`}
                    content={content}
                />
                <View style={{ height: 12 }}>
                    {ticks.map(({ x, label }) => (
                        <PlotLabel key={label} x={x} label={label} />
                    ))}
                </View>
                {!inline && (
                    <Text style={{ fontSize: 9, textAlign: "center" }}>
                        {labels
                            .map(({ name, value }) => `${name} ${value}`)
                            .join("　")}
                    </Text>
                )}
            </View>
        </View>
    );
}

export function ReportDocument({
    report,
    fontUrl,
}: {
    report: PdfReport;
    fontUrl: string;
}) {
    return (
        <Document
            title={`${report.title} — ${report.scope}`}
            lang="zh-TW"
            fonts={[{ family: reportFontFamily, src: fontUrl }]}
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
                    {report.boxes.map((box) => (
                        <BoxPlot key={box.label} box={box} />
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
