import { initDb, closeDb, replayOutbox, countPendingOutbox, getDbStatus } from '../config/db.js';

await initDb();
const before = await countPendingOutbox();
const applied = await replayOutbox();
const after = await countPendingOutbox();
console.log(JSON.stringify({ db: getDbStatus(), pendingBefore: before, applied, pendingAfter: after }));
await closeDb();
