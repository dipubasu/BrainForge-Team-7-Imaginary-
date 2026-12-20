import http from 'node:http';
import { config } from './config/env.js';
import { initDb, closeDb, replayOutbox } from './config/db.js';
import { createApp } from './app.js';
import { initSocket } from './realtime/socket.js';

const app = createApp();
const server = http.createServer(app);

await initDb();
const io = initSocket(server, config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()));

// Replay any outbox rows queued while a database was unreachable.
const replayTimer = setInterval(() => { replayOutbox().catch(() => {}); }, 30000);
replayTimer.unref();

server.listen(config.port, () => {
  console.log(`[server] NagarSetu backend on http://localhost:${config.port} (env=${config.nodeEnv})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    clearInterval(replayTimer);
    io.close();
    server.close(async () => { await closeDb(); process.exit(0); });
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
