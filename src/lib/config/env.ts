import { z } from "zod";

const booleanFromEnvSchema = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .transform((val) => val === true || val === "true" || val === "1");

const postgresUrlSchema = z
  .string()
  .trim()
  .min(1, "PostgreSQL connection URL is required")
  .refine(
    (value) => value.startsWith("postgres://") || value.startsWith("postgresql://"),
    "Must be a valid postgres:// or postgresql:// URL",
  );

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOSTNAME: z.string().trim().min(1).default("127.0.0.1"),
  APP_ORIGIN: z
    .string()
    .trim()
    .url("APP_ORIGIN must be a valid http(s) URL")
    .default("http://localhost:3000"),
  DATABASE_URL: postgresUrlSchema,
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET must be at least 32 characters for cryptographic safety"),
  PGPOOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  PG_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(30000),
  PG_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(5000),
  PG_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(15000),
  PG_LOCK_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(5000),
  PG_SSL_MODE: z.enum(["disable", "require", "verify-full"]).default("disable"),
  JOB_POLLER_ENABLED: booleanFromEnvSchema.default(false),
  JOB_POLLER_INTERVAL_MS: z.coerce.number().int().min(1000).max(300000).default(5000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  APP_VERSION: z.string().trim().min(1).default("0.1.0"),
});

export const migrationEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MIGRATION_DATABASE_URL: postgresUrlSchema,
  PG_SSL_MODE: z.enum(["disable", "require", "verify-full"]).default("disable"),
  PG_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(30000),
  PG_LOCK_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(10000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type MigrationEnv = z.infer<typeof migrationEnvSchema>;

export class EnvValidationError extends Error {
  public readonly issues: readonly { path: string; message: string }[];

  constructor(scope: string, issues: readonly { path: string; message: string }[]) {
    const summary = issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ");
    super(`Invalid ${scope} environment configuration: ${summary}`);
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

function formatIssues(error: z.ZodError): { path: string; message: string }[] {
  return error.issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.join(".") : "(root)",
    message: issue.message,
  }));
}

export function parseServerEnv(
  rawEnv: Record<string, string | undefined>,
): ServerEnv {
  const parsed = serverEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    throw new EnvValidationError("server", formatIssues(parsed.error));
  }
  return parsed.data;
}

export function parseMigrationEnv(
  rawEnv: Record<string, string | undefined>,
): MigrationEnv {
  const parsed = migrationEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    throw new EnvValidationError("migration", formatIssues(parsed.error));
  }
  return parsed.data;
}
