import { CsvError, readScoreCsv } from "#/shared/score-csv";
import type { ScoreSubject } from "#/shared/score-subjects";
import { decimalScorePattern } from "#/shared/score-subjects";

export function parseScores(text: string, subjects: readonly ScoreSubject[]) {
    const { header, labels, input } = readScoreCsv(text);
    if (
        labels.length !== subjects.length ||
        labels.some((label, index) => label !== subjects[index].label)
    ) {
        throw new CsvError("科目滿分設定必須與 CSV 表頭的科目及順序一致");
    }

    const classroomIndex = header.indexOf("班級");
    const seatIndex = header.indexOf("座號");
    const nameIndex = header.indexOf("姓名");
    const subjectColumns = subjects.map((subject) => ({
        ...subject,
        index: header.indexOf(subject.label),
    }));
    const seen = new Set<string>();
    const rows = [];
    for (const { fields, line } of input) {
        if (rows.length >= 5000) throw new CsvError("每份成績單最多 5,000 筆");
        if (fields.length !== header.length)
            throw new CsvError(`第 ${line} 列：欄位數不符`);
        const invalid = (field: string, message: string) =>
            new CsvError(`第 ${line} 列，${field}：${message}`);
        const classroom = fields[classroomIndex];
        const seatText = fields[seatIndex];
        const seat = Number(seatText);
        const name = fields[nameIndex];
        if (!classroom || classroom.length > 30)
            throw invalid("班級", "必填，最多 30 字");
        if (!/^\d+$/.test(seatText) || !Number.isSafeInteger(seat) || seat < 1)
            throw invalid("座號", "必須是正整數");
        if (!name || name.length > 100)
            throw invalid("姓名", "必填，最多 100 字");
        const key = JSON.stringify([classroom, seat]);
        if (seen.has(key)) throw invalid("班級／座號", "同班座號重複");
        seen.add(key);
        const scores = subjectColumns.map(({ label, max, index }) => {
            const raw = fields[index];
            if (raw === "") return null;
            const score = Number(raw);
            const integerOnly = label === "作文";
            if (
                !decimalScorePattern.test(raw) ||
                score > max ||
                (integerOnly && !Number.isInteger(score))
            ) {
                throw invalid(
                    label,
                    `必須是 0–${max} 的${integerOnly ? "整數" : "分數（最多兩位小數）"}`,
                );
            }
            return score;
        });
        rows.push({ classroom, seat, name, scores });
    }
    if (!rows.length) throw new CsvError("CSV 沒有學生資料");
    return rows;
}
