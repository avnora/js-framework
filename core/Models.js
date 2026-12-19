/**
 * AvnoraJS Core - Base Model (mirrors AvnoraPHP DbModel)
 */
export class Model {
  constructor(attrs = {}) {
    Object.assign(this, attrs);
  }

  static table() { throw new Error('Model.table() must be implemented.'); }
  static db() { throw new Error('Model.db() must be configured.'); }
  static primaryKey() { return 'id'; }
  static attrs() { return Object.keys(this.fillable || []); }

  static query() { return this.db().table(this.table()); }
  static all() { return this.query().get(); }
  static find(id) { return this.query().where(this.primaryKey(), id).first(); }
  static findOne(where) {
    const q = this.query();
    for (const [col, val] of Object.entries(where || {})) q.where(col, val);
    return q.first();
  }
  static create(data) { return this.query().insert(data); }
  static findOrFail(id) {
    const row = this.find(id);
    if (!row) throw new Error(`${this.name} not found.`);
    return row;
  }

  save() {
    const ctor = this.constructor;
    const data = {};
    for (const key of ctor.attrs()) if (this[key] !== undefined) data[key] = this[key];
    if (!this[ctor.primaryKey()]) {
      this[ctor.primaryKey()] = ctor.create(data);
      return this;
    }
    ctor.query().where(ctor.primaryKey(), this[ctor.primaryKey()]).update(data);
    return this;
  }

  delete() { return this.constructor.query().where(this.constructor.primaryKey(), this[this.constructor.primaryKey()]).delete(); }
}
