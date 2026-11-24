import { subjects } from "#/shared/score-subjects";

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

export function parseScores(text: string) {
    const input = records(text);
    const header = input.next().value?.fields;
    const expected = [
        "班級",
        "座號",
        "姓名",
        ...subjects.map(({ label }) => label),
    ];
    if (
        header?.length !== expected.length ||
        expected.some((name) => !header.includes(name))
    ) {
        throw new CsvError(`表頭必須包含且不得重複：${expected.join("、")}`);
    }
    const seen = new Set<string>();
    const rows = [];
    for (const { fields, line } of input) {
        if (rows.length >= 5000) throw new CsvError("每份成績單最多 5,000 筆");
        if (fields.length !== header.length)
            throw new CsvError(`第 ${line} 列：欄位數不符`);
        const get = (name: string) => fields[header.indexOf(name)] ?? "";
        const invalid = (field: string, message: string) =>
            new CsvError(`第 ${line} 列，${field}：${message}`);
        const classroom = get("班級");
        const seatText = get("座號");
        const seat = Number(seatText);
        const name = get("姓名");
        if (!classroom || classroom.length > 30)
            throw invalid("班級", "必填，最多 30 字");
        if (
            !/^\d+$/.test(seatText) ||
            !Number.isSafeInteger(seat) ||
            seat < 1
        ) {
            throw invalid("座號", "必須是正整數");
        }
        if (!name || name.length > 100)
            throw invalid("姓名", "必填，最多 100 字");
        const key = JSON.stringify([classroom, seat]);
        if (seen.has(key)) throw invalid("班級／座號", "同班座號重複");
        seen.add(key);
        const scores = subjects.map(({ label, max }) => {
            const raw = get(label);
            if (raw === "") return null;
            const score = Number(raw);
            if (
                !/^\d+(?:\.\d{1,2})?$/.test(raw) ||
                score > max ||
                (label === "作文" && !Number.isInteger(score))
            ) {
                throw invalid(
                    label,
                    `必須是 0–${max} 的${label === "作文" ? "整數" : "分數（最多兩位小數）"}`,
                );
            }
            return score;
        });
        rows.push({ classroom, seat, name, scores });
    }
    if (!rows.length) throw new CsvError("CSV 沒有學生資料");
    return rows;
}
