import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

export const DATA_DIR = path.resolve(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const g = globalThis as unknown as { __db?: Database.Database };

function open() {
  const db = new Database(path.join(DATA_DIR, "app.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      start TEXT NOT NULL,          -- ISO local datetime, e.g. 2026-12-01T10:00
      end TEXT,
      category TEXT DEFAULT 'other', -- class | gym | social | work | other
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'EUR',
      category TEXT NOT NULL,
      note TEXT,
      date TEXT NOT NULL            -- YYYY-MM-DD
    );
    CREATE TABLE IF NOT EXISTS steps (
      date TEXT PRIMARY KEY,        -- YYYY-MM-DD
      steps INTEGER NOT NULL,
      source TEXT DEFAULT 'manual'
    );
    CREATE TABLE IF NOT EXISTS wardrobe (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file TEXT NOT NULL,
      name TEXT,
      type TEXT,                    -- top | bottom | dress | saree | outerwear | shoes | accessory
      colors TEXT,
      style TEXT,                   -- casual | ethnic | party | formal | gym
      season TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS chat (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL,           -- user | assistant
      text TEXT NOT NULL,
      image TEXT,                   -- uploaded file name, if any
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS story_log (
      date TEXT PRIMARY KEY,        -- day she posted a story (from app or IG check)
      source TEXT
    );
    CREATE TABLE IF NOT EXISTS push_subs (
      endpoint TEXT PRIMARY KEY,
      json TEXT NOT NULL
    );
  `);
  return db;
}

export const db = g.__db ?? (g.__db = open());

export function today() {
  // Local date in Germany, where she lives.
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
}
