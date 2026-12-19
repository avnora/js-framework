/**
 * AvnoraJS Core - Database, QueryBuilder, Schema & SoftDeletes
 */
class JsQueryBuilder {
  constructor(rows) {
    this._rows = rows;
    this._filters = [];
    this._order = null;
    this._limit = 0;
  }

  where(col, val, op = '=') {
    this._filters.push({ col, val, op });
    return this;
  }

  orderBy(col, dir = 'ASC') {
    this._order = { col, dir: dir.toUpperCase() === 'DESC' ? -1 : 1 };
    return this;
  }

  limit(n) {
    this._limit = n;
    return this;
  }

  _match(r) {
    return this._filters.every(({ col, val, op }) => {
      if (op === '=') return r[col] === val;
      if (op === '>') return r[col] > val;
      if (op === '<') return r[col] < val;
      return false;
    });
  }

  insert(data) {
    const id = this._rows.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
    const item = { id, ...data };
    this._rows.push(item);
    return item;
  }

  get() {
    let res = this._rows.filter((r) => this._match(r)).map((r) => ({ ...r }));
    if (this._order) {
      const { col, dir } = this._order;
      res.sort((a, b) => (a[col] > b[col] ? dir : a[col] < b[col] ? -dir : 0));
    }
    if (this._limit > 0) res = res.slice(0, this._limit);
    return res;
  }

  first() { return this.limit(1).get()[0] || null; }
  count() { return this.get().length; }

  update(patch) {
    let n = 0;
    for (const r of this._rows) if (this._match(r)) { Object.assign(r, patch); n++; }
    return n;
  }

  delete() {
    const kept = [];
    let n = 0;
    for (const r of this._rows) {
      if (this._match(r)) n++;
      else kept.push(r);
    }
    this._rows.length = 0;
    this._rows.push(...kept);
    return n;
  }
}

export class Database {
  constructor() { this._tables = new Map(); }
  createTable(name) { if (!this._tables.has(name)) this._tables.set(name, []); }
  dropIfExists(name) { this._tables.delete(name); }
  hasTable(name) { return this._tables.has(name); }
  table(name) { this.createTable(name); return new JsQueryBuilder(this._tables.get(name)); }

  async transaction(fn) {
    const snapshot = new Map([...this._tables.entries()].map(([k, v]) => [k, v.map((r) => ({ ...r }))]));
    try {
      return await fn(this);
    } catch (e) {
      this._tables = snapshot;
      throw e;
    }
  }
}
