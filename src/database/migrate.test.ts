import { describe, expect, it } from "vitest";
import {
  MigrationChecksumMismatchError,
  UnknownExistingSchemaError,
  computeMigrationChecksum,
  loadMigrationFiles,
  runMigrations,
  stripOuterTransactionBlock,
  type QueryableClient,
} from "./migrate";

describe("migration runner", () => {
  it("loads ordered baseline migrations and normalizes line endings for checksums", () => {
    const files = loadMigrationFiles();
    expect(files.map((f) => f.filename).slice(0, 4)).toEqual([
      "001_core.sql",
      "002_quick.sql",
      "003_runtime_grants.sql",
      "004_phase01_identity.sql",
    ]);

    const core = files.find((file) => file.filename === "001_core.sql");
    expect(core).toBeDefined();
    if (!core) return;

    const crlf = core.sql.replace(/\r?\n/g, "\r\n");
    expect(computeMigrationChecksum(crlf)).toBe(core.checksum);

    const unwrapped = stripOuterTransactionBlock(core.sql);
    expect(unwrapped.startsWith("CREATE SCHEMA inv;")).toBe(true);
    expect(unwrapped.endsWith("REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA inv FROM PUBLIC;")).toBe(
      true,
    );
  });

  it("refuses unknown existing `inv` schema without migration registry", async () => {
    const queries: string[] = [];
    const fakeClient: QueryableClient = {
      async query(text: string) {
        queries.push(text);
        if (text.includes("server_version_num")) return { rows: [{ supported:true }] } as never;
        if (text.includes("to_regclass")) {
          return { rows: [{ exists: false }] } as never;
        }
        if (text.includes("information_schema.schemata")) {
          return { rows: [{ exists: true }] } as never;
        }
        return { rows: [] } as never;
      },
    };

    await expect(runMigrations(fakeClient)).rejects.toThrow(UnknownExistingSchemaError);
    expect(queries.some((q) => q.includes("pg_advisory_lock"))).toBe(true);
    expect(queries.some((q) => q.includes("pg_advisory_unlock"))).toBe(true);
  });

  it("refuses checksum mismatch on previously applied migration", async () => {
    const files = loadMigrationFiles();
    const fakeClient: QueryableClient = {
      async query(text: string) {
        if (text.includes("server_version_num")) return { rows: [{ supported:true }] } as never;
        if (text.includes("to_regclass")) {
          return { rows: [{ exists: true }] } as never;
        }
        if (text.includes("FROM inv_meta.schema_migrations")) {
          return {
            rows: [
              {
                version: files[0]!.version,
                name: files[0]!.name,
                checksum: "tampered_checksum",
                applied_at: "2026-12-20T00:00:00Z",
              },
            ],
          } as never;
        }
        return { rows: [] } as never;
      },
    };

    await expect(runMigrations(fakeClient)).rejects.toThrow(MigrationChecksumMismatchError);
  });

  it("applies pending migrations transactionally and skips already-applied ones", async () => {
    const files = loadMigrationFiles();
    const applied = new Map<string, { version: string; name: string; checksum: string }>();
    const log: string[] = [];

    const fakeClient: QueryableClient = {
      async query(text: string, values?: unknown[]) {
        log.push(text.slice(0, 40));
        if (text.includes("server_version_num")) return { rows: [{ supported:true }] } as never;
        if (text.includes("to_regclass")) {
          return { rows: [{ exists: applied.size > 0 }] } as never;
        }
        if (text.includes("information_schema.schemata")) {
          return { rows: [{ exists: false }] } as never;
        }
        if (text.includes("FROM inv_meta.schema_migrations")) {
          return { rows: Array.from(applied.values()) } as never;
        }
        if (text.startsWith("INSERT INTO inv_meta.schema_migrations") && values) {
          applied.set(String(values[0]), {
            version: String(values[0]),
            name: String(values[1]),
            checksum: String(values[2]),
          });
        }
        return { rows: [] } as never;
      },
    };

    const first = await runMigrations(fakeClient);
    expect(first.applied).toEqual(files.map((f) => f.filename));
    expect(first.skipped).toEqual([]);

    const second = await runMigrations(fakeClient);
    expect(second.applied).toEqual([]);
    expect(second.skipped).toEqual(files.map((f) => f.filename));
  });
});
