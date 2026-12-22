import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { config } from './env.js';

const schemaSql = fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
const nowIso = () => new Date().toISOString();

/* --- Transient-error retry + circuit breaker (Phase 1) ------------------- */
const TRANSIENT_CODES = new Set([
  'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE',
  '08000', '08001', '08003', '08004', '08006', '08007', '57P01', '57P02', '57P03', '53300',
]);
export function isTransientDbError(e) {
  if (!e) return false;
  if (TRANSIENT_CODES.has(e.code)) return true;
  return /connection (timeout|terminated|closed|refused)|timeout expired|server closed|terminating connection|connection terminated unexpectedly|client has encountered a connection error/i.test(e.message || '');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Retry only transient connection errors: max 2 retries, 150ms/450ms backoff. */
export async function withTransientRetry(fn) {
  let lastErr;
  for (let attempt = 0; attempt <= 2; attempt++) {
    try { return await fn(attempt); } catch (e) {
      lastErr = e;
      if (!isTransientDbError(e) || attempt === 2) throw e;
      await sleep(150 * 3 ** attempt);
    }
  }
  throw lastErr;
}
const breaker = {
  failures: 0,
  openUntil: 0,
  threshold: 3,
  cooldownMs: Number(process.env.PG_BREAKER_COOLDOWN_MS || 15000),
};
function breakerState() {
  if (Date.now() < breaker.openUntil) return 'open';
  return breaker.failures >= breaker.threshold ? 'half-open' : 'closed';
}
function recordPgSuccess() { breaker.failures = 0; breaker.openUntil = 0; pgAvailable = true; }
function recordPgFailure() {
  breaker.failures++;
  if (breaker.failures >= breaker.threshold) {
    breaker.openUntil = Date.now() + breaker.cooldownMs;
    pgAvailable = false;
    if (primaryName === 'postgres') {
      console.warn('[db] circuit breaker OPEN — switching primary to SQLite mirror');
      primaryName = 'sqlite';
    }
  }
}

/* Column migrations for DBs created before a column existed (idempotent). */
const COLUMN_MIGRATIONS = [
  ['issues', 'citizen_confirmed_at', 'TEXT'],
  ['issues', 'reopen_count', 'INTEGER NOT NULL DEFAULT 0'],
  ['issues', 'is_hidden', 'INTEGER NOT NULL DEFAULT 0'],
  ['users', 'is_active', 'INTEGER NOT NULL DEFAULT 1'],
  ['categories', 'severity_base', 'INTEGER'],
  ['categories', 'keywords', 'TEXT'],
];
function sqliteMigrations(db) {
  for (const [table, column, def] of COLUMN_MIGRATIONS) {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((r) => r.name);
    if (cols.length && !cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`);
  }
}
async function pgMigrations(client) {
  for (const [table, column, def] of COLUMN_MIGRATIONS) {
    const rows = (await client.queryOnce(
      "SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema = ? AND table_name = ? AND column_name = ?",
      [DB_SCHEMA, table, column])).rows;
    if (Number(rows[0]?.n || 0) === 0) {
      await client.queryOnce(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`);
    }
  }
}

class SqliteClient {
  constructor(file) {
    this.name = 'sqlite';
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    this.db.exec(schemaSql);
    sqliteMigrations(this.db);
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
      keepAlive: true,
      connectionTimeoutMillis: 2500,
      idleTimeoutMillis: 30000,
    });
    this.pool.on('error', () => {}); // idle-client errors must not crash the server
  }
  async queryOnce(sql, params = []) {
    let i = 0;
    const text = sql.replace(/\?/g, () => `$${++i}`);
    const r = await this.pool.query(text, params);
    return { rows: r.rows, rowCount: r.rowCount };
  }
  async query(sql, params = []) {
    return withTransientRetry(() => this.queryOnce(sql, params));
  }
  async init() {
    // Create the schema first (search_path may point at a schema that does not exist yet).
    const ddl = new pg.Client({
      connectionString: this.url,
      ...(/supabase\.co|pooler\.supabase\.com/.test(this.url) && !/sslmode=disable/.test(this.url)
        ? { ssl: { rejectUnauthorized: false } } : {}),
      connectionTimeoutMillis: 2500,
    });
    try {
      await ddl.connect();
      if (DB_SCHEMA) await ddl.query(`CREATE SCHEMA IF NOT EXISTS "${DB_SCHEMA}"`);
    } finally {
      await ddl.end().catch(() => {});
    }
    await this.query('SELECT 1');
    await this.pool.query(schemaSql);
    await pgMigrations(this);
  }
  async close() { await this.pool.end().catch(() => {}); }
}

let sqlite = null;
let pgClient = null;
let pgAvailable = false;
let primaryName = 'sqlite';

export async function initDb() {
  const postgresOnly = config.dbMode === 'postgres' && Boolean(config.databaseUrl);
  if (!postgresOnly) {
    try {
      sqlite = new SqliteClient(config.sqlitePath);
    } catch (e) {
      console.warn(`[db] SQLite unavailable (${e.message})`);
      sqlite = null;
    }
  } else {
    sqlite = null; // postgres-only mode (e.g. Vercel serverless)
  }
  pgAvailable = false;
  if (config.databaseUrl && config.dbMode !== 'sqlite') {
    pgClient = new PgClient(config.databaseUrl);
    try {
      await pgClient.init();
      pgAvailable = true;
    } catch (e) {
      // Keep the pool object: writes queue into outbox and recovery probes can
      // succeed later without a restart (previously the client was discarded).
      console.warn(`[db] PostgreSQL unavailable (${e.message}) - using SQLite`);
      pgAvailable = false;
    }
  }
  primaryName = config.dbMode === 'postgres' && pgAvailable ? 'postgres'
    : config.dbMode === 'sqlite' ? 'sqlite'
    : pgAvailable ? 'postgres' : (sqlite ? 'sqlite' : 'postgres');
  console.log(`[db] primary=${primaryName} postgres=${pgAvailable ? 'up' : 'down'} sqlite=${sqlite ? 'up' : 'off'}`);
  await replayOutbox().catch((e) => console.warn('[db] outbox replay:', e.message));
  return getDbStatus();
}

const client = (name) => (name === 'postgres' ? pgClient : sqlite);
const primary = () => client(primaryName);
const mirrorName = () => {
  if (primaryName === 'postgres') return sqlite ? 'sqlite' : null;
  return (pgAvailable || pgClient) ? 'postgres' : null;
};

export function getDbStatus() {
  return {
    primary: primaryName,
    activeDatabase: primaryName,
    fallbackMode: primaryName === 'sqlite' && Boolean(config.databaseUrl && config.dbMode !== 'sqlite'),
    mirror: mirrorName(),
    postgresAvailable: pgAvailable,
    sqliteAvailable: Boolean(sqlite),
    circuitBreaker: {
      state: breakerState(),
      consecutiveFailures: breaker.failures,
      threshold: breaker.threshold,
      cooldownMs: breaker.cooldownMs,
      retryAt: breaker.openUntil ? new Date(breaker.openUntil).toISOString() : null,
    },
  };
}

async function pgHealthy() {
  if (!pgClient) return false;
  try { await pgClient.queryOnce('SELECT 1'); return true; }
  catch { return false; }
}

/** Half-open probe: after breaker cooldown, test PostgreSQL once and switch back if healthy. */
async function maybeRecover() {
  if (primaryName !== 'sqlite' || !pgClient || config.dbMode === 'sqlite') return;
  if (Date.now() < breaker.openUntil) return;
  if (breaker.failures < breaker.threshold && pgAvailable) return;
  if (await pgHealthy()) {
    console.log('[db] PostgreSQL healthy again — switching primary back to PostgreSQL');
    primaryName = 'postgres';
    recordPgSuccess();
    replayOutbox().catch(() => {});
  } else {
    recordPgFailure();
  }
}

/** Read from the primary; on transient PostgreSQL failure serve from the SQLite mirror. */
export async function query(sql, params = []) {
  await maybeRecover();
  try {
    const r = await primary().query(sql, params);
    if (primaryName === 'postgres') recordPgSuccess();
    return r.rows;
  } catch (e) {
    if (primaryName === 'postgres' && isTransientDbError(e)) {
      console.warn('[db] PostgreSQL transient failure on read — serving from SQLite:', e.message);
      recordPgFailure();
      if (sqlite) return (await sqlite.query(sql, params)).rows;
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
  await maybeRecover();
  let result;
  try {
    result = await primary().query(sql, params);
    if (primaryName === 'postgres') recordPgSuccess();
  } catch (e) {
    if (primaryName === 'postgres' && isTransientDbError(e)) {
      recordPgFailure();
      if (sqlite) {
        console.warn('[db] PostgreSQL transient failure on write - writing to SQLite + outbox:', e.message);
        result = await sqlite.query(sql, params);
        await queueOutbox('postgres', sql, params, e.message);
        return result.rows;
      }
      console.warn('[db] PostgreSQL transient failure on write (no sqlite mirror):', e.message);
      throw e;
    }
    throw e;
  }
  if (opts.mirror !== false) {
    const target = mirrorName();
    const targetClient = target ? client(target) : null;
    if (target && targetClient) {
      try {
        await targetClient.query(sql, params);
        if (target === 'postgres') recordPgSuccess();
      } catch (e) {
        if (target === 'postgres' && isTransientDbError(e)) recordPgFailure();
        else if (target === 'postgres') pgAvailable = false;
        await queueOutbox(target, sql, params, e.message);
      }
    }
  }
  return result.rows;
}

async function queueOutbox(target, sql, params, error) {
  // Outbox rows headed for PostgreSQL are stored in SQLite (always writable);
  // rows headed for SQLite are stored in the primary (PostgreSQL) so replay can see them.
  const store = target === 'postgres' && sqlite ? sqlite : primary();
  try {
    await store.query(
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
        if (targetName === 'postgres') recordPgSuccess();
        applied++;
      } catch (e) {
        if (targetName === 'postgres' && isTransientDbError(e)) recordPgFailure();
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
