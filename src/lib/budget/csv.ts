import { centsToInput, isISODate, parseMoney } from "./format";
import type { Kind } from "./types";

export type CsvTransaction = {
  kind: Kind;
  amountCents: number;
  category: string;
  note: string;
  date: string;
};

const HEADER = ["date", "type", "amount", "category", "note"];

function escapeCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function transactionsToCsv(
  rows: Array<CsvTransaction & { createdAt: number }>,
): string {
  const lines = [[...HEADER]];
  const sorted = [...rows].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt,
  );
  for (const row of sorted) {
    lines.push([
      row.date,
      row.kind,
      centsToInput(row.amountCents),
      row.category,
      row.note,
    ]);
  }
  return `\uFEFF${lines.map((line) => line.map(escapeCell).join(",")).join("\r\n")}\r\n`;
}

function parseRecords(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const char = src[i];
    if (quoted) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((record) => record.some((value) => value.trim() !== ""));
}

export function csvToTransactions(text: string): { rows: CsvTransaction[]; errors: string[] } {
  const records = parseRecords(text);
  const errors: string[] = [];
  if (records.length === 0) return { rows: [], errors: ["The file is empty."] };
  const header = records[0].map((value) => value.trim().toLowerCase());
  const index = new Map(header.map((name, position) => [name, position]));
  if (!HEADER.every((name) => index.has(name))) {
    return { rows: [], errors: ["The first row must be date, type, amount, category, note."] };
  }
  const rows: CsvTransaction[] = [];
  const limit = Math.min(records.length, 5001);
  if (records.length > 5001) errors.push("Only the first 5000 entries were read.");
  for (let line = 1; line < limit; line++) {
    const record = records[line];
    const cell = (name: string) => (record[index.get(name) ?? -1] ?? "").trim();
    const date = cell("date");
    const type = cell("type").toLowerCase();
    const amount = parseMoney(cell("amount"));
    const category = cell("category").slice(0, 40);
    const note = cell("note");
    const kind: Kind | null = type === "income" || type === "i" ? "income" : type === "expense" || type === "e" ? "expense" : null;
    if (!isISODate(date) || kind == null || amount == null) {
      if (errors.length < 8) errors.push(`Line ${line + 1} could not be read.`);
      continue;
    }
    rows.push({ kind, amountCents: amount, category: category || "Other", note, date });
  }
  return { rows, errors };
}
