require('dotenv').config();
const mysql = require('mysql2/promise');

const alters = [
  'ALTER TABLE jobs ADD COLUMN salary VARCHAR(100)',
  'ALTER TABLE jobs ADD COLUMN skills TEXT',
  'ALTER TABLE jobs ADD COLUMN requirements TEXT',
  "ALTER TABLE applications ADD COLUMN status ENUM('pending','accepted','rejected') DEFAULT 'pending'",
];

(async () => {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  for (const q of alters) {
    try {
      await c.query(q);
      console.log('Applied:', q);
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') console.log('Skipped (exists):', q.slice(0, 50));
      else throw e;
    }
  }
  await c.end();
})();
