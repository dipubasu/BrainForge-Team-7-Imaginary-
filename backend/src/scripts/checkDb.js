import { initDb, query, closeDb, getDbStatus } from '../config/db.js';

const status = await initDb();
console.log('DB_STATUS', JSON.stringify(status));
const issues = await query('SELECT COUNT(*) AS n FROM issues');
console.log('ISSUES_COUNT', issues[0].n);
const tables = await query(
  "SELECT table_name FROM information_schema.tables WHERE table_schema = 'nagarsetu' ORDER BY 1");
console.log('NAGARSETU_TABLES', tables.length, tables.map((t) => t.table_name).join(','));
await closeDb();
