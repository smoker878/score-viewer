import { Check, Languages } from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { Button } from "#/components/ui/button";
import {
    defaultLanguage,
    isLanguage,
    languageStorageKey,
    languages,
    useAppTranslation,
} from "#/lib/i18n";

export function LanguageMenu({
    onLanguageChange,
}: {
    onLanguageChange?: (language: string) => void;
}) {
    const { t, i18n, language: current } = useAppTranslation();
    const language = isLanguage(current) ? current : defaultLanguage;
    const label = t("language", { language: languages[language] });

    function changeLanguage(value: string) {
        if (!isLanguage(value) || value === language) return;
        void i18n.changeLanguage(value);
        onLanguageChange?.(value);
        try {
            localStorage.setItem(languageStorageKey, value);
        } catch {
            // The choice still applies to this page.
        }
    }

    return (
        <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11"
                    aria-label={label}
                    title={label}
                >
                    <Languages className="size-5" aria-hidden />
                </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    sideOffset={4}
                    className="z-50 min-w-36 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
                >
                    <DropdownMenu.RadioGroup
                        value={language}
                        onValueChange={changeLanguage}
                    >
                        {Object.entries(languages).map(([value, name]) => (
                            <DropdownMenu.RadioItem
                                key={value}
                                value={value}
                                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                            >
                                <span lang={value}>{name}</span>
                                <DropdownMenu.ItemIndicator className="ml-auto">
                                    <Check className="size-4" aria-hidden />
                                </DropdownMenu.ItemIndicator>
                            </DropdownMenu.RadioItem>
                        ))}
                    </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
