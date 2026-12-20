import { spawnSync } from "node:child_process";

const npm = process.env.npm_execpath;
if (!npm) throw new Error("Run npm run verify from the project root.");

for (const args of [
  ["run", "check:kit"], ["run", "lint"], ["run", "typecheck"], ["test"],
  ["run", "test:db"], ["run", "test:outbox"], ["run", "build"], ["run", "test:e2e"],
]) {
  const result = spawnSync(process.execPath, [npm, ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    break;
  }
}
