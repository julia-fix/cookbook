import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

type MigrationDirection = "up" | "down";

type MigrationFile = {
  id: string;
  upPath: string;
  downPath: string;
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDirectory = path.join(__dirname, "migrations");

export function getDatabaseUrl(): string {
  return (
    process.env.DATABASE_URL ??
    "postgresql://cookbook:cookbook@127.0.0.1:5432/cookbook"
  );
}

export async function getClient(): Promise<Client> {
  const client = new Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  return client;
}

export async function waitForDatabase(
  attempts = 30,
  delayMs = 1000,
): Promise<void> {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const client = new Client({ connectionString: getDatabaseUrl() });
    try {
      await client.connect();
      await client.query("select 1");
      await client.end();
      return;
    } catch {
      await client.end().catch(() => {});
      if (attempt === attempts) {
        throw new Error("Database did not become available in time.");
      }
      await new Promise((resolve) => {
        setTimeout(resolve, delayMs);
      });
    }
  }
}

async function ensureMigrationsTable(client: Client): Promise<void> {
  await client.query(`
    create table if not exists schema_migrations (
      id text primary key,
      applied_at timestamptz not null default now()
    );
  `);
}

async function listMigrationFiles(): Promise<MigrationFile[]> {
  const entries = await fs.readdir(migrationsDirectory);
  const ids = entries
    .filter((name) => name.endsWith(".up.sql"))
    .map((name) => name.replace(".up.sql", ""))
    .sort();

  return ids.map((id) => ({
    id,
    upPath: path.join(migrationsDirectory, `${id}.up.sql`),
    downPath: path.join(migrationsDirectory, `${id}.down.sql`),
  }));
}

async function runMigration(
  client: Client,
  migration: MigrationFile,
  direction: MigrationDirection,
): Promise<void> {
  const migrationPath = direction === "up" ? migration.upPath : migration.downPath;
  const sql = await fs.readFile(migrationPath, "utf8");
  await client.query(sql);
}

export async function migrateUp(): Promise<string[]> {
  const client = await getClient();
  try {
    await ensureMigrationsTable(client);
    const migrationFiles = await listMigrationFiles();
    const appliedResult = await client.query<{ id: string }>(
      "select id from schema_migrations order by id asc",
    );
    const applied = new Set(appliedResult.rows.map((row) => row.id));
    const pending = migrationFiles.filter((migration) => !applied.has(migration.id));
    const appliedNow: string[] = [];

    for (const migration of pending) {
      await client.query("begin");
      try {
        await runMigration(client, migration, "up");
        await client.query("insert into schema_migrations(id) values($1)", [
          migration.id,
        ]);
        await client.query("commit");
        appliedNow.push(migration.id);
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }

    return appliedNow;
  } finally {
    await client.end();
  }
}

export async function rollbackLastMigration(): Promise<string | null> {
  const client = await getClient();
  try {
    await ensureMigrationsTable(client);
    const result = await client.query<{ id: string }>(
      "select id from schema_migrations order by id desc limit 1",
    );
    if (result.rowCount === 0) {
      return null;
    }

    const id = result.rows[0].id;
    const migration: MigrationFile = {
      id,
      upPath: path.join(migrationsDirectory, `${id}.up.sql`),
      downPath: path.join(migrationsDirectory, `${id}.down.sql`),
    };

    await client.query("begin");
    try {
      await runMigration(client, migration, "down");
      await client.query("delete from schema_migrations where id = $1", [id]);
      await client.query("commit");
      return id;
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  } finally {
    await client.end();
  }
}

export async function getMigrationStatus(): Promise<{
  applied: string[];
  pending: string[];
}> {
  const client = await getClient();
  try {
    await ensureMigrationsTable(client);
    const migrationFiles = await listMigrationFiles();
    const result = await client.query<{ id: string }>(
      "select id from schema_migrations order by id asc",
    );
    const applied = result.rows.map((row) => row.id);
    const appliedSet = new Set(applied);
    const pending = migrationFiles
      .map((migration) => migration.id)
      .filter((id) => !appliedSet.has(id));

    return { applied, pending };
  } finally {
    await client.end();
  }
}
