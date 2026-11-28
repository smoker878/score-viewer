import { createInstance } from "i18next";

import { appLanguages, defaultLanguage } from "#/shared/languages";

import { en, zhHant } from "./messages";

export type { AppLanguage } from "#/shared/languages";
export { defaultLanguage, languages } from "#/shared/languages";

export function createI18n() {
    const i18n = createInstance();
    void i18n.init({
        lng: defaultLanguage,
        fallbackLng: defaultLanguage,
        supportedLngs: appLanguages,
        initAsync: false,
        resources: {
            "zh-Hant": { translation: zhHant },
            en: { translation: en },
        },
        interpolation: { escapeValue: false },
    });
    return i18n;
}
