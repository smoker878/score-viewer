import { randomUUID } from "node:crypto";

import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";

import type { AppDB } from "../lib/db/index.ts";
import { account, session, user } from "./model.ts";
import type { Auth } from "./service.ts";

const usernameSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,30}$/, "帳號須為 3–30 個英數字或底線");
const passwordSchema = z
    .string()
    .min(8, "密碼至少 8 個字元")
    .max(128, "密碼最多 128 個字元");

export function listAdmins(db: AppDB) {
    return db
        .select({ username: user.username })
        .from(user)
        .where(eq(user.isAdmin, true))
        .orderBy(asc(user.username))
        .all();
}

export async function createAdmin(
    db: AppDB,
    auth: Auth,
    input: { username: string; password: string },
) {
    const username = usernameSchema.parse(input.username);
    const password = passwordSchema.parse(input.password);
    const hash = await (await auth.$context).password.hash(password);
    const id = randomUUID();
    return db.transaction((tx) => {
        const created = tx
            .insert(user)
            .values({
                id,
                username,
                displayUsername: username,
                name: username,
                email: `${id}@score-viewer.invalid`,
                isAdmin: true,
            })
            .onConflictDoNothing({ target: user.username })
            .returning({ id: user.id })
            .get();
        if (!created) throw new Error("帳號已存在");
        tx.insert(account)
            .values({
                id: randomUUID(),
                accountId: id,
                userId: id,
                providerId: "credential",
                password: hash,
            })
            .run();
        return username;
    });
}

export async function resetAdminPassword(
    db: AppDB,
    auth: Auth,
    input: { username: string; password: string },
) {
    const username = usernameSchema.parse(input.username);
    const password = passwordSchema.parse(input.password);
    const hash = await (await auth.$context).password.hash(password);
    db.transaction((tx) => {
        const admin = tx
            .select({ id: user.id })
            .from(user)
            .where(and(eq(user.username, username), eq(user.isAdmin, true)))
            .get();
        if (!admin) throw new Error("找不到該管理員");
        const result = tx
            .update(account)
            .set({ password: hash })
            .where(
                and(
                    eq(account.userId, admin.id),
                    eq(account.providerId, "credential"),
                ),
            )
            .run();
        if (result.changes !== 1)
            throw new Error("該帳號的密碼記錄異常，未修改資料");
        tx.delete(session).where(eq(session.userId, admin.id)).run();
    });
    return username;
}
