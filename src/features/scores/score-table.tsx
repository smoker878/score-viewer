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
import { useAppTranslation } from "#/lib/i18n";
import type { ScoreSubject } from "#/shared/score-subjects";
import { reportColumnLabel } from "#/shared/score-subjects";

import type { ScoreEntry } from "./api";
import { FilterOption } from "./filters";
import { ScorePagination } from "./score-pagination";
import { formatScore, rankScores, scoreOf } from "./view-model";

type TableRow = ScoreEntry & { gradeRank?: number; classRank?: number };
const column = createColumnHelper<TableRow>();
const rankFields = ["gradeRank", "classRank"] as const;

export function ScoreTable({
    rows,
    allRows,
    subjects,
}: {
    rows: ScoreEntry[];
    allRows: ScoreEntry[];
    subjects: ScoreSubject[];
}) {
    const { t } = useAppTranslation();
    const { columns, optionalFields } = useMemo(() => {
        const subjectFields = subjects.map(({ label }, index) => ({
            id: `subject-${index}`,
            label,
        }));
        const ranks = rankFields.map((id) => ({
            id,
            label: reportColumnLabel(subjects, t(id)),
        }));
        const columns = [
            column.accessor("classroom", { header: t("classroom") }),
            column.accessor("seat", { header: t("seat") }),
            column.accessor("name", { header: t("studentName") }),
            ...subjectFields.map(({ id, label }, index) =>
                column.accessor((row) => scoreOf(row, index), {
                    id,
                    header: label,
                    cell: ({ getValue }) => formatScore(getValue()),
                }),
            ),
            column.accessor((row) => scoreOf(row, -1), {
                id: "total",
                header: reportColumnLabel(subjects, t("totalScore")),
                cell: ({ getValue }) => (
                    <strong>{formatScore(getValue())}</strong>
                ),
            }),
            ...ranks.map(({ id, label }) =>
                column.accessor(id, { header: label, sortDescFirst: false }),
            ),
        ];
        return { columns, optionalFields: [...subjectFields, ...ranks] };
    }, [subjects, t]);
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
    const pageCount = table.getPageCount();
    return (
        <section className="space-y-4">
            <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">
                    {t("displayedColumns")}
                </legend>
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
                <Label htmlFor="student-search">{t("searchStudents")}</Label>
                <Input
                    id="student-search"
                    className="min-h-11"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
            </div>
            <ScorePagination
                label={t("upperPagination")}
                pageIndex={pageIndex}
                pageCount={pageCount}
                onPageChange={table.setPageIndex}
            />
            <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
                <table className="w-full whitespace-nowrap text-center text-sm">
                    <caption className="sr-only">{t("studentScores")}</caption>
                    <thead className="bg-primary/5 text-muted-foreground">
                        {table.getHeaderGroups().map((group) => (
                            <tr key={group.id}>
                                <th
                                    scope="col"
                                    className="px-4 text-center font-medium"
                                >
                                    {t("rowNumber")}
                                </th>
                                {group.headers.map((header) => {
                                    const sort = header.column.getIsSorted();
                                    const Icon =
                                        sort === "asc"
                                            ? ArrowUp
                                            : sort === "desc"
                                              ? ArrowDown
                                              : ArrowUpDown;
                                    const columnId = header.column.id;
                                    const compact =
                                        columnId === "seat" ||
                                        columnId === "name";
                                    return (
                                        <th
                                            key={header.id}
                                            scope="col"
                                            className={`px-1 text-center ${compact ? "w-px" : ""} ${sort || columnId === "total" ? "bg-primary/5 text-primary" : ""}`}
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
                                                size={
                                                    compact ? "sm" : "default"
                                                }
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
                    <tbody className="tabular-nums">
                        {table.getRowModel().rows.map((row, index) => (
                            <tr
                                key={row.original.id}
                                className="border-t hover:bg-primary/5"
                            >
                                <td className="px-4 py-2.5 text-muted-foreground">
                                    {pageIndex * pageSize + index + 1}
                                </td>
                                {row.getVisibleCells().map((cell) => (
                                    <td
                                        key={cell.id}
                                        className={`py-2.5 ${cell.column.id === "seat" || cell.column.id === "name" ? "px-2" : "px-4"} ${cell.column.id === "total" ? "bg-primary/5 text-primary" : ""}`}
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
                                    className="px-4 py-8 text-muted-foreground"
                                >
                                    {search
                                        ? t("noMatchingStudents")
                                        : t("selectAtLeastOneClass")}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <p aria-live="polite" className="text-sm text-muted-foreground">
                {search.trim()
                    ? t("matchingStudents", {
                          found: data.length,
                          total: rows.length,
                      })
                    : t("totalStudents", { count: data.length })}
            </p>
            <ScorePagination
                label={t("lowerPagination")}
                pageIndex={pageIndex}
                pageCount={pageCount}
                onPageChange={table.setPageIndex}
            />
        </section>
    );
}
