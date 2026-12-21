import { createApp } from '../src/app.js';
import { initDb } from '../src/config/db.js';

const app = createApp();
let ready;

async function ensureReady() {
  if (!ready) ready = initDb().catch((err) => { ready = undefined; throw err; });
  return ready;
}

export default async function handler(req, res) {
  await ensureReady();
  return app(req, res);
}
