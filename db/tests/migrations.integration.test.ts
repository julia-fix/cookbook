import { Client } from "pg";
import { describe, expect, it } from "vitest";
import {
  getDatabaseUrl,
  getMigrationStatus,
  migrateUp,
  rollbackLastMigration,
  waitForDatabase,
} from "../migrator";
import { resetPublicSchema } from "./helpers";

describe.sequential("Migrations integration", () => {
  it("applies and rolls back schema migrations", async () => {
    await waitForDatabase();
    await resetPublicSchema();

    const applied = await migrateUp();
    expect(applied).toContain("0001_initial_schema");

    const statusAfterUp = await getMigrationStatus();
    expect(statusAfterUp.applied).toEqual([
      "0001_initial_schema",
      "0002_auth_sessions",
      "0003_media_uploads",
    ]);
    expect(statusAfterUp.pending).toEqual([]);

    const client = new Client({ connectionString: getDatabaseUrl() });
    await client.connect();
    const tables = await client.query<{ tablename: string }>(
      `
        select tablename
        from pg_tables
        where schemaname = 'public'
        order by tablename asc
      `,
    );
    await client.end();

    expect(tables.rows.map((row) => row.tablename)).toEqual(
      expect.arrayContaining([
        "friendships",
        "media_assets",
        "recipe_translations",
        "recipes",
        "schema_migrations",
        "sessions",
        "user_photos",
        "users",
      ]),
    );

    const rolledBack = await rollbackLastMigration();
    expect(rolledBack).toBe("0003_media_uploads");

    const statusAfterDown = await getMigrationStatus();
    expect(statusAfterDown.applied).toEqual([
      "0001_initial_schema",
      "0002_auth_sessions",
    ]);
    expect(statusAfterDown.pending).toEqual(["0003_media_uploads"]);
  }, 30000);
});
