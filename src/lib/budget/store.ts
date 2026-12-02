import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isISODate } from "./format";
import { DEFAULT_EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "./types";
import type { Goal, NewTransaction, SavedCategory, Transaction } from "./types";
import type { CsvTransaction } from "./csv";

type BudgetState = {
  transactions: Transaction[];
  goal: Goal;
  expenseCategories: SavedCategory[];
  hydrated: boolean;
  addTransaction: (input: NewTransaction) => void;
  updateTransaction: (id: string, input: NewTransaction) => void;
  removeTransaction: (id: string) => Transaction | undefined;
  restoreTransaction: (tx: Transaction) => void;
  setGoal: (goal: Goal) => void;
  clearMonth: (month: string) => void;
  addExpenseCategory: (label: string) => string | undefined;
  removeExpenseCategory: (id: string) => string | undefined;
  importRows: (rows: CsvTransaction[]) => { added: number; skipped: number };
};

function buildSeed(now = new Date()): Transaction[] {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const date = (day: number) => `${y}-${m}-${String(day).padStart(2, "0")}`;
  const t0 = Date.UTC(y, now.getMonth(), 1);
  const row = (
    id: string,
    kind: Transaction["kind"],
    amountCents: number,
    category: string,
    note: string,
    day: number,
    order: number,
  ): Transaction => ({
    id,
    kind,
    amountCents,
    category,
    note,
    date: date(day),
    createdAt: t0 + order,
  });

  return [
    row("seed-pay", "income", 384000, "salary", "Paycheque", 1, 1),
    row("seed-side", "income", 42000, "freelance", "Weekend project", 3, 2),
    row("seed-rent", "expense", 145000, "housing", "Rent", 1, 3),
    row("seed-pass", "expense", 12800, "transport", "Monthly pass", 1, 4),
    row("seed-market", "expense", 12763, "groceries", "Market", 2, 5),
    row("seed-hydro", "expense", 7840, "utilities", "Hydro", 2, 6),
    row("seed-net", "expense", 8500, "utilities", "Internet", 3, 7),
    row("seed-store", "expense", 6418, "groceries", "Corner store", 4, 8),
    row("seed-dinner", "expense", 4280, "dining", "Dinner out", 4, 9),
    row("seed-pharm", "expense", 2315, "health", "Pharmacy", 4, 10),
    row("seed-lunch", "expense", 1840, "dining", "Lunch", 5, 11),
  ];
}

function categoryId(label: string, taken: Set<string>): string {
  const base =
    label
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^\p{L}\p{N}-]+/gu, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "category";
  let id = base;
  let n = 2;
  while (taken.has(id)) {
    id = `${base}-${n++}`.slice(0, 40);
  }
  return id;
}

function matchCategory(kind: Transaction["kind"], raw: string, expense: SavedCategory[]): string | null {
  const value = raw.trim().toLowerCase();
  const list = kind === "income" ? INCOME_CATEGORIES : expense;
  const found = list.find((item) => item.id === value || item.label.toLowerCase() === value);
  return found?.id ?? null;
}

function clean(input: NewTransaction, expense: SavedCategory[]): NewTransaction | null {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0 || input.amountCents > 999999999) {
    return null;
  }
  if (!isISODate(input.date)) return null;
  if (input.kind !== "income" && input.kind !== "expense") return null;
  const category = input.category || "other";
  const allowed =
    input.kind === "income"
      ? category === "salary" || category === "freelance" || category === "other"
      : expense.some((item) => item.id === category);
  if (!allowed) return null;
  return { ...input, note: input.note.trim().slice(0, 80), category };
}

export const useBudget = create<BudgetState>()(
  persist(
    (set, get) => ({
      transactions: buildSeed(),
      goal: { name: "Emergency fund", targetCents: 280000 },
      expenseCategories: DEFAULT_EXPENSE_CATEGORIES.map((item) => ({ ...item })),
      hydrated: false,
      addTransaction: (input) => {
        const next = clean(input, get().expenseCategories);
        if (!next) return;
        const tx: Transaction = {
          ...next,
          id: crypto.randomUUID(),
          createdAt: Date.now(),
        };
        set((state) => ({ transactions: [tx, ...state.transactions] }));
      },
      updateTransaction: (id, input) => {
        const next = clean(input, get().expenseCategories);
        if (!next) return;
        set((state) => ({
          transactions: state.transactions.map((tx) => (tx.id === id ? { ...tx, ...next } : tx)),
        }));
      },
      removeTransaction: (id) => {
        const existing = get().transactions.find((tx) => tx.id === id);
        if (!existing) return undefined;
        set((state) => ({ transactions: state.transactions.filter((tx) => tx.id !== id) }));
        return existing;
      },
      restoreTransaction: (tx) => {
        set((state) => {
          if (state.transactions.some((item) => item.id === tx.id)) return state;
          return { transactions: [...state.transactions, tx] };
        });
      },
      setGoal: (goal) => {
        const name = goal.name.trim().slice(0, 40) || "Savings goal";
        const targetCents = Math.round(goal.targetCents);
        if (!Number.isInteger(targetCents) || targetCents <= 0) return;
        set({ goal: { name, targetCents } });
      },
      clearMonth: (month) => {
        set((state) => ({
          transactions: state.transactions.filter((tx) => tx.date.slice(0, 7) !== month),
        }));
      },
      addExpenseCategory: (label) => {
        const name = label.trim().slice(0, 40);
        if (!name) return "Enter a category name.";
        const current = get().expenseCategories;
        if (current.some((item) => item.label.toLowerCase() === name.toLowerCase())) {
          return "That category already exists.";
        }
        if (current.length >= 24) return "You can have up to 24 spending categories.";
        const id = categoryId(name, new Set(current.map((item) => item.id)));
        const next = current.map((item) => ({ ...item }));
        const other = next.findIndex((item) => item.id === "other");
        const row = { id, label: name };
        if (other >= 0) next.splice(other, 0, row);
        else next.push(row);
        set({ expenseCategories: next });
        return undefined;
      },
      removeExpenseCategory: (id) => {
        if (id === "other") return "Other stays so entries always have a category.";
        if (get().transactions.some((tx) => tx.kind === "expense" && tx.category === id)) {
          return "This category still has entries.";
        }
        set((state) => ({
          expenseCategories: state.expenseCategories.filter((item) => item.id !== id),
        }));
        return undefined;
      },
      importRows: (rows) => {
        let categories = get().expenseCategories.map((item) => ({ ...item }));
        const seen = new Set(
          get().transactions.map((tx) =>
            [tx.kind, tx.amountCents, tx.category, tx.note.trim().toLowerCase(), tx.date].join("\u0000"),
          ),
        );
        const created: Transaction[] = [];
        let skipped = 0;
        const now = Date.now();
        rows.forEach((row, index) => {
          const note = row.note.trim().slice(0, 80);
          let category = matchCategory(row.kind, row.category, categories);
          if (!category && row.kind === "expense") {
            const name = row.category.trim().slice(0, 40) || "Other";
            if (categories.length >= 24) {
              category = "other";
            } else {
              const id = categoryId(name, new Set(categories.map((item) => item.id)));
              const other = categories.findIndex((item) => item.id === "other");
              const next = { id, label: name };
              if (other >= 0) categories.splice(other, 0, next);
              else categories.push(next);
              category = id;
            }
          }
          if (!category) {
            skipped += 1;
            return;
          }
          const key = [row.kind, row.amountCents, category, note.toLowerCase(), row.date].join("\u0000");
          if (seen.has(key)) {
            skipped += 1;
            return;
          }
          seen.add(key);
          created.push({
            id: crypto.randomUUID(),
            kind: row.kind,
            amountCents: row.amountCents,
            category,
            note,
            date: row.date,
            createdAt: now + index,
          });
        });
        if (created.length > 0) {
          set({
            expenseCategories: categories,
            transactions: [...created.reverse(), ...get().transactions],
          });
        }
        return { added: created.length, skipped };
      },
    }),
    {
      name: "ledger-budget-v1",
      skipHydration: true,
      partialize: (state) => ({
        transactions: state.transactions,
        goal: state.goal,
        expenseCategories: state.expenseCategories,
      }),
    },
  ),
);
