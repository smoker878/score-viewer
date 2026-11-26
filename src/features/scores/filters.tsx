import { useId } from "react";

import { Checkbox } from "#/components/ui/checkbox";
import { Label } from "#/components/ui/label";

export function FilterOption({
    children,
    checked,
    onChange,
}: {
    children: string;
    checked: boolean | "indeterminate";
    onChange: (checked: boolean) => void;
}) {
    const id = useId();
    return (
        <Label
            htmlFor={id}
            className="min-h-11 max-w-full cursor-pointer gap-2 rounded-md border bg-background px-3 py-2 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5"
        >
            <Checkbox
                id={id}
                checked={checked}
                onCheckedChange={(value) => onChange(value === true)}
            />
            <span className="min-w-0 break-all">{children}</span>
        </Label>
    );
}

export function toggleOption<T>(current: T[], item: T, checked: boolean) {
    return checked
        ? [...current, item]
        : current.filter((value) => value !== item);
}
