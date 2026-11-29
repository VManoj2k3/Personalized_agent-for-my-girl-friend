import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

export const DATA_DIR = path.resolve(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const g = globalThis as unknown as { __db?: Database.Database };

function open() {
  const db = new Database(path.join(DATA_DIR, "app.db"));
  db.pragma("busy_timeout = 10000");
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
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS style_refs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'post' -- post | story
    );
    CREATE TABLE IF NOT EXISTS gym_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      type TEXT NOT NULL,           -- strength | cardio | class | walk | yoga | other
      minutes INTEGER,
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS skincare (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      treatment TEXT NOT NULL,      -- e.g. dr_pen, peel, facial, other
      needle_mm REAL,
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS budgets (category TEXT PRIMARY KEY, monthly REAL NOT NULL);
    CREATE TABLE IF NOT EXISTS memories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file TEXT NOT NULL,
      caption TEXT,
      date TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS my_photos (id INTEGER PRIMARY KEY AUTOINCREMENT, file TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS planned_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file TEXT NOT NULL,
      name TEXT, type TEXT, actives TEXT, use_when TEXT
    );
    CREATE TABLE IF NOT EXISTS room_photos (id INTEGER PRIMARY KEY AUTOINCREMENT, file TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS push_subs (
      endpoint TEXT PRIMARY KEY,
      json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outfits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      item_ids TEXT NOT NULL,       -- JSON array of wardrobe ids
      occasion TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS outfit_calendar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,           -- YYYY-MM-DD
      item_ids TEXT NOT NULL,       -- JSON array
      outfit_id INTEGER,
      note TEXT,
      worn INTEGER NOT NULL DEFAULT 0 -- 0 = planned, 1 = worn
    );
    CREATE TABLE IF NOT EXISTS caption_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      style TEXT NOT NULL,          -- caption style she chose (A/B testing)
      text TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS ig_stats (date TEXT PRIMARY KEY, followers INTEGER, media_count INTEGER);
    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, link TEXT, price REAL, note TEXT,
      done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS anniversaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      date TEXT NOT NULL,           -- YYYY-MM-DD (repeats every year)
      note TEXT
    );
  `);
  // Additive migrations for the wardrobe (safe to re-run).
  const cols = new Set((db.prepare("PRAGMA table_info(wardrobe)").all() as { name: string }[]).map((c) => c.name));
  for (const [c, def] of [["cutout", "TEXT"], ["favorite", "INTEGER DEFAULT 0"], ["price", "REAL"], ["brand", "TEXT"], ["notes", "TEXT"], ["box", "TEXT"]] as const) {
    if (!cols.has(c)) db.exec(`ALTER TABLE wardrobe ADD COLUMN ${c} ${def}`);
  }
  return db;
}

export const db = g.__db ?? (g.__db = open());

export function today() {
  // Local date in Germany, where she lives.
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
}

export function getKV<T>(key: string, fallback: T): T {
  const r = db.prepare("SELECT value FROM kv WHERE key=?").get(key) as { value: string } | undefined;
  return r ? (JSON.parse(r.value) as T) : fallback;
}
export function setKV(key: string, value: unknown) {
  db.prepare("INSERT INTO kv (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(key, JSON.stringify(value));
}
