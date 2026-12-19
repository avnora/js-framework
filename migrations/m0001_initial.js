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
    bp.timestamps();
  });
}

export function down(db) {
  db.dropIfExists('users');
}
