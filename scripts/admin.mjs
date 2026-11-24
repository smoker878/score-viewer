import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

import { ZodError } from "zod";

import { getDatabasePath, parseEnv } from "../src/env.ts";
import {
    createAdmin,
    listAdmins,
    resetAdminPassword,
} from "../src/server/auth/admin.ts";
import { createAuth } from "../src/server/auth/service.ts";
import { createDb } from "../src/server/lib/db/index.ts";
import { openDatabase } from "../src/server/lib/db/sqlite.ts";

const [command, ...extra] = process.argv.slice(2);
const help =
    "使用方式：pnpm admin <create|list|reset-password>\n帳號和密碼由互動提示輸入。";
if (!command || command === "--help") {
    console.log(help);
} else if (
    extra.length ||
    !["create", "list", "reset-password"].includes(command)
) {
    console.error(help);
    process.exitCode = 1;
} else {
    let database;
    try {
        const path = resolve(getDatabasePath(process.env));
        if (command === "list") {
            database = openDatabase(path);
            const admins = listAdmins(createDb(database));
            console.log(
                admins.length
                    ? admins.map(({ username }) => username).join("\n")
                    : "尚無管理員",
            );
        } else {
            if (!process.stdin.isTTY || !process.stdout.isTTY)
                throw new Error("請在互動式終端機執行");
            const env = parseEnv(process.env);
            const visible = createInterface({
                input: process.stdin,
                output: process.stdout,
            });
            let username;
            try {
                console.log(`SQLite：${path}`);
                if ((await visible.question("輸入 yes 確認目標：")) !== "yes")
                    throw new Error("已取消");
                username = await visible.question("管理員帳號：");
            } finally {
                visible.close();
            }
            const hidden = createInterface({
                input: process.stdin,
                output: new Writable({
                    write(_chunk, _encoding, callback) {
                        callback();
                    },
                }),
                terminal: true,
            });
            let password;
            try {
                process.stdout.write("密碼（隱藏）：");
                password = await hidden.question("");
                process.stdout.write("\n再輸入一次密碼（隱藏）：");
                if ((await hidden.question("")) !== password)
                    throw new Error("兩次密碼不一致");
            } finally {
                hidden.close();
                process.stdout.write("\n");
            }
            database = openDatabase(path);
            const db = createDb(database);
            const auth = createAuth(db, env);
            const input = { username, password };
            if (command === "create") {
                console.log(
                    `已建立管理員：${await createAdmin(db, auth, input)}`,
                );
            } else {
                console.log(
                    `已重設密碼並撤銷舊登入：${await resetAdminPassword(db, auth, input)}`,
                );
            }
        }
    } catch (error) {
        console.error(
            error instanceof ZodError
                ? error.issues.map(({ message }) => message).join("、")
                : error instanceof Error &&
                    [
                        "已取消",
                        "帳號已存在",
                        "找不到該管理員",
                        "兩次密碼不一致",
                        "請在互動式終端機執行",
                        "該帳號的密碼記錄異常，未修改資料",
                    ].includes(error.message)
                  ? error.message
                  : "操作失敗，請檢查 SQLite 路徑、資料庫 migration 與環境設定。",
        );
        process.exitCode = 1;
    } finally {
        database?.close();
    }
}
