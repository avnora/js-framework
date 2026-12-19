import { Model } from '../../core/Models.js';

export class EmailLog extends Model {
  static table() { return 'email_logs'; }
  static fillable = ['recipient', 'subject', 'body', 'status', 'error_message'];
}

export default EmailLog;
