import { Cell, Row, Table, Text } from "@formepdf/react";

import type { PdfReport } from "./report-data";

const fontSize = 9;
const paddingHorizontal = 4;
const graphemes = new Intl.Segmenter("zh-TW");

export const tableHeaderFontFamily = "Noto Sans TC Table Header";

function cellLines(value: string, widthPt: number | undefined) {
    if (!widthPt || /^\d+$/u.test(value)) return [{ offset: 0, text: value }];
    const limit = Math.floor((widthPt - 2 * paddingHorizontal) / fontSize);
    // Forme uses unbroken cell text when calculating minimum column widths.
    // Break long identifiers before layout so they cannot widen the column.
    const lines: { offset: number; text: string }[] = [];
    for (const [i, { index, segment }] of [
        ...graphemes.segment(value),
    ].entries()) {
        const line = Math.floor(i / limit);
        lines[line] ??= { offset: index, text: "" };
        lines[line].text += segment;
    }
    return lines;
}

// Adapted from pdfcn's Forme DataTable (MIT; see PDFCN-LICENSE.txt).
// Use Forme's native rows rather than View rows so headers repeat on page breaks.
export function PdfcnDataTable({
    columns,
    rows,
    width,
}: Pick<PdfReport, "columns" | "rows"> & { width: number }) {
    const reserved = columns.reduce((sum, col) => sum + (col.widthPt ?? 0), 0);
    const flexible = columns.filter((col) => col.widthPt === undefined).length;
    const tableWidth = flexible ? width : reserved;
    const remaining = flexible ? (width - reserved) / flexible : 0;
    const cell = {
        paddingHorizontal,
        paddingVertical: 3,
        borderBottomColor: "#000000",
        borderBottomWidth: 0.4,
    };
    const text = { fontSize, textAlign: "center" } as const;
    return (
        <Table
            columns={columns.map(({ widthPt }) => ({
                width: { fixed: widthPt ?? remaining },
            }))}
            style={{ width: tableWidth }}
        >
            <Row header>
                {columns.map(({ label }) => (
                    <Cell key={label} style={{ ...cell, borderBottomWidth: 1 }}>
                        <Text
                            style={{
                                ...text,
                                fontFamily: tableHeaderFontFamily,
                                fontWeight: 700,
                            }}
                        >
                            {label}
                        </Text>
                    </Cell>
                ))}
            </Row>
            {rows.map((row, index) => (
                <Row
                    key={row.id}
                    style={{
                        wrap: false,
                        backgroundColor:
                            index % 2 === 1 ? "#f2f2f2" : undefined,
                    }}
                >
                    {columns.map(({ label, widthPt }, columnIndex) => (
                        <Cell key={label} style={cell}>
                            {cellLines(row.values[columnIndex], widthPt).map(
                                ({ offset, text: line }) => (
                                    <Text key={offset} style={text}>
                                        {line}
                                    </Text>
                                ),
                            )}
                        </Cell>
                    ))}
                </Row>
            ))}
        </Table>
    );
}
