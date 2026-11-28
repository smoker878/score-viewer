import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempDisposable, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";

import { parseEnv } from "../src/env.ts";
import { createAdmin } from "../src/server/auth/admin.ts";
import { createAuth } from "../src/server/auth/service.ts";
import { createDb } from "../src/server/lib/db/index.ts";
import { openDatabase } from "../src/server/lib/db/sqlite.ts";
import { securityHeaders } from "../src/server/lib/security.ts";

const reservation = createServer().listen(0, "127.0.0.1");
await once(reservation, "listening");
const { port } = reservation.address();
await new Promise((resolve) => reservation.close(resolve));

const directory = await mkdtempDisposable(join(tmpdir(), "score-viewer-test-"));
const origin = `http://127.0.0.1:${port}`;
const config = {
    HOST: "127.0.0.1",
    PORT: String(port),
    NODE_ENV: "production",
    DB_PATH: join(directory.path, "app.sqlite"),
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
};
const account = {
    username: "smoke_test",
    password: randomBytes(18).toString("hex"),
};

let server;
let closed;

function request(path, init) {
    return fetch(origin + path, { ...init, signal: AbortSignal.timeout(3000) });
}

function post(path, body, cookie) {
    return request(path, {
        method: "POST",
        headers: {
            Origin: origin,
            "Content-Type": "application/json",
            ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify(body),
    });
}

function checkHeaders(response, path) {
    for (const [name, value] of Object.entries(securityHeaders)) {
        assert.equal(response.headers.get(name), value, `${path}: ${name}`);
    }
}

async function start() {
    server = spawn(process.execPath, ["scripts/start.mjs"], {
        env: config,
        stdio: "inherit",
    });
    closed = once(server, "exit");
    for (let attempt = 0; attempt < 50; attempt++) {
        if (server.exitCode !== null) throw new Error("Startup failed");
        const response = await request("/api/hello").catch(() => undefined);
        if (response) {
            assert.equal(response.status, 200);
            assert.ok(response.headers.has("X-Request-ID"));
            checkHeaders(response, "/api/hello");
            assert.deepEqual(await response.json(), {
                success: true,
                data: { message: "hi" },
            });
            return;
        }
        await setTimeout(100);
    }
    throw new Error("The production server did not start");
}

async function stop() {
    if (server?.exitCode === null) server.kill("SIGTERM");
    if (closed) await closed;
}

try {
    await start();
    for (const path of [
        "/",
        "/login",
        "/login/new",
        "/login/subject-translations",
        "/charts",
    ]) {
        const file = join(".output/public", path, "index.html");
        const response = await request(path);
        assert.equal(response.status, 200, path);
        checkHeaders(response, path);
        assert.equal(await response.text(), await readFile(file, "utf8"), path);
    }
    const favicon = await request("/favicon.ico");
    assert.equal(favicon.status, 200);
    checkHeaders(favicon, "/favicon.ico");
    await favicon.arrayBuffer();

    const signup = await post("/api/auth/sign-up/email", account);
    assert.equal(signup.status, 404);

    const database = openDatabase(config.DB_PATH);
    try {
        const db = createDb(database);
        const auth = createAuth(db, parseEnv(config));
        await createAdmin(db, auth, account);
    } finally {
        database.close();
    }

    await stop();
    await start();
    const login = await post("/api/auth/sign-in/username", account);
    assert.equal(login.status, 200);
    const cookie = login.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
    assert.ok(cookie.includes("session_token="));
    await login.arrayBuffer();

    const me = await request("/api/me", { headers: { Cookie: cookie } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).data.username, account.username);
    const sample = {
        title: "115年上學期/測試/二年級",
        csv: "班級,座號,姓名,資訊,實作\n201,1,虛構學生,80,90\n",
        subjects: [
            { label: "資訊", max: 100 },
            { label: "實作", max: 150 },
        ],
    };
    const save = await post("/api/reports", sample, cookie);
    assert.equal(save.status, 201);
    const {
        data: { id },
    } = await save.json();
    const editPath = `/login/${id}/edit`;
    const edit = await request(editPath, { headers: { Cookie: cookie } });
    assert.equal(edit.status, 200, editPath);
    checkHeaders(edit, editPath);
    const editShell = await edit.text();
    assert.match(editShell, /成績單後台/);
    assert.ok(!editShell.includes(sample.title));
    assert.ok(!editShell.includes("虛構學生"));

    const view = await request(`/api/reports/${id}`);
    assert.equal(view.status, 200);
    assert.equal(view.headers.get("Cache-Control"), "no-store");
    const { data } = await view.json();
    assert.deepEqual(data.subjects, sample.subjects);
    assert.deepEqual(data.rows[0].scores, [80, 90]);
    const reportPath = `/api/reports/${id}`;
    const replacement = {
        title: `${sample.title}（修正）`,
        csv: sample.csv.replace(",80,90", ",85,90"),
        subjects: sample.subjects,
    };
    const preview = await post(`${reportPath}/preview`, replacement, cookie);
    assert.equal(preview.status, 200);
    assert.equal((await preview.json()).data.students, 1);
    const update = await request(reportPath, {
        method: "PATCH",
        headers: {
            Origin: origin,
            Cookie: cookie,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(replacement),
    });
    assert.equal(update.status, 200);
    assert.deepEqual((await update.json()).data, {
        id,
        title: replacement.title,
        titleTranslations: {},
    });
    const updated = await request(reportPath);
    assert.equal((await updated.json()).data.rows[0].scores[0], 85);
    const remove = await request(reportPath, {
        method: "DELETE",
        headers: { Origin: origin, Cookie: cookie },
    });
    assert.equal(remove.status, 200);
    assert.equal((await request(reportPath)).status, 404);
    console.log("Production smoke test passed.");
} finally {
    await stop();
    await directory.remove();
}
