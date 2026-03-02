import { Pool } from "pg";

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://cookbook:cookbook@127.0.0.1:5432/cookbook";

export const dbPool = new Pool({ connectionString });
