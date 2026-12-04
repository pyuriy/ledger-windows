# How the Windows Ledger code works

This describes the source in this repository. Install steps are in [README.md](README.md).

Ledger for Windows is the same budget page as [pyuriy/ledger](https://github.com/pyuriy/ledger), opened by Electron instead of a browser tab. There is no database and no account. The entries are one JSON file on this PC.

## Two processes

Electron starts a Node process, called the main process. That process opens one window. The window runs the React page, called the renderer. The page cannot read the disk itself.

| Process | Files | What it may do |
| --- | --- | --- |
| Main | `electron/main.mjs`, `server/format.mjs` | Open the window, read and write `ledger.json`, show the Save and Open dialogs |
| Renderer | `src/` | Draw the budget and keep a working copy of the entries |

The window is sandboxed. `nodeIntegration` is off and `contextIsolation` is on, so the page does not get `require` or `fs`. The only door is [electron/preload.cjs](electron/preload.cjs). It runs before the page and publishes `window.ledgerDesktop` with four calls: `load`, `save`, `exportCsv`, and `importCsv`. Each call is `ipcRenderer.invoke(...)`. The main process handles those names with `ipcMain.handle`.

## What `npm start` does

`npm start` runs `npm run build`, then `electron .`.

`npm run build` typechecks `src/` with `tsc`, then Vite writes the static page to `dist/`. [vite.config.ts](vite.config.ts) sets `base` to `./`, so the built `index.html` loads its script and CSS with relative paths. That is required because Electron opens the file with `loadFile`, not from a web server. A path that starts with `/assets/` would miss the file.

`package.json` sets `"main": "electron/main.mjs"`. Electron loads that file. The package is `"type": "module"`, so the main file is ESM. The preload stays CommonJS (`.cjs`) because a sandboxed preload is more reliable that way. The preload does not import the rest of the app.

`npm run dev` only starts Vite in a browser. That mode has no `window.ledgerDesktop`, so nothing is written to `ledger.json`. Use `npm start` when you want the desktop file.

`npm run dist` builds the page and then runs electron-builder with the Windows `portable` target. The result is one file, `release/ledger.exe`. That file is a self-extracting package: when you double-click it, it unpacks into a temporary folder and runs from there. The file you keep is still only `ledger.exe`. `signAndEditExecutable` is false, so the build does not ask Windows for a code-signing tool. The file is therefore unsigned.

## How the window starts

[electron/main.mjs](electron/main.mjs) calls `app.setName("Ledger")` before the app is ready. That sets the application name. It does not choose where `ledger.json` is written. The data path is `ledgerFile()`, described below.

`app.requestSingleInstanceLock()` takes a lock. If Ledger is already running, this process quits, and the first process receives `second-instance`, restores the window if it was minimized, and focuses it. Two windows would otherwise write the same file.

On `ready`, `createWindow()` builds a window of 1120×820, at least 840×640, with the paper background `#e7dfd2`. The menu bar is hidden. The window stays hidden until `ready-to-show`, so you do not see a blank white frame.

If `ELECTRON_RENDERER_URL` is set, the window loads that URL. `npm start` does not set it. The normal path is `loadFile` of `dist/index.html` inside the app folder (`app.getAppPath()`, which is the project folder or the packaged asar).

Closing the window quits the process. There is no tray icon.

## Where the file is

`ledgerFile()` in [electron/main.mjs](electron/main.mjs) picks the path.

1. `LEDGER_DATA_FILE`, if that variable is set.
2. Otherwise `PORTABLE_EXECUTABLE_DIR` plus `ledger.json`. electron-builder sets that variable to the folder of the `ledger.exe` you double-clicked. The process itself is running from a temp unpack, so `process.execPath` would be the wrong folder.
3. Otherwise, for a packaged build that is not the portable wrapper, the folder of the executable.
4. Otherwise, while running `npm start`, the current working directory. That is the cloned repository.

So a copy at `Documents\Ledger\ledger.exe` stores `Documents\Ledger\ledger.json`. The folder must be writable. `Program Files` is not. If the save throws, the window shows the path and the reason.

`writeLedger()` writes `ledger.json.tmp` in that same folder, then renames it onto `ledger.json`. The rename replaces the old file in one step.

Chromium still keeps its own cache, including the localStorage copy, under the normal Electron user-data folder. That cache is not the ledger you edit. The file next to `ledger.exe` is.

## What the page does on startup

[src/main.tsx](src/main.tsx) renders `LedgerApp` into `#root`.

The entries in memory live in a Zustand store, [src/lib/budget/store.ts](src/lib/budget/store.ts). The persisted slice is `transactions`, `goal`, and `expenseCategories`, under the localStorage key `ledger-budget-v1`. That localStorage is a cache inside Electron. `hydrated` is not stored. The file next to `ledger.exe` is the one that wins on the next launch.

`skipHydration: true` means the first paint does not read localStorage yet. `LedgerApp` does this, in order:

1. `useBudget.persist.rehydrate()` loads the localStorage copy.
2. `fetchLedger()` calls `window.ledgerDesktop.load()`, which is `ledger:load` in the main process.
3. If the file exists and is valid, that result replaces the store. The file wins over localStorage.
4. If the file is missing, or cannot be parsed, `load` returns `null`. The page then `queueSave`s whatever the store holds. On a first launch that is the sample month, so the sample is written into `ledger.json`.
5. The page subscribes to the store. Later changes to `transactions`, `goal`, or `expenseCategories` call `queueSave`. Which month is on screen is not saved.
6. `hydrated` becomes true and the month is set to the current local month. Until then the page shows a skeleton, so the sample does not flash and then get replaced.

The cleanup on that effect unsubscribes. A remount does not leave two writers.

`queueSave()` in [src/lib/budget/remote.ts](src/lib/budget/remote.ts) keeps only the latest snapshot. If a save is already running, the next edit replaces `pending` instead of starting a second call. When the call finishes, a newer snapshot is sent if one arrived. A failed call puts that snapshot back and stops. The next successful edit sends the whole current list, not a patch of the failed one.

`save` sends the compact file object from `toFile()`. The main process runs `fromAny()` on it and, if it is valid, writes `toFile()` of that result. A payload that fails the checks throws. The page treats that as a failed save.

There is still a `fetch("/api/ledger")` branch in `remote.ts`. It runs only when `window.ledgerDesktop` is missing. The desktop window always has that object, so the installed app does not use HTTP.

## The sample month

`buildSeed()` in the store builds eleven entries for the current calendar month. Their ids start with `seed-`. The page treats a month as sample data when every visible entry has that prefix, and offers **Clear sample**. A real entry in that month hides the offer. Clearing the sample does not remove other months.

## Entries, money, and the month

Amounts inside the program are integer cents. `$12.50` is `1250`. Totals are not floating-point dollars.

[src/lib/budget/format.ts](src/lib/budget/format.ts):

- `parseMoney()` accepts `12.50`, `12`, `$12.50`, and `1,250.00`. At most two decimal places and seven digits before the decimal. Zero and a minus sign are rejected. The form asks for income or an expense, so the sign is the type, not the number.
- `formatMoney()` prints CAD with `en-CA`. A negative remaining balance uses the minus sign `−`.
- Dates use the PC's local calendar. The code does not use `toISOString()`, which is UTC and can fall on the previous day in the evening.

Store actions check the values again. An amount must be a positive integer of cents, at most `999999999`. A date must be a real `YYYY-MM-DD` (`2026-02-31` is rejected). A note is trimmed and cut at 80 characters. A goal name is cut at 40. `addTransaction` assigns `crypto.randomUUID()` and `Date.now()`. `updateTransaction` keeps the id and the original `createdAt`.

[src/lib/budget/calc.ts](src/lib/budget/calc.ts) does not read the store.

- `inMonth()` keeps entries whose date starts with the `YYYY-MM` on screen.
- `totals()` is income minus expenses for that list. Nothing carries over from last month.
- `breakdown()` groups one kind by category id and sorts by amount, then label.
- `previewRemaining()` is the figure in the add form. It totals the month of the chosen date, leaves out the row being edited, and adds the draft.

The savings bar is this month's remaining divided by the goal target, clamped from 0 to 100. It is not a balance across months.

[src/components/budget/ledger-app.tsx](src/components/budget/ledger-app.tsx) is the page: the balance, the month arrows, the goal, the chart, and the entry list. [transaction-dialog.tsx](src/components/budget/transaction-dialog.tsx) is the add and edit form. [spending-chart.tsx](src/components/budget/spending-chart.tsx) draws the slices it is given. [category-dialog.tsx](src/components/budget/category-dialog.tsx) edits spending categories.

## Categories

Stored categories are `{ id, label }` only. Colour and icon are added when drawing. The seven built-in expense ids have fixed icons. Any other id uses a tag icon. Colours rotate through `var(--color-cat-1)` to `var(--color-cat-7)`.

Income categories are fixed: Salary, Freelance, Other. They are not written into the file.

Spending categories start as Housing, Groceries, Transport, Dining, Utilities, Health, and Other.

- Adding a category trims the name to 40 characters, rejects a duplicate name ignoring case, and stops at 24. The id is a slug of the name. A collision gets `-2`, `-3`, and so on. The new row is inserted before Other.
- Removing `other` is refused. Removing a category that any expense still uses, in any month, is also refused.

If an old entry names an id that is no longer in the list, the id itself is shown. It is not silently renamed to Other.

## CSV

[src/lib/budget/csv.ts](src/lib/budget/csv.ts) turns entries into text and text back into rows. It does not touch `ledger.json`.

Export includes every month, sorted by date, then by `createdAt`. The category column is the label (`Groceries`, not `groceries`). Fields with a comma, quote, or newline are quoted. The text starts with a UTF-8 BOM so Excel reads accents.

In the desktop window, Export calls `ledgerDesktop.exportCsv`. The main process opens the Windows save dialog and writes the text to the path you pick. Cancel returns false and the page stays quiet. Import calls `ledgerDesktop.importCsv`, which is the Windows open dialog. Cancel returns `null`. The main process only reads the file. It does not parse CSV.

The header must be `date,type,amount,category,note`. `type` may be `income`, `expense`, `i`, or `e`. At most 5000 data rows are read. A bad line is reported and the rest can still be imported.

`importRows()` in the store writes the accepted rows:

- The category cell matches an id or a label, ignoring case.
- An unknown spending name is added, with the same rules as the Categories dialog. At the 24-category limit, that row uses Other.
- An unknown income name is not added. Income categories cannot be created.
- A row is a duplicate when kind, amount, category id, note, and date all match an entry already present. The note match ignores case. Importing the same file twice does not double the ledger.
- New rows get new ids. The page then shows the month of the latest date in the file.

Because the store changed, `queueSave` writes the new list into `ledger.json`.

## The JSON file

The browser shape and the file shape differ on purpose. Memory uses named fields. The file uses short arrays.

```json
{
  "v": 1,
  "goal": ["Emergency fund", 280000],
  "items": [
    ["seed-pay", "i", 384000, "salary", "2026-12-01", "Paycheque"]
  ]
}
```

`goal` is the name, then the target in cents. Each item is id, `i` or `e`, cents, category id, then `YYYY-MM-DD`. The note is a sixth field and is omitted when empty. `createdAt` is not stored. On read, each row gets a falling stamp from its position so order can be reconstructed.

If the spending list is not the original seven, the file also has `cats`, a list of `[id, name]`. The original list is left out.

[src/lib/budget/file.ts](src/lib/budget/file.ts) is what the page uses. [server/format.mjs](server/format.mjs) is the same rules in plain JavaScript, because the main process is not compiled by Vite. If you change one, change the other.

`fromAny()` accepts the compact `v: 1` file and an older object with `transactions` and `goal: { name, targetCents }`. One bad row rejects the whole file. The limits match the form, plus at most 50,000 entries. A missing Other category is appended. More than 24 categories is rejected.

`toFile()` always writes `v: 1`. `readLedger()` rewrites an older file the next time it is loaded.

## A new entry, end to end

You add a $12.50 grocery entry dated today.

1. The form calls `parseMoney("12.50")`, which returns `1250`, and checks the category and the date.
2. `addTransaction()` appends the entry to the Zustand array.
3. Zustand writes that array to localStorage under `ledger-budget-v1`.
4. The subscription sees the new `transactions` array and calls `queueSave()`.
5. `toFile()` turns the whole ledger into the compact object.
6. `ledgerDesktop.save` sends it to `ledger:save`.
7. The main process checks it with `fromAny()`, writes `ledger.json.tmp` beside `ledger.exe`, and renames it onto `ledger.json`.
8. React renders again. `inMonth()` keeps today's month, `totals()` subtracts `1250` from the remaining balance, and `breakdown()` adds `1250` to Groceries.

Editing, deleting, the goal, categories, and CSV import follow the same path once the store has changed. The main process never edits a single row. It replaces the whole file.
