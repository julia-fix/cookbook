import { getMigrationStatus, migrateUp, rollbackLastMigration } from "./migrator";

async function run(): Promise<void> {
  const command = process.argv[2] ?? "status";

  if (command === "up") {
    const appliedNow = await migrateUp();
    if (appliedNow.length === 0) {
      console.log("No pending migrations.");
      return;
    }
    console.log(`Applied migrations: ${appliedNow.join(", ")}`);
    return;
  }

  if (command === "down") {
    const rolledBack = await rollbackLastMigration();
    if (rolledBack === null) {
      console.log("No applied migrations to roll back.");
      return;
    }
    console.log(`Rolled back migration: ${rolledBack}`);
    return;
  }

  if (command === "status") {
    const status = await getMigrationStatus();
    console.log(`Applied: ${status.applied.join(", ") || "(none)"}`);
    console.log(`Pending: ${status.pending.join(", ") || "(none)"}`);
    return;
  }

  throw new Error(`Unsupported command: ${command}`);
}

run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
