export class CsvError extends Error {}

function* records(text: string) {
    const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    let fields: string[] = [];
    let value = "";
    let state: "plain" | "quoted" | "closed" = "plain";
    let line = 1;
    let start = 1;
    for (let i = 0; i <= input.length; i++) {
        const char = input[i] ?? "\n";
        if (state === "quoted") {
            if (i === input.length)
                throw new CsvError(`第 ${start} 列：引號未關閉`);
            if (char === '"' && input[i + 1] === '"') {
                value += '"';
                i++;
            } else if (char === '"') state = "closed";
            else {
                value += char;
                if (char === "\n") line++;
            }
        } else if (char === "," || char === "\n") {
            fields.push(value.trim());
            value = "";
            state = "plain";
            if (char === "\n") {
                if (fields.length !== 1 || fields[0] !== "")
                    yield { fields, line: start };
                fields = [];
                start = ++line;
            }
        } else if (char === '"' && state === "plain" && value === "") {
            state = "quoted";
        } else {
            if (char === '"' || state === "closed") {
                throw new CsvError(
                    `第 ${start} 列，第 ${fields.length + 1} 欄：引號格式錯誤`,
                );
            }
            value += char;
        }
    }
}

const identityFields = ["班級", "座號", "姓名"];

export function readScoreCsv(text: string) {
    const input = records(text);
    const header = input.next().value?.fields;
    if (!header || identityFields.some((name) => !header.includes(name))) {
        throw new CsvError("表頭必須包含班級、座號、姓名");
    }
    if (
        header.some((name) => !name) ||
        new Set(header).size !== header.length
    ) {
        throw new CsvError("表頭名稱不可空白或重複");
    }
    const labels = header.filter((name) => !identityFields.includes(name));
    if (!labels.length) throw new CsvError("CSV 至少需要一個科目欄位");
    if (labels.some((label) => label.length > subjectLabelLimit))
        throw new CsvError(`科目名稱最多 ${subjectLabelLimit} 字`);
    return { header, labels, input };
}

import { subjectLabelLimit } from "./score-subjects";
