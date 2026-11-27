import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useRef, useState } from "react";

import {
    authClient,
    consumeSkippedSessionCheck,
    useSession,
} from "#/lib/auth-client";
import { clearPrivateCache } from "#/lib/private-cache";

function useAuthState() {
    const state = useSession();
    const client = useQueryClient();
    const previousUser = useRef<string | undefined>(undefined);
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [signOutError, setSignOutError] = useState<Error | null>(null);
    const userId = state.error ? undefined : state.data?.user.id;
    const { refetch } = state;

    useEffect(() => {
        if (consumeSkippedSessionCheck()) void refetch();
    }, [refetch]);

    useEffect(() => {
        const oldUser = previousUser.current;
        previousUser.current = userId;
        if (oldUser && oldUser !== userId)
            void clearPrivateCache(client, oldUser);
    }, [client, userId]);

    useEffect(() => {
        return () => {
            void clearPrivateCache(client);
        };
    }, [client]);

    async function signOut() {
        if (isSigningOut) return;
        setIsSigningOut(true);
        setSignOutError(null);
        try {
            const result = await authClient.signOut();
            if (result.error)
                throw new Error(result.error.message ?? "登出失敗，請重試");
            await clearPrivateCache(client);
            await state.refetch();
        } catch {
            setSignOutError(new Error("登出失敗，請檢查連線後重試"));
        } finally {
            setIsSigningOut(false);
        }
    }
    return { ...state, isSigningOut, signOutError, signOut };
}

const SessionContext = createContext<ReturnType<typeof useAuthState> | null>(
    null,
);

export function SessionProvider({ children }: { children: ReactNode }) {
    const state = useAuthState();
    return (
        <SessionContext.Provider value={state}>
            {children}
        </SessionContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(SessionContext);
    if (!context) throw new Error("useAuth requires SessionProvider");
    return context;
}
