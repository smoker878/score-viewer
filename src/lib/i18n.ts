import { useHydrated } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import type { AppLanguage } from "./i18n-core";
import { defaultLanguage, languages } from "./i18n-core";

export { createI18n, defaultLanguage, languages } from "./i18n-core";
export const languageStorageKey = "score-viewer-language";

export function useAppTranslation() {
    // A route may hydrate after the root has already applied the preference.
    const hydrated = useHydrated();
    const translation = useTranslation(undefined, {
        lng: hydrated ? undefined : defaultLanguage,
    });
    return {
        ...translation,
        language: hydrated ? translation.i18n.language : defaultLanguage,
    };
}

export function isLanguage(value: string | null): value is AppLanguage {
    return value !== null && Object.hasOwn(languages, value);
}

export function preferredLanguage() {
    try {
        const saved = localStorage.getItem(languageStorageKey);
        if (isLanguage(saved)) return saved;
    } catch {
        // Browser language preferences still work when storage is unavailable.
    }

    for (const language of navigator.languages) {
        const tag = language.toLowerCase();
        if (tag === "en" || tag.startsWith("en-")) return "en";
        if (/^zh(?:$|-(?:hant|tw|hk|mo)(?:-|$))/.test(tag)) {
            return defaultLanguage;
        }
    }
    return defaultLanguage;
}
