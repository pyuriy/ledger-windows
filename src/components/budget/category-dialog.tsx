import { useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Trash2, X } from "lucide-react";
import { useBudget } from "@/lib/budget/store";

export function CategoryDialog({ onClose }: { onClose: () => void }) {
  const categories = useBudget((state) => state.expenseCategories);
  const transactions = useBudget((state) => state.transactions);
  const addExpenseCategory = useBudget((state) => state.addExpenseCategory);
  const removeExpenseCategory = useBudget((state) => state.removeExpenseCategory);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const message = addExpenseCategory(name);
    if (message) {
      setError(message);
      return;
    }
    setName("");
    setError("");
  }

  function remove(id: string) {
    const message = removeExpenseCategory(id);
    setError(message ?? "");
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="sheet">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-2xl font-medium">Categories</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-pretty text-muted">
                Spending categories. Other stays, so an entry always has a place.
              </Dialog.Description>
            </div>
            <Dialog.Close className="icon-btn shrink-0" aria-label="Close">
              <X className="size-5" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <ul className="mt-5 flex flex-col">
            {categories.map((item) => {
              const used = transactions.some((tx) => tx.kind === "expense" && tx.category === item.id);
              const locked = item.id === "other";
              return (
                <li key={item.id} className="flex items-center justify-between gap-3 border-b border-line py-1">
                  <span className="font-medium">{item.label}</span>
                  <button
                    type="button"
                    className="icon-btn danger disabled:opacity-40"
                    aria-label={`Remove ${item.label}`}
                    disabled={locked || used}
                    onClick={() => remove(item.id)}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-sm text-pretty text-muted">
            A category with entries cannot be removed. Change those entries first.
          </p>

          <form className="mt-4 flex flex-col gap-3" onSubmit={submit}>
            <label className="block">
              <span className="text-sm font-semibold">New category</span>
              <input
                className="field mt-1.5"
                maxLength={40}
                value={name}
                placeholder="Pets"
                onChange={(event) => {
                  setName(event.target.value);
                  setError("");
                }}
              />
            </label>
            {error ? (
              <p className="text-sm font-medium text-clay" role="alert">
                {error}
              </p>
            ) : null}
            <button type="submit" className="btn btn-pine">
              Add category
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
