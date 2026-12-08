import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

type Query = (sql: string, params?: unknown[]) => Promise<void>;

let ready: Promise<void> | null = null;

function migrationFiles() {
  const dir = join(process.cwd(), "migrations");
  try {
    return readdirSync(dir)
      .filter((name) => name.endsWith(".sql"))
      .sort()
      .map((name) => ({ name, sql: readFileSync(join(dir, name), "utf8") }));
  } catch {
    return [];
  }
}

async function apply(query: Query) {
  await query("create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())");
  for (const file of migrationFiles()) {
    await query("begin");
    try {
      await query(
        `insert into _migrations (name) values ($1) on conflict (name) do nothing`,
        [file.name],
      );
      await query(file.sql);
      await query("commit");
    } catch (error) {
      await query("rollback");
      throw error;
    }
  }
}

async function open(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    await apply((sql, params) => client.query(sql, params).then(() => undefined));
    await client.end();
    return;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await apply(async (sql, params) => {
    await db.query(sql, params as never);
  });
  await db.close();
}

export function ensureDbReady() {
  ready ??= open();
  return ready;
}
