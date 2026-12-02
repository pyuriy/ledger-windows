import type { LucideIcon } from "lucide-react";
import {
  Briefcase,
  Bus,
  Ellipsis,
  HeartPulse,
  House,
  PenLine,
  PiggyBank,
  ShoppingBasket,
  Tag,
  Utensils,
  Zap,
} from "lucide-react";

export type Kind = "income" | "expense";

export type Transaction = {
  id: string;
  kind: Kind;
  amountCents: number;
  category: string;
  note: string;
  date: string;
  createdAt: number;
};

export type NewTransaction = {
  kind: Kind;
  amountCents: number;
  category: string;
  note: string;
  date: string;
};

export type Goal = {
  name: string;
  targetCents: number;
};

export type SavedCategory = {
  id: string;
  label: string;
};

export type Category = {
  id: string;
  label: string;
  color: string;
  icon: LucideIcon;
};

export const DEFAULT_EXPENSE_CATEGORIES: SavedCategory[] = [
  { id: "housing", label: "Housing" },
  { id: "groceries", label: "Groceries" },
  { id: "transport", label: "Transport" },
  { id: "dining", label: "Dining" },
  { id: "utilities", label: "Utilities" },
  { id: "health", label: "Health" },
  { id: "other", label: "Other" },
];

const EXPENSE_ICONS: Record<string, LucideIcon> = {
  housing: House,
  groceries: ShoppingBasket,
  transport: Bus,
  dining: Utensils,
  utilities: Zap,
  health: HeartPulse,
  other: Ellipsis,
};

export const INCOME_CATEGORIES: Category[] = [
  { id: "salary", label: "Salary", color: "var(--color-pine)", icon: Briefcase },
  { id: "freelance", label: "Freelance", color: "var(--color-cat-2)", icon: PenLine },
  { id: "other", label: "Other", color: "var(--color-cat-5)", icon: PiggyBank },
];

export function decorateExpense(saved: SavedCategory, index: number): Category {
  return {
    id: saved.id,
    label: saved.label,
    color: `var(--color-cat-${(index % 7) + 1})`,
    icon: EXPENSE_ICONS[saved.id] ?? Tag,
  };
}

export function categoriesFor(kind: Kind, expense: SavedCategory[]): Category[] {
  if (kind === "income") return INCOME_CATEGORIES;
  const list = expense.length > 0 ? expense : DEFAULT_EXPENSE_CATEGORIES;
  return list.map(decorateExpense);
}

export function findCategory(kind: Kind, id: string, expense: SavedCategory[]): Category {
  const list = categoriesFor(kind, expense);
  return (
    list.find((category) => category.id === id) ?? {
      id,
      label: id,
      color: "var(--color-cat-7)",
      icon: Tag,
    }
  );
}
