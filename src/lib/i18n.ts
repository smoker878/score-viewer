import { useHydrated } from "@tanstack/react-router";
import { createInstance } from "i18next";
import { useTranslation } from "react-i18next";

import { en, zhHant } from "./messages";

export const defaultLanguage = "zh-Hant";
export const languages = { "zh-Hant": "繁體中文", en: "English" } as const;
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

export function isLanguage(
    value: string | null,
): value is keyof typeof languages {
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

export function createI18n() {
    const i18n = createInstance();
    void i18n.init({
        lng: defaultLanguage,
        fallbackLng: defaultLanguage,
        supportedLngs: Object.keys(languages),
        initAsync: false,
        resources: {
            "zh-Hant": { translation: zhHant },
            en: { translation: en },
        },
        interpolation: { escapeValue: false },
    });
    return i18n;
}
