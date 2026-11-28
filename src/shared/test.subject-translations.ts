import { expect, it } from "vitest";

import { displaySubjects } from "./subject-translations";

it("uses the requested translation while retaining CSV labels, order and maximums", () => {
    const subjects = [
        { label: "作文", max: 6 },
        { label: "寫作", max: 100 },
        { label: "Writing", max: 100 },
    ];
    const entries = [
        { label: "作文", translations: { en: "Writing" } },
        { label: "寫作", translations: { en: "Writing" } },
    ];
    expect(displaySubjects(subjects, entries, "en")).toEqual([
        { label: "Writing (作文)", originalLabel: "作文", max: 6 },
        { label: "Writing (寫作)", originalLabel: "寫作", max: 100 },
        { label: "Writing", originalLabel: "Writing", max: 100 },
    ]);
    expect(displaySubjects(subjects, entries, "zh-Hant")).toEqual(
        subjects.map((subject) => ({
            ...subject,
            originalLabel: subject.label,
        })),
    );
});

it("distinguishes translated subjects from fixed report columns", () => {
    expect(
        displaySubjects(
            [{ label: "國文", max: 100 }],
            [{ label: "國文", translations: { en: "Name" } }],
            "en",
            ["Name"],
        ),
    ).toEqual([{ label: "Name (國文)", originalLabel: "國文", max: 100 }]);
});
