/**
 * AvnoraJS Core - Real SQLite Engine (node:sqlite), Schema Builder, ORM & Migrations
 */
import { DatabaseSync } from 'node:sqlite';

export class SqliteDb {
  constructor(dbPath = ':memory:') {
    this.pdo = new DatabaseSync(dbPath);
  }

  exec(sql) {
    this.pdo.exec(sql);
  }

  query(sql, params = []) {
    const stmt = this.pdo.prepare(sql);
    return stmt.all(...params);
  }

  run(sql, params = []) {
    const stmt = this.pdo.prepare(sql);
    return stmt.run(...params);
  }

  table(name) {
    return new SqliteQueryBuilder(this, name);
  }

  hasTable(name) {
    const rows = this.query("SELECT name FROM sqlite_master WHERE type='table' AND name = ?", [name]);
    return rows.length > 0;
  }

  dropIfExists(name) {
    this.exec(`DROP TABLE IF EXISTS "${name}"`);
  }

  createTable(name, cb) {
    const cols = [];
    const bp = {
      id: (c = 'id') => cols.push(`"${c}" INTEGER PRIMARY KEY AUTOINCREMENT`),
      string: (c, len = 255) => cols.push(`"${c}" VARCHAR(${len}) NOT NULL`),
      text: (c) => cols.push(`"${c}" TEXT`),
      integer: (c) => cols.push(`"${c}" INTEGER NOT NULL DEFAULT 0`),
      boolean: (c) => cols.push(`"${c}" INTEGER NOT NULL DEFAULT 0`),
      timestamp: (c) => cols.push(`"${c}" TIMESTAMP NULL`),
      timestamps: () => {
        cols.push('"created_at" TIMESTAMP NULL');
        cols.push('"updated_at" TIMESTAMP NULL');
      },
    };
    cb(bp);
    this.exec(`CREATE TABLE IF NOT EXISTS "${name}" (${cols.join(', ')})`);
  }

  transaction(fn) {
    this.exec('BEGIN');
    try {
      const res = fn(this);
      this.exec('COMMIT');
      return res;
    } catch (e) {
      this.exec('ROLLBACK');
      throw e;
    }
  }
}

class SqliteQueryBuilder {
  constructor(db, table) {
    this.db = db;
    this._table = table;
    this._wheres = [];
    this._params = [];
    this._order = '';
    this._limit = 0;
    this._offset = 0;
  }

  where(col, val, op = '=') {
    const prefix = this._wheres.length ? 'AND ' : '';
    this._wheres.push(`${prefix}"${col}" ${op} ?`);
    this._params.push(val);
    return this;
  }

  orWhere(col, val, op = '=') {
    const prefix = this._wheres.length ? 'OR ' : '';
    this._wheres.push(`${prefix}"${col}" ${op} ?`);
    this._params.push(val);
    return this;
  }

  whereIn(col, vals) {
    if (!vals.length) {
      this._wheres.push((this._wheres.length ? 'AND ' : '') + '1 = 0');
      return this;
    }
    const ph = vals.map(() => '?').join(', ');
    this._wheres.push(`${this._wheres.length ? 'AND ' : ''}"${col}" IN (${ph})`);
    this._params.push(...vals);
    return this;
  }

  orderBy(col, dir = 'ASC') {
    this._order = ` ORDER BY "${col}" ${dir.toUpperCase() === 'DESC' ? 'DESC' : 'ASC'}`;
    return this;
  }

  limit(n) { this._limit = n; return this; }
  offset(n) { this._offset = Math.max(0, n); return this; }

  _whereSql() { return this._wheres.length ? ' WHERE ' + this._wheres.join(' ') : ''; }

  get() {
    let sql = `SELECT * FROM "${this._table}"${this._whereSql()}${this._order}`;
    if (this._limit > 0) sql += ` LIMIT ${this._limit}`;
    if (this._offset > 0) sql += ` OFFSET ${this._offset}`;
    return this.db.query(sql, this._params);
  }

  first() { return this.limit(1).get()[0] || null; }

  count() {
    const rows = this.db.query(`SELECT COUNT(*) as c FROM "${this._table}"${this._whereSql()}`, this._params);
    return Number(rows[0]?.c || 0);
  }

  paginate(perPage = 15, page = 1) {
    const total = this.count();
    const data = this.limit(perPage).offset((page - 1) * perPage).get();
    return { data, total, perPage, currentPage: page, lastPage: Math.max(1, Math.ceil(total / perPage)) };
  }

  insert(data) {
    const cols = Object.keys(data).map((k) => `"${k}"`).join(', ');
    const ph = Object.keys(data).map(() => '?').join(', ');
    const res = this.db.run(`INSERT INTO "${this._table}" (${cols}) VALUES (${ph})`, Object.values(data));
    return Number(res.lastInsertRowid);
  }

  update(data) {
    const sets = Object.keys(data).map((k) => `"${k}" = ?`).join(', ');
    const res = this.db.run(`UPDATE "${this._table}" SET ${sets}${this._whereSql()}`, [...Object.values(data), ...this._params]);
    return Number(res.changes);
  }

  delete() {
    const res = this.db.run(`DELETE FROM "${this._table}"${this._whereSql()}`, this._params);
    return Number(res.changes);
  }
}
