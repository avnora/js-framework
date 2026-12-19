/**
 * AvnoraJS Core - Database Migrator (runs migrations/*.js against SqliteDb)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export class Migrator {
  constructor(db, migrationsDir) {
    this.db = db;
    this.migrationsDir = migrationsDir;
    this.db.exec('CREATE TABLE IF NOT EXISTS migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, migration VARCHAR(255) NOT NULL UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
  }

  applied() {
    return this.db.query('SELECT migration FROM migrations ORDER BY id ASC').map((r) => r.migration);
  }

  async migrate() {
    if (!fs.existsSync(this.migrationsDir)) return [];
    const done = new Set(this.applied());
    const files = fs.readdirSync(this.migrationsDir).filter((f) => f.endsWith('.js')).sort();
    const ran = [];
    for (const file of files) {
      if (done.has(file)) continue;
      const mod = await import(pathToFileURL(path.join(this.migrationsDir, file)).href);
      if (typeof mod.up === 'function') await mod.up(this.db);
      this.db.run('INSERT INTO migrations (migration) VALUES (?)', [file]);
      ran.push(file);
    }
    return ran;
  }

  async rollback() {
    const list = this.applied();
    if (!list.length) return null;
    const last = list[list.length - 1];
    const full = path.join(this.migrationsDir, last);
    if (fs.existsSync(full)) {
      const mod = await import(pathToFileURL(full).href);
      if (typeof mod.down === 'function') await mod.down(this.db);
    }
    this.db.run('DELETE FROM migrations WHERE migration = ?', [last]);
    return last;
  }
}
