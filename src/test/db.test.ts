import { beforeEach, describe, expect, it, vi } from "vitest";

describe("shared db pool", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.DATABASE_URL;
  });

  it("uses DATABASE_URL when provided", async () => {
    process.env.DATABASE_URL = "postgresql://x:y@localhost:5432/z";
    const poolConstructor = vi.fn();
    vi.doMock("pg", () => ({
      Pool: poolConstructor,
    }));

    await import("@/shared/server/db");
    expect(poolConstructor).toHaveBeenCalledWith({
      connectionString: "postgresql://x:y@localhost:5432/z",
    });
  });

  it("falls back to default connection string", async () => {
    const poolConstructor = vi.fn();
    vi.doMock("pg", () => ({
      Pool: poolConstructor,
    }));

    await import("@/shared/server/db");
    expect(poolConstructor).toHaveBeenCalledWith({
      connectionString: "postgresql://cookbook:cookbook@127.0.0.1:5432/cookbook",
    });
  });
});
