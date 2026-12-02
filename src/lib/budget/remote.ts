import { fromAny, toFile, type LedgerFile } from "./file";

export type { LedgerFile };

let pending: LedgerFile | null = null;
let writing = false;

function desktop() {
  return window.ledgerDesktop;
}

export async function fetchLedger(): Promise<LedgerFile | null | undefined> {
  const api = desktop();
  if (api) {
    try {
      const raw = await api.load();
      if (raw == null) return null;
      return fromAny(raw) ?? undefined;
    } catch {
      return undefined;
    }
  }
  try {
    const response = await fetch("/api/ledger", { headers: { Accept: "application/json" } });
    if (response.status === 404) return null;
    if (!response.ok) return undefined;
    const data = fromAny(await response.json());
    return data ?? undefined;
  } catch {
    return undefined;
  }
}

export function queueSave(data: LedgerFile) {
  pending = data;
  if (writing) return;
  writing = true;
  void (async () => {
    while (pending) {
      const next = pending;
      pending = null;
      try {
        const api = desktop();
        if (api) {
          await api.save(toFile(next));
        } else {
          await fetch("/api/ledger", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(toFile(next)),
          });
        }
      } catch {
        pending = pending ?? next;
        break;
      }
    }
    writing = false;
  })();
}
