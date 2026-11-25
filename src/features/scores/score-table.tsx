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
import { formatScore, rankScores, scoreOf } from "./view-model";

type TableRow = ScoreEntry & { gradeRank?: number; classRank?: number };
const column = createColumnHelper<TableRow>();
const optionalFields = [
    ...subjects.map(({ label }) => ({ id: label, label })),
    { id: "gradeRank", label: "總排名" },
    { id: "classRank", label: "班排" },
];
const columns = [
    column.accessor("classroom", { header: "班級" }),
    column.accessor("seat", { header: "座號" }),
    column.accessor("name", { header: "姓名" }),
    ...subjects.map(({ label }, index) =>
        column.accessor((row) => scoreOf(row, index), {
            id: label,
            header: label,
            cell: ({ getValue }) => formatScore(getValue()),
        }),
    ),
    column.accessor((row) => scoreOf(row, -1), {
        id: "total",
        header: total.label,
        cell: ({ getValue }) => <strong>{formatScore(getValue())}</strong>,
    }),
    column.accessor("gradeRank", { header: "總排名", sortDescFirst: false }),
    column.accessor("classRank", { header: "班排", sortDescFirst: false }),
];

export function ScoreTable({
    rows,
    allRows,
}: {
    rows: ScoreEntry[];
    allRows: ScoreEntry[];
}) {
    const [columnVisibility, setColumnVisibility] = useState<
        Record<string, boolean>
    >({});
    const [search, setSearch] = useState("");
    const ranks = useMemo(() => rankScores(allRows), [allRows]);
    const data = useMemo(() => {
        const text = search.trim();
        return rows
            .filter(
                (row) =>
                    row.name.includes(text) || String(row.seat).includes(text),
            )
            .map((row) => ({ ...row, ...ranks.get(row.id) }));
    }, [ranks, rows, search]);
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
    const { pageIndex, pageSize } = table.getState().pagination;
    return (
        <section className="space-y-4">
            <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">顯示欄位</legend>
                <div className="flex flex-wrap gap-2">
                    {optionalFields.map(({ id, label }) => (
                        <FilterOption
                            key={id}
                            checked={columnVisibility[id] !== false}
                            onChange={(value) => {
                                if (!value) table.getColumn(id)?.clearSorting();
                                setColumnVisibility((previous) => ({
                                    ...previous,
                                    [id]: value,
                                }));
                            }}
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
            <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
                <table className="w-full whitespace-nowrap text-sm">
                    <caption className="sr-only">學生成績明細</caption>
                    <thead className="bg-primary/5 text-muted-foreground">
                        {table.getHeaderGroups().map((group) => (
                            <tr key={group.id}>
                                <th
                                    scope="col"
                                    className="px-4 text-right font-medium"
                                >
                                    序號
                                </th>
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
                                            className={`px-1 ${numeric ? "text-right" : "text-left"} ${sort || header.column.id === "total" ? "bg-primary/5 text-primary" : ""}`}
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
                        {table.getRowModel().rows.map((row, index) => (
                            <tr
                                key={row.original.id}
                                className="border-t hover:bg-primary/5"
                            >
                                <td className="px-4 py-2.5 text-right text-muted-foreground tabular-nums">
                                    {pageIndex * pageSize + index + 1}
                                </td>
                                {row.getVisibleCells().map((cell) => (
                                    <td
                                        key={cell.id}
                                        className={`px-4 py-2.5 ${["classroom", "name"].includes(cell.column.id) ? "text-left" : "text-right tabular-nums"} ${cell.column.id === "total" ? "bg-primary/5 text-primary" : ""}`}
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
                                        table.getVisibleLeafColumns().length + 1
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
                    {search.trim()
                        ? `找到 ${data.length} 人／目前範圍共 ${rows.length} 人`
                        : `共 ${data.length} 人`}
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
