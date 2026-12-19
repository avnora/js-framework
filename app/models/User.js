import { Model } from '../../core/Models.js';

export class User extends Model {
  static table() { return 'users'; }
  static fillable = ['uuid', 'email', 'username', 'password', 'first_name', 'last_name', 'status'];
  static primaryKey() { return 'id'; }

  static findByEmail(email) { return this.findOne({ email }); }
  static findByUsername(username) { return this.findOne({ username }); }

  getDisplayName() { return [this.first_name, this.last_name].filter(Boolean).join(' '); }
}

export default User;
