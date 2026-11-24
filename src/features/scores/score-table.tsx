import {
    createColumnHelper,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { subjects, total } from "#/shared/score-subjects";

import type { ScoreEntry } from "./api";
import { FilterOption } from "./filters";
import { formatScore, scoreOf } from "./view-model";

const column = createColumnHelper<ScoreEntry>();
const columns = [
    column.accessor("classroom", { header: "班級" }),
    column.accessor("seat", { header: "座號" }),
    column.accessor("name", { header: "姓名" }),
    ...subjects.map(({ label }, index) =>
        column.accessor((row) => scoreOf(row, index), {
            id: label,
            header: label,
            cell: ({ getValue, row }) =>
                row.original.scores[index] === null ? (
                    <span title="原始欄位空白，按 0 分計">
                        0<span className="text-muted-foreground">*</span>
                    </span>
                ) : (
                    formatScore(getValue())
                ),
        }),
    ),
    column.accessor((row) => scoreOf(row, -1), {
        id: "total",
        header: total.label,
        cell: ({ getValue }) => <strong>{formatScore(getValue())}</strong>,
    }),
];

export function ScoreTable({ rows }: { rows: ScoreEntry[] }) {
    const [columnVisibility, setColumnVisibility] = useState<
        Record<string, boolean>
    >({});
    const [search, setSearch] = useState("");
    const data = useMemo(
        () =>
            rows.filter((row) => {
                const text = search.trim();
                return (
                    row.name.includes(text) || String(row.seat).includes(text)
                );
            }),
        [rows, search],
    );
    const table = useReactTable({
        columns,
        data,
        state: { columnVisibility },
        onColumnVisibilityChange: setColumnVisibility,
        initialState: { pagination: { pageSize: 25 } },
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
    });
    return (
        <section className="space-y-4">
            <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">顯示科目</legend>
                <div className="flex flex-wrap gap-2">
                    {subjects.map(({ label }) => (
                        <FilterOption
                            key={label}
                            checked={columnVisibility[label] !== false}
                            onChange={(value) =>
                                setColumnVisibility((previous) => ({
                                    ...previous,
                                    [label]: value,
                                }))
                            }
                        >
                            {label}
                        </FilterOption>
                    ))}
                </div>
            </fieldset>
            <div className="max-w-xs space-y-2">
                <Label htmlFor="student-search">搜尋姓名或座號</Label>
                <Input
                    id="student-search"
                    className="min-h-11"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
            </div>
            <div className="overflow-x-auto rounded-lg border bg-card">
                <table className="w-full whitespace-nowrap text-sm">
                    <caption className="sr-only">學生成績明細</caption>
                    <thead className="bg-muted/55 text-muted-foreground">
                        {table.getHeaderGroups().map((group) => (
                            <tr key={group.id}>
                                {group.headers.map((header) => {
                                    const sort = header.column.getIsSorted();
                                    const Icon =
                                        sort === "asc"
                                            ? ArrowUp
                                            : sort === "desc"
                                              ? ArrowDown
                                              : ArrowUpDown;
                                    const numeric = ![
                                        "classroom",
                                        "name",
                                    ].includes(header.column.id);
                                    return (
                                        <th
                                            key={header.id}
                                            scope="col"
                                            className={`px-1 ${numeric ? "text-right" : "text-left"}`}
                                            aria-sort={
                                                sort === "asc"
                                                    ? "ascending"
                                                    : sort === "desc"
                                                      ? "descending"
                                                      : undefined
                                            }
                                        >
                                            <Button
                                                variant="ghost"
                                                className="min-h-11"
                                                onClick={header.column.getToggleSortingHandler()}
                                            >
                                                {flexRender(
                                                    header.column.columnDef
                                                        .header,
                                                    header.getContext(),
                                                )}
                                                <Icon
                                                    className="size-3.5"
                                                    aria-hidden
                                                />
                                            </Button>
                                        </th>
                                    );
                                })}
                            </tr>
                        ))}
                    </thead>
                    <tbody>
                        {table.getRowModel().rows.map((row) => (
                            <tr
                                key={row.original.id}
                                className="border-t hover:bg-muted/40"
                            >
                                {row.getVisibleCells().map((cell) => (
                                    <td
                                        key={cell.id}
                                        className={`px-4 py-2.5 ${["classroom", "name"].includes(cell.column.id) ? "text-left" : "text-right tabular-nums"}`}
                                    >
                                        {flexRender(
                                            cell.column.columnDef.cell,
                                            cell.getContext(),
                                        )}
                                    </td>
                                ))}
                            </tr>
                        ))}
                        {!data.length && (
                            <tr>
                                <td
                                    colSpan={
                                        table.getVisibleLeafColumns().length
                                    }
                                    className="px-4 py-8 text-center text-muted-foreground"
                                >
                                    {search
                                        ? "沒有符合的學生，請調整搜尋或班級篩選。"
                                        : "請勾選至少一個班級。"}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
                <p aria-live="polite">
                    {data.length} 筆 · * 缺分以 0 計入總成績
                </p>
                {table.getPageCount() > 1 && (
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            className="min-h-11"
                            onClick={() => table.previousPage()}
                            disabled={!table.getCanPreviousPage()}
                        >
                            上一頁
                        </Button>
                        <span>
                            {table.getState().pagination.pageIndex + 1} /{" "}
                            {table.getPageCount()}
                        </span>
                        <Button
                            variant="outline"
                            className="min-h-11"
                            onClick={() => table.nextPage()}
                            disabled={!table.getCanNextPage()}
                        >
                            下一頁
                        </Button>
                    </div>
                )}
            </div>
        </section>
    );
}
