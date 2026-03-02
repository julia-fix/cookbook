import { Client } from "pg";
import { getDatabaseUrl, migrateUp, waitForDatabase } from "../migrator";

export async function resetPublicSchema(): Promise<void> {
  const client = new Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  try {
    await client.query("drop schema if exists public cascade");
    await client.query("create schema public");
  } finally {
    await client.end();
  }
}

export async function prepareDatabase(): Promise<void> {
  await waitForDatabase();
  await resetPublicSchema();
  await migrateUp();
}
