/// <reference types="vite/client" />

interface LedgerDesktop {
  load: () => Promise<unknown>;
  save: (data: unknown) => Promise<boolean>;
  exportCsv: (name: string, text: string) => Promise<boolean>;
  importCsv: () => Promise<string | null>;
}

interface Window {
  ledgerDesktop?: LedgerDesktop;
}
