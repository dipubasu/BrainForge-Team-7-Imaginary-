import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { config } from './env.js';

const schemaSql = fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
const nowIso = () => new Date().toISOString();

class SqliteClient {
  constructor(file) {
    this.name = 'sqlite';
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    this.db.exec(schemaSql);
  }
  async query(sql, params = []) {
    const stmt = this.db.prepare(sql);
    const head = sql.trim().toUpperCase();
    if (head.startsWith('SELECT') || head.startsWith('WITH') || /RETURNING/i.test(sql)) {
      return { rows: stmt.all(...params), rowCount: null };
    }
    const r = stmt.run(...params);
    return { rows: [], rowCount: Number(r.changes) };
  }
  async close() { this.db.close(); }
}

const DB_SCHEMA = (process.env.DB_SCHEMA || 'nagarsetu').replace(/[^a-zA-Z0-9_]/g, '') || 'nagarsetu';

class PgClient {
  constructor(url) {
    this.name = 'postgres';
    this.url = url;
    const needsSsl = /supabase\.co|pooler\.supabase\.com/.test(url) && !/sslmode=disable/.test(url);
    this.pool = new pg.Pool({
      connectionString: url,
      ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
      // Separate schema from other projects on the same Supabase instance (spec).
      ...(DB_SCHEMA ? { options: `-c search_path=${DB_SCHEMA},public` } : {}),
      max: 10,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
    });
    this.pool.on('error', () => {}); // idle-client errors must not crash the server
  }
  async query(sql, params = []) {
    let i = 0;
    const text = sql.replace(/\?/g, () => `$${++i}`);
    const r = await this.pool.query(text, params);
    return { rows: r.rows, rowCount: r.rowCount };
  }
  async init() {
    // Create the schema first (search_path may point at a schema that does not exist yet).
    const ddl = new pg.Client({
      connectionString: this.url,
      ...(/supabase\.co|pooler\.supabase\.com/.test(this.url) && !/sslmode=disable/.test(this.url)
        ? { ssl: { rejectUnauthorized: false } } : {}),
      connectionTimeoutMillis: 5000,
    });
    try {
      await ddl.connect();
      if (DB_SCHEMA) await ddl.query(`CREATE SCHEMA IF NOT EXISTS "${DB_SCHEMA}"`);
    } finally {
      await ddl.end().catch(() => {});
    }
    await this.query('SELECT 1');
    await this.pool.query(schemaSql);
  }
  async close() { await this.pool.end().catch(() => {}); }
}

let sqlite = null;
let pgClient = null;
let pgAvailable = false;
let primaryName = 'sqlite';

export async function initDb() {
  sqlite = new SqliteClient(config.sqlitePath);
  pgAvailable = false;
  if (config.databaseUrl && config.dbMode !== 'sqlite') {
    pgClient = new PgClient(config.databaseUrl);
    try {
      await pgClient.init();
      pgAvailable = true;
    } catch (e) {
      console.warn(`[db] PostgreSQL unavailable (${e.message}) — using SQLite`);
      await pgClient.close().catch(() => {});
      pgClient = null;
    }
  }
  primaryName = config.dbMode === 'postgres' && pgAvailable ? 'postgres'
    : config.dbMode === 'sqlite' ? 'sqlite'
    : pgAvailable ? 'postgres' : 'sqlite';
  console.log(`[db] primary=${primaryName} postgres=${pgAvailable ? 'up' : 'down'} sqlite=up`);
  await replayOutbox().catch((e) => console.warn('[db] outbox replay:', e.message));
  return getDbStatus();
}

const client = (name) => (name === 'postgres' ? pgClient : sqlite);
const primary = () => client(primaryName);
const mirrorName = () => (primaryName === 'postgres' ? 'sqlite' : pgAvailable || pgClient ? 'postgres' : null);

export function getDbStatus() {
  return {
    primary: primaryName,
    mirror: mirrorName(),
    postgresAvailable: pgAvailable,
    sqliteAvailable: Boolean(sqlite),
  };
}

async function pgHealthy() {
  if (!pgClient) return false;
  try { await pgClient.query('SELECT 1'); return true; }
  catch { return false; }
}

/** Read from the primary; fail over to SQLite if PostgreSQL drops. */
export async function query(sql, params = []) {
  try {
    return (await primary().query(sql, params)).rows;
  } catch (e) {
    if (primaryName === 'postgres' && !(await pgHealthy())) {
      console.warn('[db] PostgreSQL lost — failing over to SQLite:', e.message);
      pgAvailable = false;
      primaryName = 'sqlite';
      return (await sqlite.query(sql, params)).rows;
    }
    throw e;
  }
}

/**
 * Write to the primary, mirror the same statement to the other database.
 * If the mirror is unreachable the write is queued in `outbox` and replayed
 * when it returns (see replayOutbox). opts.mirror=false skips mirroring
 * (used for outbox rows themselves).
 */
export async function execute(sql, params = [], opts = {}) {
  let result;
  try {
    result = await primary().query(sql, params);
  } catch (e) {
    if (primaryName === 'postgres' && !(await pgHealthy())) {
      console.warn('[db] PostgreSQL lost on write — failing over to SQLite:', e.message);
      pgAvailable = false;
      primaryName = 'sqlite';
      result = await sqlite.query(sql, params);
      await queueOutbox('postgres', sql, params, e.message);
      return result.rows;
    }
    throw e;
  }
  if (opts.mirror !== false) {
    const target = mirrorName();
    const targetClient = target ? client(target) : null;
    if (target && targetClient) {
      try {
        await targetClient.query(sql, params);
        pgAvailable = target === 'postgres' ? true : pgAvailable;
      } catch (e) {
        if (target === 'postgres') pgAvailable = false;
        await queueOutbox(target, sql, params, e.message);
      }
    }
  }
  return result.rows;
}

async function queueOutbox(target, sql, params, error) {
  try {
    await primary().query(
      'INSERT INTO outbox (id, target, sql_text, params_json, status, attempts, last_error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [randomUUID(), target, sql, JSON.stringify(params), 'pending', 0, String(error).slice(0, 500), nowIso()],
    );
  } catch { /* outbox unavailable: primary is already failing */ }
}

/** Apply pending outbox rows to their target DB; callable any time. */
export async function replayOutbox() {
  let applied = 0;
  for (const sourceName of ['sqlite', 'postgres']) {
    const source = client(sourceName);
    if (!source) continue;
    let pending;
    try {
      pending = (await source.query(
        "SELECT * FROM outbox WHERE status = 'pending' ORDER BY created_at ASC LIMIT 500", [])).rows;
    } catch { continue; }
    for (const row of pending) {
      const targetName = row.target;
      if (targetName === sourceName) continue;
      const target = client(targetName);
      if (!target) continue;
      const params = JSON.parse(row.params_json || '[]');
      try {
        await target.query(row.sql_text, params);
        await source.query(
          "UPDATE outbox SET status='processed', attempts=attempts+1, processed_at=? WHERE id=?",
          [nowIso(), row.id]);
        if (targetName === 'postgres') pgAvailable = true;
        applied++;
      } catch (e) {
        await source.query('UPDATE outbox SET attempts=attempts+1, last_error=? WHERE id=?',
          [String(e.message).slice(0, 500), row.id]).catch(() => {});
      }
    }
  }
  return applied;
}

export async function countPendingOutbox() {
  let n = 0;
  for (const name of ['sqlite', 'postgres']) {
    const c = client(name);
    if (!c) continue;
    try {
      const rows = (await c.query("SELECT COUNT(*) AS n FROM outbox WHERE status='pending'", [])).rows;
      n += Number(rows[0]?.n || 0);
    } catch { /* ignore */ }
  }
  return n;
}

export async function closeDb() {
  await pgClient?.close().catch(() => {});
  await sqlite?.close().catch(() => {});
  pgClient = null; sqlite = null;
}
