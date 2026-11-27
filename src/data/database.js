import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import pg from 'pg';

const { Pool } = pg;

const schema = [
  `CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    class_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'teacher')),
    avatar TEXT NOT NULL,
    password_hash TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY,
    level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 3),
    position INTEGER NOT NULL,
    data TEXT NOT NULL,
    deleted_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS attempts (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES users(id),
    question_id TEXT NOT NULL REFERENCES questions(id),
    question_title TEXT NOT NULL,
    question_level INTEGER NOT NULL,
    card_ids TEXT NOT NULL,
    correct INTEGER NOT NULL CHECK (correct IN (0, 1)),
    constraints_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS completions (
    student_id TEXT NOT NULL REFERENCES users(id),
    question_id TEXT NOT NULL REFERENCES questions(id),
    stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 3),
    created_at TEXT NOT NULL,
    PRIMARY KEY (student_id, question_id)
  )`,
  'CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at)',
  'CREATE INDEX IF NOT EXISTS attempts_student_idx ON attempts(student_id, question_id, created_at)',
  'CREATE INDEX IF NOT EXISTS attempts_date_idx ON attempts(created_at)',
  'CREATE INDEX IF NOT EXISTS students_class_idx ON users(role, class_name)',
];

function postgresAdapter(env) {
  const pool = new Pool({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 10_000 });
  pool.on('error', (error) => console.error('Koneksi PostgreSQL terputus:', error.message));

  function connection(client) {
    function query(statement, values = []) {
      let parameter = 0;
      return client.query(statement.replaceAll('?', () => `$${++parameter}`), values);
    }
    return {
      all: async (...args) => (await query(...args)).rows,
      run: async (...args) => (await query(...args)).rowCount,
      lock: (key) => query('SELECT pg_advisory_xact_lock(hashtext(?))', [key]),
    };
  }

  return {
    ...connection(pool),
    kind: 'postgresql',
    async transaction(action) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await action(connection(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function sqliteAdapter(env) {
  const { DatabaseSync } = await import('node:sqlite');
  const path = env.KELASKU_DB_PATH || resolve('.data', 'kelasku.sqlite');
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const database = new DatabaseSync(path);
  database.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000');

  // A transaction reserves the connection until its callback finishes, including awaits.
  let tail = Promise.resolve();
  function queue(action) {
    const result = tail.then(action);
    tail = result.catch(() => undefined);
    return result;
  }

  const connection = {
    all: (statement, values = []) => database.prepare(statement).all(...values),
    run: (statement, values = []) => database.prepare(statement).run(...values).changes,
    lock: () => undefined,
  };
  return {
    kind: 'sqlite',
    all: (...args) => queue(() => connection.all(...args)),
    run: (...args) => queue(() => connection.run(...args)),
    transaction: (action) => queue(async () => {
      database.exec('BEGIN IMMEDIATE');
      try {
        const result = await action(connection);
        database.exec('COMMIT');
        return result;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    }),
    close: () => queue(() => database.close()),
  };
}

export async function openDatabase(env) {
  const adapter = env.DATABASE_URL ? postgresAdapter(env) : await sqliteAdapter(env);
  try {
    await adapter.transaction(async (connection) => {
      await connection.lock('kelasku:schema:v1');
      for (const statement of schema) await connection.run(statement);
    });
    return adapter;
  } catch (error) {
    await adapter.close();
    throw error;
  }
}
