import { Cell, Row, Table, Text } from "@formepdf/react";

import type { PdfReport } from "./report-data";

// Adapted from pdfcn's Forme DataTable (MIT; see PDFCN-LICENSE.txt).
// Use Forme's native rows rather than View rows so headers repeat on page breaks.
export function PdfcnDataTable({
    columns,
    rows,
}: Pick<PdfReport, "columns" | "rows">) {
    const weight = columns.reduce((sum, column) => sum + column.weight, 0);
    const cell = { paddingHorizontal: 4, paddingVertical: 3 };
    return (
        <Table
            columns={columns.map((column) => ({
                width: { fraction: column.weight / weight },
            }))}
            style={{ width: "100%" }}
        >
            <Row header style={{ backgroundColor: "#dcecf6" }}>
                {columns.map(({ label, numeric }) => (
                    <Cell key={label} style={cell}>
                        <Text
                            style={{
                                fontSize: 9,
                                textAlign: numeric ? "right" : "left",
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
                        backgroundColor: index % 2 ? "#f2f6f9" : "#ffffff",
                    }}
                >
                    {columns.map(({ label, numeric }, columnIndex) => (
                        <Cell key={label} style={cell}>
                            <Text
                                style={{
                                    fontSize: 9,
                                    textAlign: numeric ? "right" : "left",
                                }}
                            >
                                {row.values[columnIndex]}
                            </Text>
                        </Cell>
                    ))}
                </Row>
            ))}
        </Table>
    );
}
