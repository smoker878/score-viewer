import { queryOptions } from "@tanstack/react-query";

import { apiClient } from "#/lib/api-client";
import { toApiError } from "#/lib/api-error";
import type { SubjectTranslationCatalog } from "#/shared/subject-translations";

const catalog = apiClient["subject-translations"];

export const subjectTranslationsQuery = queryOptions({
    queryKey: ["subject-translations"],
    queryFn: async ({ signal }) => {
        const response = await catalog.$get(undefined, { init: { signal } });
        if (!response.ok) throw await toApiError(response);
        return (await response.json()).data;
    },
});

export async function saveSubjectTranslations(json: SubjectTranslationCatalog) {
    const response = await catalog.$put({ json });
    if (!response.ok) throw await toApiError(response);
    return (await response.json()).data;
}
