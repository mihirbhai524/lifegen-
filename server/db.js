import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

/**
 * Opens (or creates) the SQLite database and applies any pending migrations.
 * Migrations run inside a transaction and are recorded in the `migrations` table.
 */
export function openDatabase() {
  fs.mkdirSync(config.dataDir, { recursive: true });
  const db = new Database(config.dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    create table if not exists migrations (
      version integer primary key,
      applied_at text not null
    );
  `);
  const appliedRows = db.prepare('select version from migrations').all();
  const applied = new Set(appliedRows.map((row) => row.version));

  const migrationsDir = path.join(config.root, 'server', 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const match = file.match(/^(\d+)_/);
    if (!match) {
      continue;
    }
    const version = Number(match[1]);
    if (applied.has(version)) {
      continue;
    }
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const run = db.transaction(() => {
      db.exec(sql);
      db.prepare('insert into migrations (version, applied_at) values (?, ?)').run(version, new Date().toISOString());
    });
    run();
  }

  return db;
}
