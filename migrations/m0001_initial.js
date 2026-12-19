export function up(db) {
  db.createTable('users', (bp) => {
    bp.id();
    bp.string('uuid', 36);
    bp.string('email', 255);
    bp.string('username', 255);
    bp.string('password', 255);
    bp.string('first_name', 255);
    bp.string('last_name', 255);
    bp.integer('status');
    bp.string('role', 50);
    bp.timestamps();
  });
  db.createTable('email_logs', (bp) => {
    bp.id();
    bp.string('recipient', 255);
    bp.string('subject', 255);
    bp.text('body');
    bp.string('status', 255);
    bp.text('error_message');
  });
  db.createTable('system_settings', (bp) => {
    bp.id();
    bp.string('key_name', 255);
    bp.text('key_value');
  });
}

export function down(db) {
  db.dropIfExists('system_settings');
  db.dropIfExists('email_logs');
  db.dropIfExists('users');
}
