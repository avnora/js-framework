import { Model } from '../../core/Models.js';

export class SystemSetting extends Model {
  static table() { return 'system_settings'; }
  static fillable = ['key_name', 'key_value'];
  static get(key, fallback = '') {
    const row = this.findOne({ key_name: key });
    return row ? row.key_value : fallback;
  }
}

export default SystemSetting;
