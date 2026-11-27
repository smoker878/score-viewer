import {
    inferAdditionalFields,
    usernameClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

let skippedSessionCheck = false;

export function consumeSkippedSessionCheck() {
    const skipped = skippedSessionCheck;
    skippedSessionCheck = false;
    return skipped;
}

export const authClient = createAuthClient({
    fetchOptions: {
        customFetchImpl: (input, init) => {
            if (typeof window !== "undefined") {
                const url = new URL(input.toString(), window.location.origin);
                const path = window.location.pathname;
                // Better Auth keeps its refresh listeners briefly after unmount.
                if (
                    url.pathname === "/api/auth/get-session" &&
                    path !== "/login" &&
                    !path.startsWith("/login/")
                ) {
                    skippedSessionCheck = true;
                    return Promise.resolve(Response.json(null));
                }
            }
            return fetch(input, init);
        },
    },
    plugins: [
        usernameClient(),
        inferAdditionalFields({
            user: { isAdmin: { type: "boolean", required: false } },
        }),
    ],
});

export const { useSession } = authClient;
