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

export function reportDisplayName(report: ReportTitle, language: string) {
    const locale = reportTitleLanguages.find((locale) => locale === language);
    const translation = locale && report.titleTranslations[locale];
    return translation || report.title.slice(report.title.lastIndexOf("/") + 1);
}

export function reportDisplayTitle(report: ReportTitle, language: string) {
    const folder = report.title.slice(0, report.title.lastIndexOf("/") + 1);
    return folder + reportDisplayName(report, language);
}
