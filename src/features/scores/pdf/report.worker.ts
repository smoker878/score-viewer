import wasmUrl from "@formepdf/core/pkg-web/forme_bg.wasm?url";
import { init, renderDocument } from "@formepdf/core/worker";
import { createElement } from "react";

import fontUrl from "../NotoSansTC.ttf?url";
import boldFontUrl from "../NotoSansTC-Bold.ttf?url";
import { buildPdfReport } from "./report-data";
import { ReportDocument } from "./report-document";
import type { PdfRequest, PdfResult } from "./report-options";

const worker = self as unknown as {
    onmessage: ((event: MessageEvent<PdfRequest>) => Promise<void>) | null;
    postMessage: (message: PdfResult, transfer?: Transferable[]) => void;
};

worker.onmessage = async ({ data }) => {
    try {
        const report = buildPdfReport(data);
        await init(new URL(wasmUrl, self.location.href));
        const bytes = Uint8Array.from(
            await renderDocument(
                createElement(ReportDocument, { report, fontUrl, boldFontUrl }),
            ),
        ).buffer;
        worker.postMessage({ bytes }, [bytes]);
    } catch {
        worker.postMessage({ failed: true });
    }
};
