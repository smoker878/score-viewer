import { Check, Minus } from "lucide-react";
import { Checkbox as Primitive } from "radix-ui";
import type { ComponentProps } from "react";

export function Checkbox(props: ComponentProps<typeof Primitive.Root>) {
    return (
        <Primitive.Root
            {...props}
            className="peer grid size-4 shrink-0 place-items-center rounded-[4px] border border-input shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground"
        >
            <Primitive.Indicator>
                {props.checked === "indeterminate" ? (
                    <Minus className="size-3.5" />
                ) : (
                    <Check className="size-3.5" />
                )}
            </Primitive.Indicator>
        </Primitive.Root>
    );
}
