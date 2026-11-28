import { type AppLanguage, appLanguages, defaultLanguage } from "./languages";

type ReportTitleLanguage = Exclude<AppLanguage, typeof defaultLanguage>;

export const reportTitleLanguages = appLanguages.filter(
    (language) => language !== defaultLanguage,
);
export const reportTitleLimit = 250;
export type ReportTitleTranslations = Partial<
    Record<ReportTitleLanguage, string>
>;

type ReportTitle = {
    title: string;
    titleTranslations: ReportTitleTranslations;
};

export function reportDisplayTitle(report: ReportTitle, language: string) {
    const locale = reportTitleLanguages.find((locale) => locale === language);
    const translation = locale && report.titleTranslations[locale];
    const translatedPath = translation
        ? translation
              .split("/")
              .map((part) => part.trim())
              .filter(Boolean)
              .join("/")
        : "";
    return translatedPath || report.title;
}

export function reportDisplayName(report: ReportTitle, language: string) {
    const title = reportDisplayTitle(report, language);
    return title.slice(title.lastIndexOf("/") + 1);
}
