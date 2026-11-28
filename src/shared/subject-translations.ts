import type { AppLanguage } from "./languages";
import type { ScoreSubject } from "./score-subjects";

export type SubjectTranslation = {
    label: string;
    translations: Partial<Record<AppLanguage, string>>;
};

export type SubjectTranslationCatalog = {
    revision: number;
    entries: SubjectTranslation[];
};

export type DisplayScoreSubject = ScoreSubject & { originalLabel: string };

export function displaySubjects(
    subjects: readonly ScoreSubject[],
    entries: readonly SubjectTranslation[],
    language: AppLanguage,
    reservedLabels: readonly string[] = [],
): DisplayScoreSubject[] {
    const translations = new Map(
        entries.map(({ label, translations }) => [
            label,
            translations[language],
        ]),
    );
    const labels = subjects.map(
        ({ label }) => translations.get(label) || label,
    );
    const counts = new Map<string, number>();
    for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
    const reserved = new Set(reservedLabels);
    const used = new Set([...labels, ...reserved]);

    return subjects.map(({ label, max }, index) => {
        let display = labels[index];
        // Charts group by displayed label, so keep subjects distinct.
        if (
            display !== label &&
            ((counts.get(display) ?? 0) > 1 || reserved.has(display))
        ) {
            const suffix = ` (${label})`;
            do {
                display += suffix;
            } while (used.has(display));
            used.add(display);
        }
        return { label: display, originalLabel: label, max };
    });
}
