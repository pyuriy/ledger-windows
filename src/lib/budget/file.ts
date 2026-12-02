import type { Goal, SavedCategory, Transaction } from "./types";
import { DEFAULT_EXPENSE_CATEGORIES } from "./types";

export type LedgerFile = {
  transactions: Transaction[];
  goal: Goal;
  expenseCategories: SavedCategory[];
};

const MAX_ITEMS = 50_000;

function readGoal(goal: unknown): Goal | null {
  let name: unknown;
  let target: unknown;
  if (Array.isArray(goal)) {
    name = goal[0];
    target = goal[1];
  } else if (goal && typeof goal === "object") {
    const record = goal as { name?: unknown; targetCents?: unknown };
    name = record.name;
    target = record.targetCents;
  } else {
    return null;
  }
  const label = String(name ?? "").trim().slice(0, 40) || "Savings goal";
  const targetCents = Math.round(Number(target));
  if (!Number.isInteger(targetCents) || targetCents <= 0 || targetCents > 999_999_999) return null;
  return { name: label, targetCents };
}

function readCategories(cats: unknown): SavedCategory[] | null {
  if (cats == null) return DEFAULT_EXPENSE_CATEGORIES.map((item) => ({ ...item }));
  if (!Array.isArray(cats) || cats.length === 0 || cats.length > 24) return null;
  const seen = new Set<string>();
  const list: SavedCategory[] = [];
  for (const row of cats) {
    let id: unknown;
    let label: unknown;
    if (Array.isArray(row)) {
      id = row[0];
      label = row[1];
    } else if (row && typeof row === "object") {
      const record = row as { id?: unknown; label?: unknown };
      id = record.id;
      label = record.label;
    } else {
      return null;
    }
    if (typeof id !== "string" || id.length === 0 || id.length > 40) return null;
    if (typeof label !== "string") return null;
    const name = label.trim().slice(0, 40);
    if (!name || seen.has(id)) return null;
    seen.add(id);
    list.push({ id, label: name });
  }
  if (!seen.has("other")) list.push({ id: "other", label: "Other" });
  return list;
}

function readTx(raw: unknown, fallbackStamp: number): Transaction | null {
  let id: unknown;
  let kind: unknown;
  let amountCents: unknown;
  let category: unknown;
  let note: unknown;
  let date: unknown;
  let stamp: unknown;
  if (Array.isArray(raw)) {
    [id, kind, amountCents, category, date, note = ""] = raw;
    stamp = fallbackStamp;
  } else if (raw && typeof raw === "object") {
    const record = raw as Partial<Transaction>;
    id = record.id;
    kind = record.kind;
    amountCents = record.amountCents;
    category = record.category;
    note = record.note ?? "";
    date = record.date;
    stamp = record.createdAt;
  } else {
    return null;
  }
  if (kind === "i") kind = "income";
  if (kind === "e") kind = "expense";
  const cents = typeof amountCents === "number" ? amountCents : Number.NaN;
  const created = typeof stamp === "number" ? stamp : Number.NaN;
  if (typeof id !== "string" || id.length === 0 || id.length > 80) return null;
  if (kind !== "income" && kind !== "expense") return null;
  if (!Number.isInteger(cents) || cents <= 0 || cents > 999_999_999) return null;
  if (typeof category !== "string" || category.length > 40) return null;
  if (typeof note !== "string" || note.length > 80) return null;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!Number.isInteger(created)) return null;
  return { id, kind, amountCents: cents, category, note, date, createdAt: created };
}

export function fromAny(payload: unknown): LedgerFile | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { v?: unknown; items?: unknown; transactions?: unknown; goal?: unknown; cats?: unknown };
  const goal = readGoal(record.goal);
  if (!goal) return null;
  const expenseCategories = readCategories(record.v === 1 ? record.cats : undefined);
  const rows = record.v === 1 ? record.items : record.transactions;
  if (!Array.isArray(rows) || rows.length > MAX_ITEMS) return null;
  const transactions: Transaction[] = [];
  for (let i = 0; i < rows.length; i++) {
    const tx = readTx(rows[i], rows.length - i);
    if (!tx) return null;
    transactions.push(tx);
  }
  if (!expenseCategories) return null;
  return { transactions, goal, expenseCategories };
}

export function toFile(data: LedgerFile) {
  const items = [...data.transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .map((tx) => {
      const row: Array<string | number> = [
        tx.id,
        tx.kind === "income" ? "i" : "e",
        tx.amountCents,
        tx.category,
        tx.date,
      ];
      if (tx.note) row.push(tx.note);
      return row;
    });
  const file: {
    v: 1;
    goal: [string, number];
    items: Array<string | number>[];
    cats?: [string, string][];
  } = { v: 1, goal: [data.goal.name, data.goal.targetCents], items };
  const categories = data.expenseCategories ?? DEFAULT_EXPENSE_CATEGORIES;
  const unchanged =
    categories.length === DEFAULT_EXPENSE_CATEGORIES.length &&
    categories.every(
      (item, index) =>
        item.id === DEFAULT_EXPENSE_CATEGORIES[index].id &&
        item.label === DEFAULT_EXPENSE_CATEGORIES[index].label,
    );
  if (!unchanged) file.cats = categories.map((item) => [item.id, item.label]);
  return file;
}
