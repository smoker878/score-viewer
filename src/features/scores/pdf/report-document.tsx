import { Document, Page, Svg, Text, View } from "@formepdf/react";

import { PdfcnDataTable } from "./pdfcn-data-table";
import type { PdfReport } from "./report-data";

const reportFontFamily = "Noto Sans TC";

const ink = "#172b3d";
const muted = "#495d70";
const accent = "#20597b";
const margin = 28;
const plotWidth = 426;
const plotInset = 4;

function BoxPlot({ box }: { box: PdfReport["boxes"][number] }) {
    const x = (value: number) =>
        plotInset + (value / box.max) * (plotWidth - 2 * plotInset);
    const low = x(box.whiskerLow);
    const high = x(box.whiskerHigh);
    const q1 = x(box.q1);
    const q3 = x(box.q3);
    const median = x(box.median);
    const average = x(box.average);

    return (
        <View
            wrap={false}
            style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 4,
            }}
        >
            <Text style={{ width: 46 }}>{box.label}</Text>
            <Text
                style={{
                    width: 16,
                    fontSize: 8,
                    textAlign: "right",
                    color: muted,
                }}
            >
                0
            </Text>
            <Svg width={plotWidth} height={22} viewBox={`0 0 ${plotWidth} 22`}>
                <line
                    x1={plotInset}
                    x2={plotWidth - plotInset}
                    y1={9}
                    y2={9}
                    stroke="#b6c4cf"
                    strokeWidth={0.6}
                />
                <path
                    d={`M${low} 5 V13 M${low} 9 H${high} M${high} 5 V13`}
                    stroke={accent}
                    strokeWidth={1}
                    fill="none"
                />
                <rect
                    x={q1}
                    y={3}
                    width={Math.max(0.75, q3 - q1)}
                    height={12}
                    fill="#dcecf6"
                    stroke={accent}
                    strokeWidth={0.8}
                />
                <line
                    x1={median}
                    x2={median}
                    y1={3}
                    y2={15}
                    stroke={ink}
                    strokeWidth={1.2}
                />
                {box.outliers.map((value) => (
                    <circle
                        key={value}
                        cx={x(value)}
                        cy={9}
                        r={1.35}
                        fill={accent}
                    />
                ))}
                <path d={`M${average} 16 l-3 5 h6 z`} fill={ink} />
            </Svg>
            <Text style={{ width: 34, fontSize: 8, color: muted }}>
                {box.max}
            </Text>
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
            style={{ fontFamily: reportFontFamily, fontSize: 10, color: ink }}
        >
            <Page size="A4" margin={margin}>
                <View wrap={false} style={{ marginBottom: 14 }}>
                    <Text style={{ fontSize: 20 }}>{report.title}</Text>
                    <Text style={{ color: muted, marginTop: 4 }}>
                        {report.scope} · {report.rows.length} 人
                    </Text>
                </View>
                <View wrap={false} style={{ marginBottom: 12 }}>
                    <Text
                        style={{ fontSize: 13, color: accent, marginBottom: 4 }}
                    >
                        箱型圖
                    </Text>
                    <Text
                        style={{ fontSize: 9, color: muted, marginBottom: 6 }}
                    >
                        箱內線為中位數，三角形為平均，圓點為離群值。缺分以 0
                        計。
                    </Text>
                    {report.boxes.map((box) => (
                        <BoxPlot key={box.label} box={box} />
                    ))}
                </View>
                <Text style={{ fontSize: 13, color: accent, marginBottom: 5 }}>
                    成績表
                </Text>
                <PdfcnDataTable columns={report.columns} rows={report.rows} />
            </Page>
        </Document>
    );
}
