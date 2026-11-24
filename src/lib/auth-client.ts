import {
    inferAdditionalFields,
    usernameClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
    plugins: [
        usernameClient(),
        inferAdditionalFields({
            user: { isAdmin: { type: "boolean", required: false } },
        }),
    ],
});

export const { useSession } = authClient;
