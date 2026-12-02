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

### Install it like a normal Windows program

From the same folder, after `npm install`:

```powershell
npm run dist
```

This writes an installer at:

```text
release\Ledger Setup 1.0.0.exe
```

Double-click that file.

Windows may say the publisher is unknown, because this installer is not signed. If you built it yourself: **More info**, then **Run anyway**.

The installer lets you choose a folder. It adds a Start menu shortcut named **Ledger**. You can then start Ledger without Node.js or a terminal.

## Where the entries are saved

The file is:

```text
%APPDATA%\Ledger\ledger.json
```

To open that folder: press `Win+R`, paste `%APPDATA%\Ledger`, and press Enter.

The file is plain JSON. Amounts are in cents. Removing the program does not delete this folder. Deleting `ledger.json` clears the ledger.

If you already use the Docker copy of Ledger, you can move that `data\ledger.json` here. Quit Ledger first, copy the file to `%APPDATA%\Ledger\ledger.json`, then start Ledger again.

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

To replace an installed copy, run `npm run dist` again and run the new installer.

## Uninstall

**Settings**, **Apps**, **Installed apps**, **Ledger**, **Uninstall**.

That removes the program only. To remove the entries as well, delete the folder `%APPDATA%\Ledger`.

## What is in this repository

How the source fits together is in [EXPLAINED.md](EXPLAINED.md).

| Path | What it does |
| --- | --- |
| `EXPLAINED.md` | How the code works |
| `electron/main.mjs` | Opens the window and reads and writes `ledger.json` |
| `electron/preload.cjs` | The only bridge from the window to those files |
| `server/format.mjs` | Checks the JSON and writes the compact form |
| `src/` | The budget page: balance, categories, chart, CSV |
| `package.json` | `npm start` runs the app. `npm run dist` builds the installer |

Only one Ledger window runs at a time. A second launch focuses the window that is already open.
