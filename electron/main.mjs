import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { fromAny, toFile } from "../server/format.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.setName("Ledger");

const dataFile = process.env.LEDGER_DATA_FILE || path.join(app.getPath("userData"), "ledger.json");

function readLedger() {
  try {
    const parsed = JSON.parse(readFileSync(dataFile, "utf8"));
    const stored = fromAny(parsed);
    if (!stored) return null;
    const file = toFile(stored);
    if (parsed.v !== 1) writeLedger(file);
    return file;
  } catch (error) {
    if (error && error.code === "ENOENT") return null;
    return null;
  }
}

function writeLedger(file) {
  mkdirSync(path.dirname(dataFile), { recursive: true });
  const tmp = `${dataFile}.tmp`;
  writeFileSync(tmp, JSON.stringify(file));
  renameSync(tmp, dataFile);
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1120,
    height: 820,
    minWidth: 840,
    minHeight: 640,
    title: "Ledger",
    backgroundColor: "#e7dfd2",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.once("ready-to-show", () => window.show());
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) {
    void window.loadURL(devUrl);
  } else {
    void window.loadFile(path.join(app.getAppPath(), "dist", "index.html"));
  }
  return window;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  let window;
  app.on("second-instance", () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  });

  ipcMain.handle("ledger:load", () => readLedger());
  ipcMain.handle("ledger:save", (_event, payload) => {
    const stored = fromAny(payload);
    if (!stored) throw new Error("invalid");
    writeLedger(toFile(stored));
    return true;
  });
  ipcMain.handle("ledger:export-csv", async (event, name, text) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showSaveDialog(owner, {
      defaultPath: typeof name === "string" ? name : "ledger.csv",
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (result.canceled || !result.filePath) return false;
    if (typeof text !== "string" || text.length > 16_000_000) throw new Error("invalid");
    writeFileSync(result.filePath, text, "utf8");
    return true;
  });
  ipcMain.handle("ledger:import-csv", async (event) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(owner, {
      filters: [{ name: "CSV", extensions: ["csv"] }],
      properties: ["openFile"],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return readFileSync(result.filePaths[0], "utf8");
  });

  app.whenReady().then(() => {
    window = createWindow();
  });

  app.on("window-all-closed", () => {
    app.quit();
  });
}
