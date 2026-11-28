import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import type { SubjectTranslation } from "#/shared/subject-translations";

export const subjectTranslationCatalog = sqliteTable(
    "subject_translation_catalog",
    {
        id: integer("id").primaryKey(),
        revision: integer("revision").notNull(),
        entries: text("entries", { mode: "json" })
            .$type<SubjectTranslation[]>()
            .notNull(),
    },
);
