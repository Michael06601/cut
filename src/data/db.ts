import { useEffect, useState } from 'react';
import { openDatabaseSync } from 'expo-sqlite';
import { Backup, BACKUP_VERSION, readBackup, Row } from '../core/backup';

export const db = openDatabaseSync('cut.db');

/** Each entry runs once, in order. Never edit an old one: add a new one. */
const MIGRATIONS = [
  `CREATE TABLE kv (key TEXT PRIMARY KEY, val TEXT NOT NULL);
   CREATE TABLE weights (day TEXT PRIMARY KEY, kg REAL NOT NULL);
   CREATE TABLE targets (id INTEGER PRIMARY KEY, day TEXT NOT NULL, kcal INTEGER NOT NULL, protein INTEGER NOT NULL, fat INTEGER NOT NULL, carbs INTEGER NOT NULL, maintenance INTEGER NOT NULL, why TEXT NOT NULL);
   CREATE TABLE log (id INTEGER PRIMARY KEY, day TEXT NOT NULL, slot TEXT NOT NULL, food_id TEXT, name TEXT NOT NULL, state TEXT NOT NULL, grams REAL, k REAL NOT NULL, p REAL NOT NULL, f REAL NOT NULL, c REAL NOT NULL, cost REAL, est INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL);
   CREATE INDEX log_day ON log(day);
   CREATE TABLE foods (id TEXT PRIMARY KEY, name TEXT NOT NULL, state TEXT NOT NULL, k REAL NOT NULL, p REAL NOT NULL, f REAL NOT NULL, c REAL NOT NULL, source TEXT NOT NULL);
   CREATE TABLE recipes (id TEXT PRIMARY KEY, name TEXT NOT NULL, cooked REAL NOT NULL);
   CREATE TABLE recipe_items (id INTEGER PRIMARY KEY, recipe_id TEXT NOT NULL, food_id TEXT NOT NULL, grams REAL NOT NULL);
   CREATE TABLE favs (food_id TEXT PRIMARY KEY);
   CREATE TABLE prices (food_id TEXT PRIMARY KEY, amount REAL NOT NULL, grams REAL NOT NULL, label TEXT NOT NULL, updated TEXT NOT NULL);
   CREATE TABLE chat (id INTEGER PRIMARY KEY, who TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL);`,
];
export const TABLES = ['kv', 'weights', 'targets', 'log', 'foods', 'recipes', 'recipe_items', 'favs', 'prices', 'chat'];

export function migrate() {
  db.execSync('PRAGMA journal_mode = WAL;');
  const v = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!.user_version;
  for (let i = v; i < MIGRATIONS.length; i++) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[i]);
      db.execSync(`PRAGMA user_version = ${i + 1}`);
    });
  }
}

const listeners = new Set<() => void>();
export const changed = () => listeners.forEach((f) => f());
/** Runs a query and runs it again after every change to the database. */
export function useLive<T>(read: () => T, deps: unknown[] = []): T {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  void deps;
  return read();
}

export const all = <T,>(sql: string, ...a: (string | number | null)[]) => db.getAllSync<T>(sql, a);
export const one = <T,>(sql: string, ...a: (string | number | null)[]) => db.getFirstSync<T>(sql, a);
export function run(sql: string, ...a: (string | number | null)[]) { const r = db.runSync(sql, a); changed(); return r; }

export function getKv<T>(key: string): T | null {
  const r = one<{ val: string }>('SELECT val FROM kv WHERE key = ?', key);
  return r ? (JSON.parse(r.val) as T) : null;
}
export function setKv(key: string, val: unknown) {
  run('INSERT INTO kv (key, val) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET val = excluded.val', key, JSON.stringify(val));
}

export function dump(): Backup {
  return { app: 'cut', version: BACKUP_VERSION, saved: new Date().toISOString(), tables: Object.fromEntries(TABLES.map((t) => [t, all<Row>(`SELECT * FROM ${t}`)])) };
}
/** Replaces everything in one transaction: if any row fails, the old data stays. */
export function restore(text: string): string | null {
  const r = readBackup(text, TABLES);
  if (!r.ok) return r.why;
  try {
    db.withTransactionSync(() => {
      for (const t of TABLES) {
        db.runSync(`DELETE FROM ${t}`);
        const cols = db.getAllSync<{ name: string }>(`PRAGMA table_info(${t})`).map((c) => c.name);
        for (const row of r.data.tables[t] ?? []) {
          const use = cols.filter((c) => c in row);
          db.runSync(`INSERT INTO ${t} (${use.join(',')}) VALUES (${use.map(() => '?').join(',')})`, use.map((c) => row[c]));
        }
      }
    });
  } catch { return 'The backup could not be read, so nothing was changed.'; }
  changed();
  return null;
}
export function wipe() {
  db.withTransactionSync(() => TABLES.forEach((t) => db.runSync(`DELETE FROM ${t}`)));
  changed();
}
