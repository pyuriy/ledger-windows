# Ledger for Windows

A monthly budget for Windows 10 and Windows 11. The large number is what is left this month: income minus expenses. It updates as soon as you add, edit, or delete an entry.

This is the desktop form of [pyuriy/ledger](https://github.com/pyuriy/ledger). There is no account. Entries are stored in a file on this PC.

## Install

You need [Node.js 22 or newer](https://nodejs.org/) (the "LTS" installer is fine) and [Git for Windows](https://git-scm.com/download/win). Open **PowerShell**.

### Run it from the source

```powershell
git clone https://github.com/pyuriy/ledger-windows.git
cd ledger-windows
npm install
npm start
```

`npm install` downloads the app libraries and Electron. The first run can take a few minutes. `npm start` builds the page and opens the Ledger window. Close the window to quit.

### Build the one file, ledger.exe

From the same folder, after `npm install`:

```powershell
npm run dist
```

This writes one program:

```text
release\ledger.exe
```

Copy `ledger.exe` anywhere you can save files, such as `Documents\Ledger`. Do not put it in `Program Files`. Double-click it. There is no installer and no Start menu entry.

Windows may say the publisher is unknown, because this file is not signed. If you built it yourself: **More info**, then **Run anyway**.

The first start is slower. `ledger.exe` unpacks itself into a temporary folder, then opens the window. You still only keep and run that one file.

## Where the entries are saved

The file is `ledger.json` in the same folder as `ledger.exe`.

If `ledger.exe` is in `Documents\Ledger`, the entries are `Documents\Ledger\ledger.json`. Quit Ledger before you copy or edit that file. Deleting `ledger.json` clears the ledger. Deleting `ledger.exe` removes the program.

If you already use the Docker copy of Ledger, quit this app, then copy that `data\ledger.json` into the folder that contains `ledger.exe`.

`npm start`, while you are working from the source, writes `ledger.json` in the cloned folder instead.

## Use the app

The first launch fills the current month with sample entries so you can see the balance move. Those samples are not your money. **Clear sample** removes them.

- The large figure is this month's income minus this month's expenses, in Canadian dollars. Dark ink means money is left. Clay red means the month is overspent.
- The arrows beside the month name change which month is counted. Other months stay saved.
- **Add income** and **Add expense** are at the top on a wide window, and in the bar at the bottom when the window is narrow. Enter an amount such as `12.50`, pick a category, add an optional note, and set the date.
- In **Entries**, the pencil edits a row and the trash icon deletes it. A short notice lets you undo a delete. **Clear this month** removes every entry in the month you are viewing and cannot be undone.
- **Categories**, on the Spending card, adds a spending category or removes one that has no entries. **Other** stays. Income categories stay Salary, Freelance, and Other.
- The savings goal starts as **Emergency fund** at $2,800.00. **Edit goal** changes the name and the target. The bar compares this month's remaining balance with that target. It is not a running total across months.
- **Export** asks where to save a CSV of every entry, in every month. **Import** adds rows from a CSV file. A row that matches an entry already here is not added again.

The CSV header must be:

```csv
date,type,amount,category,note
2026-12-02,expense,12.50,Groceries,Market
```

`type` is `income` or `expense`. `amount` is dollars. `category` is the name. A spending category that is not already in the list is added.

## Update

Quit Ledger, then in the cloned folder:

```powershell
git pull
npm install
npm start
```

To replace the program, run `npm run dist` again and copy the new `release\ledger.exe` over the old one. Leave `ledger.json` where it is.

## Remove it

Delete `ledger.exe`. Delete `ledger.json` in that same folder if you also want the entries gone. There is nothing to uninstall in Settings.

## What is in this repository

How the source fits together is in [EXPLAINED.md](EXPLAINED.md).

| Path | What it does |
| --- | --- |
| `EXPLAINED.md` | How the code works |
| `electron/main.mjs` | Opens the window and reads and writes `ledger.json` |
| `electron/preload.cjs` | The only bridge from the window to those files |
| `server/format.mjs` | Checks the JSON and writes the compact form |
| `src/` | The budget page: balance, categories, chart, CSV |
| `package.json` | `npm start` runs the app. `npm run dist` builds `release\ledger.exe` |

Only one Ledger window runs at a time. A second launch focuses the window that is already open.
