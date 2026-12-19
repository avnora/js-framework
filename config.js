export default {
  appName: process.env.APP_NAME || 'AvnoraJS',
  appUrl: process.env.APP_URL || 'http://localhost:7474',
  db: {
    driver: process.env.DB_CONNECTION || 'sqlite',
    dbPath: './storage/db/database.sqlite',
  },
  timezone: 'UTC',
};
