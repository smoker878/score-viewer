import { Check, Monitor, Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useEffect, useState } from "react";

import { Button } from "#/components/ui/button";
import { useAppTranslation } from "#/lib/i18n";

const options = {
    light: { label: "light", icon: Sun },
    dark: { label: "dark", icon: Moon },
    system: { label: "systemTheme", icon: Monitor },
} as const;

type Theme = keyof typeof options;

export function ThemeMenu() {
    const { t } = useAppTranslation();
    const [theme, setTheme] = useState<Theme>("system");

    useEffect(() => {
        const preference = document.documentElement.dataset.theme;
        setTheme(
            preference === "light" || preference === "dark"
                ? preference
                : "system",
        );
    }, []);

    function changeTheme(value: string) {
        if (value !== "light" && value !== "dark" && value !== "system") return;

        const root = document.documentElement;
        if (value === "system") delete root.dataset.theme;
        else root.dataset.theme = value;
        setTheme(value);

        try {
            localStorage.setItem("score-viewer-theme", value);
        } catch {
            // The choice still applies to the current document.
        }
    }

    const { icon: ThemeIcon, label } = options[theme];
    const triggerLabel = t("theme", { theme: t(label) });
    return (
        <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11"
                    aria-label={triggerLabel}
                    title={triggerLabel}
                >
                    <ThemeIcon className="size-5" aria-hidden />
                </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    sideOffset={4}
                    className="z-50 min-w-36 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
                >
                    <DropdownMenu.RadioGroup
                        value={theme}
                        onValueChange={changeTheme}
                    >
                        {Object.entries(options).map(
                            ([value, { icon: Icon, label: optionLabel }]) => (
                                <DropdownMenu.RadioItem
                                    key={value}
                                    value={value}
                                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                                >
                                    <Icon className="size-4" aria-hidden />
                                    {t(optionLabel)}
                                    <DropdownMenu.ItemIndicator className="ml-auto">
                                        <Check className="size-4" aria-hidden />
                                    </DropdownMenu.ItemIndicator>
                                </DropdownMenu.RadioItem>
                            ),
                        )}
                    </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
