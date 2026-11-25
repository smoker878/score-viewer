import { cn } from "cn";
import type { ComponentProps } from "react";

import { Button } from "#/components/ui/button";

function Pagination({ className, ...props }: ComponentProps<"nav">) {
    return (
        <nav
            data-slot="pagination"
            className={cn("mx-auto flex w-full justify-center", className)}
            {...props}
        />
    );
}

function PaginationContent({ className, ...props }: ComponentProps<"ul">) {
    return (
        <ul
            data-slot="pagination-content"
            className={cn("flex flex-row items-center gap-1", className)}
            {...props}
        />
    );
}

function PaginationItem(props: ComponentProps<"li">) {
    return <li data-slot="pagination-item" {...props} />;
}

function PaginationButton({
    isActive,
    ...props
}: ComponentProps<typeof Button> & { isActive?: boolean }) {
    return (
        <Button
            type="button"
            size="icon"
            variant={isActive ? "default" : "ghost"}
            aria-current={isActive ? "page" : undefined}
            data-slot="pagination-button"
            {...props}
        />
    );
}

export { Pagination, PaginationButton, PaginationContent, PaginationItem };
