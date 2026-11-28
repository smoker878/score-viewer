import { createFileRoute } from "@tanstack/react-router";

import { SubjectTranslationEditor } from "#/features/scores/subject-translation-editor";

export const Route = createFileRoute("/login/subject-translations")({
    component: SubjectTranslationEditor,
});
