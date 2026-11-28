import { createInstance } from "i18next";

import { en, zhHant } from "./messages";

export const defaultLanguage = "zh-Hant";
export const languages = { "zh-Hant": "繁體中文", en: "English" } as const;
export type AppLanguage = keyof typeof languages;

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
