import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

import {
    Pagination,
    PaginationButton,
    PaginationContent,
    PaginationItem,
} from "#/components/ui/pagination";
import { useAppTranslation } from "#/lib/i18n";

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
    const { t } = useAppTranslation();
    const navRef = useRef<HTMLElement>(null);
    const contentRef = useRef<HTMLUListElement>(null);
    const focusOnPage = useRef<number | null>(null);
    const [fittingButtons, setFittingButtons] = useState(maxVisiblePages + 2);
    const canPaginate = pageCount > 1 && pageIndex < pageCount;

    useLayoutEffect(() => {
        const nav = navRef.current;
        const content = contentRef.current;
        if (!canPaginate || !nav || !content) return;

        function fitButtons(width: number, list: HTMLUListElement) {
            const buttonWidth =
                list.firstElementChild?.getBoundingClientRect().width;
            if (!buttonWidth) return;
            const gap =
                Number.parseFloat(getComputedStyle(list).columnGap) || 0;
            setFittingButtons(Math.floor((width + gap) / (buttonWidth + gap)));
        }

        fitButtons(nav.getBoundingClientRect().width, content);
        const observer = new ResizeObserver(([entry]) => {
            if (entry) fitButtons(entry.contentRect.width, content);
        });
        observer.observe(nav);
        return () => observer.disconnect();
    }, [canPaginate]);

    useLayoutEffect(() => {
        if (focusOnPage.current !== pageIndex) return;
        focusOnPage.current = null;
        contentRef.current
            ?.querySelector<HTMLButtonElement>('[aria-current="page"]')
            ?.focus();
    }, [pageIndex]);

    if (!canPaginate) return null;

    const lastPageIndex = pageCount - 1;
    const hasPrevious = pageIndex > 0;
    const hasNext = pageIndex < lastPageIndex;
    const arrowCount = Number(hasPrevious) + Number(hasNext);
    const visiblePages = Math.min(
        maxVisiblePages,
        pageCount,
        Math.max(1, fittingButtons - arrowCount),
    );
    const firstPageIndex = Math.max(
        0,
        Math.min(
            pageIndex - Math.floor(visiblePages / 2),
            pageCount - visiblePages,
        ),
    );
    function changePageFromArrow(index: number) {
        // Keep keyboard focus in this pagination when the arrow disappears.
        if (index === 0 || index === lastPageIndex) {
            focusOnPage.current = index;
        }
        onPageChange(index);
    }

    return (
        <Pagination ref={navRef} aria-label={label}>
            <PaginationContent ref={contentRef}>
                {hasPrevious && (
                    <PaginationItem>
                        <PaginationButton
                            aria-label={t("previousPage")}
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
                                aria-label={t("pageNumber", {
                                    page: index + 1,
                                })}
                                className="size-11 tabular-nums"
                                onClick={() => onPageChange(index)}
                            >
                                {index + 1}
                            </PaginationButton>
                        </PaginationItem>
                    );
                })}
                {hasNext && (
                    <PaginationItem>
                        <PaginationButton
                            aria-label={t("nextPage")}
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
