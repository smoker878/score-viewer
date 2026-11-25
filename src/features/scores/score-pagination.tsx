import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";

import {
    Pagination,
    PaginationButton,
    PaginationContent,
    PaginationItem,
} from "#/components/ui/pagination";

const maxVisiblePages = 10;

export function ScorePagination({
    label,
    pageIndex,
    pageCount,
    onPageChange,
}: {
    label: string;
    pageIndex: number;
    pageCount: number;
    onPageChange: (pageIndex: number) => void;
}) {
    const contentRef = useRef<HTMLUListElement>(null);

    if (pageCount <= 1 || pageIndex >= pageCount) return null;

    const visiblePages = Math.min(maxVisiblePages, pageCount);
    const firstPageIndex = Math.max(
        0,
        Math.min(
            pageIndex - Math.floor(visiblePages / 2),
            pageCount - visiblePages,
        ),
    );
    const lastPageIndex = pageCount - 1;

    function changePageFromArrow(index: number) {
        // Keep keyboard focus in this pagination when the arrow disappears.
        if (index === 0 || index === lastPageIndex) {
            contentRef.current
                ?.querySelector<HTMLButtonElement>(
                    `[data-page-index="${index}"]`,
                )
                ?.focus();
        }
        onPageChange(index);
    }

    return (
        <Pagination aria-label={label}>
            <PaginationContent
                ref={contentRef}
                className="flex-wrap justify-center"
            >
                {pageIndex > 0 && (
                    <PaginationItem>
                        <PaginationButton
                            aria-label="上一頁"
                            className="size-11"
                            onClick={() => changePageFromArrow(pageIndex - 1)}
                        >
                            <ChevronLeft aria-hidden />
                        </PaginationButton>
                    </PaginationItem>
                )}
                {Array.from({ length: visiblePages }, (_, offset) => {
                    const index = firstPageIndex + offset;
                    return (
                        <PaginationItem key={index}>
                            <PaginationButton
                                isActive={index === pageIndex}
                                aria-label={`第 ${index + 1} 頁`}
                                className="size-11 tabular-nums"
                                data-page-index={index}
                                onClick={() => onPageChange(index)}
                            >
                                {index + 1}
                            </PaginationButton>
                        </PaginationItem>
                    );
                })}
                {pageIndex < lastPageIndex && (
                    <PaginationItem>
                        <PaginationButton
                            aria-label="下一頁"
                            className="size-11"
                            onClick={() => changePageFromArrow(pageIndex + 1)}
                        >
                            <ChevronRight aria-hidden />
                        </PaginationButton>
                    </PaginationItem>
                )}
            </PaginationContent>
        </Pagination>
    );
}
