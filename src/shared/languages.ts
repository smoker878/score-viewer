export const defaultLanguage = "zh-Hant";
export const languages = { "zh-Hant": "繁體中文", en: "English" } as const;
export type AppLanguage = keyof typeof languages;

export const appLanguages = Object.keys(languages) as AppLanguage[];
