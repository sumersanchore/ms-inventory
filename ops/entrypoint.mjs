const mode = process.env.APP_MODE ?? "web";
switch (mode) {
  case "web":
    delete process.env.MIGRATION_DATABASE_URL;
    await import("./server.js");
    break;
  case "migrate":
  case "migrate:status":
    delete process.env.DATABASE_URL;
    process.argv[2] = mode === "migrate" ? "migrate" : "status";
    await import("./db-cli.cjs");
    break;
  default:
    throw new Error("Unknown application mode");
}
