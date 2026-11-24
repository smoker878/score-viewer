import type { QueryClient } from "@tanstack/react-query";

export function privateQueryKey(userId: string) {
    return ["private", userId] as const;
}

export async function clearPrivateCache(client: QueryClient, userId?: string) {
    const queryKey = userId ? privateQueryKey(userId) : ["private"];
    await client.cancelQueries({ queryKey });
    client.removeQueries({ queryKey });
}
