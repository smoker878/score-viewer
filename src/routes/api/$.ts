import { createFileRoute } from "@tanstack/react-router";

import { handleApiRequest } from "#/server/runtime";

const handle = ({ request }: { request: Request }) => {
    return handleApiRequest(request);
};

export const Route = createFileRoute("/api/$")({
    server: {
        handlers: {
            GET: handle,
            POST: handle,
            PUT: handle,
            DELETE: handle,
            PATCH: handle,
            OPTIONS: handle,
        },
    },
});

// ------------------

// import { createFileRoute } from "@tanstack/react-router"
//
// import {Hono} from "hono"
//
// const bootId = crypto.randomUUID()
// console.log("bootId", bootId)
// function burnCPU(iterations = 3_000_000) {
//     let x = 0
//     for (let i = 0; i < iterations; i++) {
//         x = (x + Math.sqrt(i)) % 1000
//     }
//     return x // 回傳結果，避免被最佳化掉
// }
//
// function createApp() {
//     const app = new Hono().basePath("/api")
//     const burned = burnCPU() // 模擬模組作用域的繁重匯入
//     app.get("/", (c) => c.text(`hello ${burned} ${bootId}`))
//     return app
// }
// const app: ReturnType<typeof createApp> = createApp();
//
// const handle = ({ request }: { request: Request }) => {
//     return app.fetch(request);
// };
//
// export const Route = createFileRoute("/api/$")({
//     server: {
//         handlers: {
//             GET: handle,
//             POST: handle,
//             PUT: handle,
//             DELETE: handle,
//             PATCH: handle,
//             OPTIONS: handle,
//         },
//     },
// })
